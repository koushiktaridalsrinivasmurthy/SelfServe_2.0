// After electron-builder: put release\ files into release\Windows and release\Mac so they are easy to copy.
//   Windows: *-portable.exe, *-win.zip, win-unpacked\   (the new win-unpacked replaces the previous one)
//   Mac:     *-mac-*.zip, *-mac.zip, *.dmg
// Build leftovers (builder-debug.yml, *.blockmap, builder-effective-config.yaml) are removed.
const fs = require('node:fs');
const path = require('node:path');

const REL = path.join(__dirname, '..', 'release');
const WIN = path.join(REL, 'Windows'), MAC = path.join(REL, 'Mac');
fs.mkdirSync(WIN, { recursive: true });
fs.mkdirSync(MAC, { recursive: true });

for (const name of fs.readdirSync(REL)) {
  const p = path.join(REL, name);
  if (name === 'Windows' || name === 'Mac') continue;
  let dest = null;
  if (name === 'win-unpacked') {
    const old = path.join(WIN, 'win-unpacked');
    if (fs.existsSync(old)) fs.rmSync(old, { recursive: true, force: true });
    dest = WIN;
  } else if (/-portable\.exe$|-win\.zip$/i.test(name)) dest = WIN;
  else if (/-mac(-[a-z0-9]+)?\.zip$|\.dmg$/i.test(name)) dest = MAC;
  else if (/^builder-(debug\.yml|effective-config\.yaml)$|\.blockmap$/i.test(name)) { fs.rmSync(p, { force: true }); console.log(`removed ${name}`); continue; }
  if (!dest) { console.log(`left in release\\: ${name}`); continue; }
  move(p, path.join(dest, name));
  console.log(`${name} -> ${path.basename(dest)}\\`);
}

/** Rename, retrying while antivirus still holds a freshly built file; last resort: copy, then delete. */
function move(from, to) {
  for (let i = 0; i < 10; i++) {
    try { fs.renameSync(from, to); return; } catch (e) {
      if (e.code !== 'EPERM' && e.code !== 'EBUSY') throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);   // wait 1.5 s
    }
  }
  fs.cpSync(from, to, { recursive: true });
  fs.rmSync(from, { recursive: true, force: true });
}
