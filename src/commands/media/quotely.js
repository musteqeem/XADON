// XADON · quotely — turn a replied message into a quote-card sticker (100% offline, sharp).
module.exports = {
  name: 'quotely',
  alias: ['qc', 'quoteit', 'quotestix'],
  desc: 'Make a quote-card sticker from replied text',
  usage: '.quotely (reply to a message) | .quotely <text>',
  category: 'media',
  async run({ sock, m, text, reply, ui, fail }) {
    const q = m.quoted;
    const body = (text || '').trim() || (q?.body || '').trim();
    if (!body) return fail ? fail('Nothing to quote', 'Reply to a message with .quotely, or type .quotely <text>') : reply('Reply to a message with .quotely');
    let sharp;
    try { sharp = require('sharp'); } catch { return reply(ui.notice('error', 'Quotely failed', 'Image engine (sharp) is not installed on this host.')); }
    const who = q?.sender ? String(q.sender).split('@')[0].split(':')[0] : (m.pushName || 'User');
    const name = (q ? (q.pushName || who) : (m.pushName || 'User')).slice(0, 25) || 'User';
    const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // avatar colour from name hash
    const palette = ['#00a884', '#7f46f0', '#e542a3', '#ff6b00', '#0091ff', '#d3392c'];
    let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0;
    const col = palette[h % palette.length];
    const initial = esc((name.trim()[0] || 'X').toUpperCase());
    // wrap text
    const words = body.replace(/[*_`~]/g, '').split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 30) { lines.push(cur.trim()); cur = w; if (lines.length >= 6) break; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur && lines.length < 6) lines.push(cur.trim());
    const shown = lines.slice(0, 6);
    const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const textSvg = shown.map((l, i) => `<text x="150" y="${150 + i * 40}" font-family="Arial,sans-serif" font-size="30" fill="#e9edef">${esc(l)}</text>`).join('');
    const H = 120 + shown.length * 40 + 70;
    const svg = `<svg width="800" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="${H}" rx="28" fill="#0b141a"/><rect x="24" y="24" width="752" height="${H - 48}" rx="20" fill="#111b21"/><rect x="24" y="24" width="10" height="${H - 48}" rx="5" fill="${col}"/><circle cx="95" cy="85" r="38" fill="${col}"/><text x="95" y="99" font-family="Arial,sans-serif" font-size="42" font-weight="bold" fill="#ffffff" text-anchor="middle">${initial}</text><text x="150" y="95" font-family="Arial,sans-serif" font-size="30" font-weight="bold" fill="${col}">${esc(name)}</text>${textSvg}<text x="740" y="${H - 40}" font-family="Arial,sans-serif" font-size="22" fill="#8696a0" text-anchor="end">${time} ✓✓</text><text x="60" y="${H - 40}" font-family="Arial,sans-serif" font-size="20" fill="#8696a0">XADON</text></svg>`;
    try {
      const webp = await sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
      await sock.sendMessage(m.chat, { sticker: webp }, { quoted: m.raw });
    } catch (e) {
      return reply(ui.notice('error', 'Quotely failed', String(e.message || e).slice(0, 200)));
    }
  },
};
