// Builds "AmiT Product Experience Zone.app" zips for macOS from the official Electron darwin zips, on Windows.
// The zip is rewritten entry by entry (raw copy), so Unix modes and symlinks inside Electron.framework survive.
// Usage: node make-mac.cjs <electron-darwin.zip> <app.asar> <icondir> <readme.txt> <first-open.command> <version> <out.zip>
const fs = require('node:fs');
const zlib = require('node:zlib');

const [srcZip, asarPath, iconDir, readmePath, cmdPath, version, outZip] = process.argv.slice(2);
const APP = 'AmiT Product Experience Zone';
const buf = fs.readFileSync(srcZip);

// ---- read the central directory ----
let eocd = -1;
for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
if (eocd < 0) throw new Error('no EOCD');
const count = buf.readUInt16LE(eocd + 10), cdOff = buf.readUInt32LE(eocd + 16);
if (count === 0xffff || cdOff === 0xffffffff) throw new Error('zip64 not supported');
const entries = [];
for (let p = cdOff, i = 0; i < count; i++) {
  if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central header');
  const e = {
    madeBy: buf.readUInt16LE(p + 4), need: buf.readUInt16LE(p + 6), flags: buf.readUInt16LE(p + 8), method: buf.readUInt16LE(p + 10),
    time: buf.readUInt16LE(p + 12), date: buf.readUInt16LE(p + 14), crc: buf.readUInt32LE(p + 16), csize: buf.readUInt32LE(p + 20), usize: buf.readUInt32LE(p + 24),
    ext: buf.readUInt32LE(p + 38), lho: buf.readUInt32LE(p + 42),
  };
  const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
  e.name = buf.toString('utf8', p + 46, p + 46 + nl);
  p += 46 + nl + xl + cl;
  // raw compressed data from the local header
  const lnl = buf.readUInt16LE(e.lho + 26), lxl = buf.readUInt16LE(e.lho + 28);
  const ds = e.lho + 30 + lnl + lxl;
  e.data = buf.subarray(ds, ds + e.csize);
  entries.push(e);
}

// ---- CRC32 ----
const T = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
function fileEntry(name, content, mode = 0o100644) {
  const data = zlib.deflateRawSync(content, { level: 9 });
  return { madeBy: (3 << 8) | 20, need: 20, flags: 0x800, method: 8, time: dosTime, date: dosDate, crc: crc32(content), csize: data.length, usize: content.length, ext: (mode << 16) >>> 0, name, data };
}
const unpack = e => e.method === 0 ? Buffer.from(e.data) : zlib.inflateRawSync(e.data);

// ---- icon (.icns with PNG entries) ----
const icnsParts = [['icp4', 16], ['icp5', 32], ['icp6', 64], ['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024], ['ic11', 32], ['ic12', 64], ['ic13', 256], ['ic14', 512]]
  .map(([type, size]) => { const png = fs.readFileSync(`${iconDir}/${size}.png`); const h = Buffer.alloc(8); h.write(type, 0, 'ascii'); h.writeUInt32BE(png.length + 8, 4); return Buffer.concat([h, png]); });
const icnsBody = Buffer.concat(icnsParts), icnsHead = Buffer.alloc(8);
icnsHead.write('icns', 0, 'ascii'); icnsHead.writeUInt32BE(icnsBody.length + 8, 4);
const icns = Buffer.concat([icnsHead, icnsBody]);

// ---- rewrite ----
const OLD = 'Electron.app/', NEW = `${APP}.app/`;
const out = [];
for (const e of entries) {
  if (!e.name.startsWith(OLD)) { out.push({ ...e, flags: e.flags & ~0x8 }); continue; }   // LICENSE files, version: keep as they are
  const rel = e.name.slice(OLD.length);
  if (rel === 'Contents/Resources/default_app.asar') continue;
  if (rel === 'Contents/Resources/electron.icns') { out.push(fileEntry(NEW + 'Contents/Resources/app.icns', icns, (e.ext >>> 16) || 0o100644)); continue; }
  if (rel === 'Contents/Info.plist') {
    let x = unpack(e).toString('utf8');
    const set = (key, val) => {
      const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
      if (!re.test(x)) throw new Error('plist key missing ' + key);
      x = x.replace(re, `$1${val}$2`);
    };
    set('CFBundleDisplayName', APP); set('CFBundleName', APP); set('CFBundleIconFile', 'app.icns');
    set('CFBundleIdentifier', 'com.acemicromatic.amit.experiencezone');
    set('CFBundleShortVersionString', version); set('CFBundleVersion', version);
    set('LSApplicationCategoryType', 'public.app-category.business');
    // integrity entry pointed at the removed default_app.asar (only checked when the integrity fuse is on, which it is not)
    x = x.replace(/\s*<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<\/dict>\s*<\/dict>/, '');
    // no camera / microphone / Bluetooth prompts: the app never uses them
    x = x.replace(/\s*<key>NS(Audio|Bluetooth\w*|Camera|Microphone)\w*UsageDescription<\/key>\s*<string>[^<]*<\/string>/g, '');
    out.push(fileEntry(NEW + rel, Buffer.from(x, 'utf8'), (e.ext >>> 16) || 0o100644));
    continue;
  }
  out.push({ ...e, name: NEW + rel, flags: (e.flags & ~0x8) | 0x800 });   // no data descriptor: sizes go in the local header
}
out.push(fileEntry(NEW + 'Contents/Resources/app.asar', fs.readFileSync(asarPath)));
out.push(fileEntry('README-Mac.txt', fs.readFileSync(readmePath)));
out.push(fileEntry('First-time-open.command', fs.readFileSync(cmdPath), 0o100755));

// ---- write ----
const fd = fs.openSync(outZip, 'w');
let off = 0; const cds = [];
for (const e of out) {
  const nb = Buffer.from(e.name, 'utf8');
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(e.need, 4); h.writeUInt16LE(e.flags, 6); h.writeUInt16LE(e.method, 8);
  h.writeUInt16LE(e.time, 10); h.writeUInt16LE(e.date, 12); h.writeUInt32LE(e.crc, 14); h.writeUInt32LE(e.csize, 18); h.writeUInt32LE(e.usize, 22);
  h.writeUInt16LE(nb.length, 26); h.writeUInt16LE(0, 28);
  fs.writeSync(fd, h); fs.writeSync(fd, nb); fs.writeSync(fd, e.data);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(e.madeBy, 4); c.writeUInt16LE(e.need, 6); c.writeUInt16LE(e.flags, 8); c.writeUInt16LE(e.method, 10);
  c.writeUInt16LE(e.time, 12); c.writeUInt16LE(e.date, 14); c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.csize, 20); c.writeUInt32LE(e.usize, 24);
  c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(e.ext >>> 0, 38); c.writeUInt32LE(off, 42);
  cds.push(c, nb);
  off += 30 + nb.length + e.data.length;
  if (off > 0xffffffff) throw new Error('too big for zip32');
}
const cd = Buffer.concat(cds);
fs.writeSync(fd, cd);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(out.length, 8); end.writeUInt16LE(out.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
fs.writeSync(fd, end); fs.closeSync(fd);

const links = out.filter(e => ((e.ext >>> 16) & 0o170000) === 0o120000).length;
console.log(`ok ${outZip}: ${out.length} entries, ${links} symlinks kept, ${(off / 1048576).toFixed(1)} MB`);
