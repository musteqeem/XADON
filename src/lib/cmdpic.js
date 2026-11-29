/**
 * XADON · CMDPIC — per-command beauty images (like the menu banner).
 *
 * Only MATCHING commands get an image with their reply:
 *   settings.png     → settings · setformat · setreply
 *   security.png     → phishcheck · sslcheck · safecheck
 *   audio_sticker.png→ stickervid · sticker · toaudio
 *   wallpaper.png    → wallpaper · chatheme · setmenuimg
 *   gallery.png      → gallery · showcase · photostrip
 *   star.png         → menu · help · alive
 *
 * Toggle: .cmdpic on | .cmdpic off   (default: on)
 * Wiring: handler reply() attaches { image } when the command matches,
 * and lib/format sendFormatted sends it as image+caption. Plain-text
 * commands are untouched, and .setformat still styles the caption path
 * for non-image formats (canvas/animated ignore the static image).
 */
const fs = require('fs');
const path = require('path');
const db = require('./database');

const DIR = path.resolve(__dirname, '../../assets/cmdpic');

const MAP = {
  'settings.png': ['settings', 'setformat', 'setreply'],
  'security.png': ['phishcheck', 'sslcheck', 'safecheck'],
  'audio_sticker.png': ['stickervid', 'sticker', 'toaudio'],
  'wallpaper.png': ['wallpaper', 'chatheme', 'setmenuimg'],
  'gallery.png': ['gallery', 'showcase', 'photostrip'],
  'star.png': ['menu', 'help', 'alive'],
};

const CMD2FILE = {};
for (const [file, cmds] of Object.entries(MAP)) for (const c of cmds) CMD2FILE[c] = file;

const cache = new Map(); // file -> Buffer

function isOn() {
  try { return db.get('cmdpic', true) !== false; } catch { return true; }
}
function setOn(v) { db.set('cmdpic', !!v); }

function imageFor(cmdName) {
  if (!isOn()) return null;
  const file = CMD2FILE[String(cmdName || '').toLowerCase()];
  if (!file) return null;
  try {
    if (cache.has(file)) return cache.get(file);
    const full = path.join(DIR, file);
    if (!fs.existsSync(full)) return null;
    const buf = fs.readFileSync(full);
    if (!buf?.length) return null;
    if (cache.size > 12) cache.clear();
    cache.set(file, buf);
    return buf;
  } catch { return null; }
}

function list() { return Object.entries(MAP).map(([f, cmds]) => [f.replace(/\.png$/, ''), cmds.join(' · ')]); }

module.exports = { MAP, CMD2FILE, isOn, setOn, imageFor, list, DIR };
