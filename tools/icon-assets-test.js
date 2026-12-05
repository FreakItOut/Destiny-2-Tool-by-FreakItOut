'use strict';

// ============================================================
// Icon-Assets prüfen
// ============================================================
// Sichert die Taskleisten-/Fenster-Icons der Standard-Edition ab:
//  - Multi-Size-ICO (16/24/32/48/64/128/256) in assets/ und build/
//  - helles, abgerundetes Taskleisten-Icon (512x512) mit dunklem Logo
//  - 32er-Version für Titelleiste/Tray
//  - AUMID liest die Edition aus package.json und unterscheidet portabel
//  - assets/icon.ico liegt per asarUnpack außerhalb der asar
// Aufruf: node tools/icon-assets-test.js

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..');
const EXPECTED_SIZES = [16, 24, 32, 48, 64, 128, 256];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

let checks = 0;
let failures = 0;
function check(label, condition, detail) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`);
}

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative));
}

function pngSize(buffer) {
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

// Minimaler PNG-Decoder (8 Bit RGBA, nicht interlaced) für Pixelproben.
function decodePng(buffer) {
  const size = pngSize(buffer);
  if (!size) return null;
  const bitDepth = buffer[24];
  const colorType = buffer[25];
  const interlace = buffer[28];
  if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) return null;
  const parts = [];
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') parts.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
  }
  if (!parts.length) return null;
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const { width, height } = size;
  const stride = width * 4;
  const data = Buffer.alloc(stride * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1);
    const filter = raw[start];
    const line = raw.subarray(start + 1, start + 1 + stride);
    const current = data.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x += 1) {
      const a = x >= 4 ? current[x - 4] : 0;
      const b = previous[x];
      const c = x >= 4 ? previous[x - 4] : 0;
      let value = line[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      current[x] = value & 0xff;
    }
    previous = current;
  }
  return { width, height, data };
}

function pixel(image, x, y) {
  const at = (y * image.width + x) * 4;
  return { r: image.data[at], g: image.data[at + 1], b: image.data[at + 2], a: image.data[at + 3] };
}

function icoEntries(buffer) {
  if (buffer.length < 6 || buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) return null;
  const count = buffer.readUInt16LE(4);
  if (count < 1) return null;
  const entries = [];
  for (let index = 0; index < count; index += 1) {
    const at = 6 + index * 16;
    if (at + 16 > buffer.length) return null;
    const size = buffer[at] === 0 ? 256 : buffer[at];
    const bytes = buffer.readUInt32LE(at + 8);
    const offset = buffer.readUInt32LE(at + 12);
    const png = offset + 8 <= buffer.length && buffer.subarray(offset, offset + 8).equals(PNG_SIGNATURE);
    entries.push({ size, bytes, offset, png });
  }
  return entries;
}

function sizesOf(entries) {
  return entries.map((entry) => entry.size).sort((a, b) => a - b);
}

// ------------------------------------------------------------
// Editions-Paket (Std und Lenastheo)
// ------------------------------------------------------------
let pkg = null;
try {
  pkg = JSON.parse(read('package.json').toString('utf8'));
} catch (error) {
  check('package.json ist gültiges JSON', false, error.message);
}

// ------------------------------------------------------------
// PNG-Assets
// ------------------------------------------------------------
const icon = read('assets/icon.png');
const icon32 = read('assets/icon-32.png');
const running = read('assets/icon-running.png');

check('assets/icon.png ist 512x512', (pngSize(icon) || {}).width === 512 && (pngSize(icon) || {}).height === 512, JSON.stringify(pngSize(icon)));
check('assets/icon-32.png ist 32x32', (pngSize(icon32) || {}).width === 32 && (pngSize(icon32) || {}).height === 32, JSON.stringify(pngSize(icon32)));
check('assets/icon-running.png ist 32x32', (pngSize(running) || {}).width === 32 && (pngSize(running) || {}).height === 32, JSON.stringify(pngSize(running)));

const runningImage = decodePng(running);
if (!runningImage) {
  check('assets/icon-running.png lesbar (8 Bit RGBA)', false);
} else {
  let greenPixels = 0;
  for (let at = 0; at < runningImage.data.length; at += 4) {
    const r = runningImage.data[at];
    const g = runningImage.data[at + 1];
    const b = runningImage.data[at + 2];
    const a = runningImage.data[at + 3];
    if (a >= 200 && g >= 180 && r <= 120 && b <= 170) greenPixels += 1;
  }
  check('Tray-Icon hat grünen Statuspunkt', greenPixels >= 8, `${greenPixels} grüne Pixel`);
}

// Das Taskleisten-PNG gibt es nur in Editionen mit neuem Master.
const taskbarFile = path.join(ROOT, 'assets', 'icon-taskbar.png');
if (fs.existsSync(taskbarFile)) {
  const taskbar = read('assets/icon-taskbar.png');
  check('assets/icon-taskbar.png ist 512x512', (pngSize(taskbar) || {}).width === 512 && (pngSize(taskbar) || {}).height === 512, JSON.stringify(pngSize(taskbar)));
  const taskbarImage = decodePng(taskbar);
  if (!taskbarImage) {
    check('assets/icon-taskbar.png lesbar (8 Bit RGBA)', false);
  } else {
    const corner = pixel(taskbarImage, 0, 0);
    const plate = pixel(taskbarImage, 40, 256);
    const logo = pixel(taskbarImage, 256, 256);
    check('Taskleisten-Icon hat transparente Ecken', corner.a === 0, JSON.stringify(corner));
    check('Taskleisten-Icon hat helle Fläche', plate.a === 255 && plate.r >= 200 && plate.g >= 200 && plate.b >= 200, JSON.stringify(plate));
    check('Taskleisten-Icon hat dunkles Logo', logo.r <= 120 && logo.g <= 120 && logo.b <= 120, JSON.stringify(logo));
  }
}

// ------------------------------------------------------------
// ICO-Assets
// ------------------------------------------------------------
for (const relative of ['assets/icon.ico', 'build/icon.ico']) {
  const buffer = read(relative);
  const entries = icoEntries(buffer);
  if (!entries) {
    check(`${relative} ist ein ICO`, false);
    continue;
  }
  check(`${relative} enthält die erwarteten Größen`, sizesOf(entries).join(',') === EXPECTED_SIZES.join(','), sizesOf(entries).join(','));
  check(`${relative} nutzt PNG-Frames`, entries.every((entry) => entry.png && entry.bytes > 0));
  check(`${relative} Frames haben passende Maße`, entries.every((entry) => {
    const frame = buffer.subarray(entry.offset, entry.offset + entry.bytes);
    const size = pngSize(frame);
    return size && size.width === entry.size && size.height === entry.size;
  }));
  check(`${relative} hat gültige Offsets`, entries.every((entry) => entry.offset + entry.bytes <= buffer.length));
}
check('assets/icon.ico und build/icon.ico sind identisch', read('assets/icon.ico').equals(read('build/icon.ico')));

// ------------------------------------------------------------
// AUMID / Fenster-Icon in electron/main.js
// ------------------------------------------------------------
const main = read('electron/main.js').toString('utf8');
check('main.js liest APP_ID aus package.json', main.includes("require('../package.json')") && main.includes('pkg.build.appId'));
check('main.js setzt AUMID editionsabhängig', main.includes('app.setAppUserModelId(AUMID)') && main.includes('const AUMID = PORTABLE_DIR ? process.execPath : APP_ID'));
check('main.js hat keine fest verdrahtete AUMID', !/setAppUserModelId\(\s*['"]/.test(main));
check('package.json hat build.appId', Boolean(pkg && pkg.build && typeof pkg.build.appId === 'string' && pkg.build.appId.length > 0));
const aumidAt = main.indexOf('app.setAppUserModelId');
const readyAt = main.indexOf('app.whenReady()');
check('AUMID wird vor app.whenReady() gesetzt', aumidAt > 0 && readyAt > aumidAt, `${aumidAt} / ${readyAt}`);
check('Hauptfenster nutzt windowIconPath()', main.includes('icon: windowIconPath(),'));
check('HICON wird explizit gesetzt', main.includes('function applyWindowIcon') && main.includes('browserWindow.setIcon(image)') && main.includes('applyWindowIcon(win);'));
check('iconPath löst asar.unpacked auf', main.includes('app.asar.unpacked'));
check('windowIconPath hat PNG-Fallback', main.includes("['icon.ico', 'icon-taskbar.png', 'icon.png']"));

// ------------------------------------------------------------
// Build-Konfiguration
// ------------------------------------------------------------
if (pkg) {
  check('build.asarUnpack enthält assets/icon.ico', Array.isArray(pkg.build && pkg.build.asarUnpack) && pkg.build.asarUnpack.includes('assets/icon.ico'));
  check('build.win.icon zeigt auf build/icon.ico', Boolean(pkg.build && pkg.build.win && pkg.build.win.icon === 'build/icon.ico'));
}

if (failures) {
  console.error(`ICON-ASSETS-TEST FEHLGESCHLAGEN: ${failures} von ${checks}.`);
  process.exit(1);
}
console.log(`Icon-Assets-Test OK: ${checks} Prüfungen.`);
