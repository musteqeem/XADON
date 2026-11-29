// XADON V8 · groupqr — group invite link + QR image.
const g = require('../../lib/groupline');

module.exports = {
  name: 'groupqr', alias: ['gcqr', 'gclinkx', 'qrinvite'], desc: 'Group invite link + QR', usage: '.groupqr', group: true, admin: true, category: 'admin',
  async run({ sock, m, reply }) {
    let code = null;
    try { code = await sock.groupInviteCode(m.chat); } catch { return reply(g.say('No link', 'I need admin rights to read the invite link.', 'groupqr', 'error')); }
    const link = `https://chat.whatsapp.com/${code}`;
    const qr = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(link)}`;
    try { await sock.sendMessage(m.chat, { image: { url: qr }, caption: g.say('Group invite', link, 'groupqr') }, { quoted: m.raw }); }
    catch { return reply(g.say('Group invite', link, 'groupqr')); }
  },
};
