'use strict';

// ============================================================
// Icon-Assets aus einem 512er-Master erzeugen
// ============================================================
// Erzeugt ohne neue Abhängigkeiten (nur pngjs) die Windows-Icons
// einer Edition. Alle Größen werden per Flächenmittelung (Box)
// aus dem Master skaliert - deterministisch und ohne dunkle
// Alpha-Ränder.
//
// Aufruf:
//   node tools/make-icon-assets.js --root <Projektordner> \
//        --source <512er-PNG> --ico --png32 --running [--taskbar]
//
// Ausgaben (relativ zu --root):
//   assets/icon.ico + build/icon.ico   16/24/32/48/64/128/256, PNG-Frames
//   assets/icon-32.png                 32x32
//   assets/icon-running.png            32x32 mit grünem Statuspunkt
//   assets/icon-taskbar.png            Kopie des Masters
// ============================================================

const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const MASTER_SIZE = 512;
const RUNNING_SIZE = 32;

const argv = process.argv.slice(2);

function option(name) {
  const index = argv.indexOf(name);
  if (index < 0) return null;
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${name} braucht einen Wert.`);
  return value;
}

function flag(name) {
  return argv.includes(name);
}

function usage() {
  console.log('Aufruf: node tools/make-icon-assets.js --root <Ordner> --source <512er-PNG> [--ico] [--png32] [--running] [--taskbar]');
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// Flächenmittelung mit premultipliziertem Alpha. Für ganzzahlige
// und gebrochene Skalierungen gleich gut geeignet.
function areaResize(source, size) {
  const sw = source.width;
  const sh = source.height;
  const scale = sw / size;
  const out = Buffer.alloc(size * size * 4);
  for (let dy = 0; dy < size; dy += 1) {
    const y0 = dy * scale;
    const y1 = y0 + scale;
    const iy0 = Math.floor(y0);
    const iy1 = Math.min(sh, Math.ceil(y1));
    for (let dx = 0; dx < size; dx += 1) {
      const x0 = dx * scale;
      const x1 = x0 + scale;
      const ix0 = Math.floor(x0);
      const ix1 = Math.min(sw, Math.ceil(x1));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let total = 0;
      for (let sy = iy0; sy < iy1; sy += 1) {
        const wy = Math.min(sy + 1, y1) - Math.max(sy, y0);
        if (wy <= 0) continue;
        for (let sx = ix0; sx < ix1; sx += 1) {
          const wx = Math.min(sx + 1, x1) - Math.max(sx, x0);
          if (wx <= 0) continue;
          const weight = wx * wy;
          const at = (sy * sw + sx) * 4;
          const alpha = source.data[at + 3] / 255;
          r += source.data[at] * alpha * weight;
          g += source.data[at + 1] * alpha * weight;
          b += source.data[at + 2] * alpha * weight;
          a += alpha * weight;
          total += weight;
        }
      }
      const to = (dy * size + dx) * 4;
      if (a <= 0 || total <= 0) continue;
      out[to] = Math.round(r / a);
      out[to + 1] = Math.round(g / a);
      out[to + 2] = Math.round(b / a);
      out[to + 3] = Math.round((a / total) * 255);
    }
  }
  return { width: size, height: size, data: out };
}

// Grüner Statuspunkt unten rechts (Tray bei laufendem Destiny 2).
function addRunningDot(image) {
  const size = image.width;
  const cx = size * 0.78;
  const cy = size * 0.78;
  const radius = size * 0.21;
  const ring = Math.max(1, size * 0.035);
  const data = image.data;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (distance > radius + ring) continue;
      const outside = distance > radius;
      const color = outside ? [7, 12, 20] : [46, 227, 106];
      const edge = outside
        ? clamp(radius + ring - distance, 0, 1)
        : clamp(radius - distance + 0.5, 0, 1);
      const at = (y * size + x) * 4;
      data[at] = Math.round(data[at] * (1 - edge) + color[0] * edge);
      data[at + 1] = Math.round(data[at + 1] * (1 - edge) + color[1] * edge);
      data[at + 2] = Math.round(data[at + 2] * (1 - edge) + color[2] * edge);
      data[at + 3] = Math.max(data[at + 3], Math.round(edge * 255));
    }
  }
  return image;
}

function encodePng(image) {
  return PNG.sync.write(image);
}

function buildIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  const directory = Buffer.alloc(frames.length * 16);
  let offset = 6 + frames.length * 16;
  frames.forEach((frame, index) => {
    const at = index * 16;
    directory.writeUInt8(frame.size >= 256 ? 0 : frame.size, at);
    directory.writeUInt8(frame.size >= 256 ? 0 : frame.size, at + 1);
    directory.writeUInt8(0, at + 2);
    directory.writeUInt8(0, at + 3);
    directory.writeUInt16LE(1, at + 4);
    directory.writeUInt16LE(32, at + 6);
    directory.writeUInt32LE(frame.png.length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += frame.png.length;
  });
  return Buffer.concat([header, directory, ...frames.map((frame) => frame.png)]);
}

function writeFile(file, data, results) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  results.push(`${path.relative(process.cwd(), file) || file}  ${data.length} Bytes`);
}

function main() {
  if (flag('--help') || flag('-h')) {
    usage();
    return;
  }
  const wantIco = flag('--ico');
  const wantPng32 = flag('--png32');
  const wantRunning = flag('--running');
  const wantTaskbar = flag('--taskbar');
  if (!wantIco && !wantPng32 && !wantRunning && !wantTaskbar) throw new Error('Mindestens eines von --ico, --png32, --running, --taskbar angeben.');

  const root = path.resolve(option('--root') || '.');
  const sourceArg = option('--source');
  if (!sourceArg) throw new Error('--source <512er-PNG> fehlt.');
  const sourcePath = path.isAbsolute(sourceArg) ? sourceArg : path.resolve(root, sourceArg);
  if (!fs.existsSync(sourcePath)) throw new Error(`Quelle fehlt: ${sourcePath}`);

  const master = PNG.sync.read(fs.readFileSync(sourcePath));
  if (master.width !== MASTER_SIZE || master.height !== MASTER_SIZE) {
    throw new Error(`Quelle muss ${MASTER_SIZE}x${MASTER_SIZE} sein, ist aber ${master.width}x${master.height}.`);
  }

  const results = [];
  const cache = new Map();
  const resize = (size) => {
    if (!cache.has(size)) cache.set(size, areaResize(master, size));
    return cache.get(size);
  };

  if (wantIco) {
    const frames = ICO_SIZES.map((size) => ({ size, png: encodePng(resize(size)) }));
    const ico = buildIco(frames);
    writeFile(path.join(root, 'assets', 'icon.ico'), ico, results);
    writeFile(path.join(root, 'build', 'icon.ico'), ico, results);
  }
  if (wantPng32) {
    writeFile(path.join(root, 'assets', 'icon-32.png'), encodePng(resize(32)), results);
  }
  if (wantRunning) {
    const running = addRunningDot(areaResize(master, RUNNING_SIZE));
    writeFile(path.join(root, 'assets', 'icon-running.png'), encodePng(running), results);
  }
  if (wantTaskbar) {
    writeFile(path.join(root, 'assets', 'icon-taskbar.png'), fs.readFileSync(sourcePath), results);
  }

  console.log(`Icon-Assets aus ${sourcePath}`);
  for (const line of results) console.log(`  ${line}`);
  console.log(`Fertig: ${results.length} Datei(en).`);
}

try {
  main();
} catch (error) {
  console.error(`Icon-Assets: ${error.message}`);
  process.exit(1);
}
