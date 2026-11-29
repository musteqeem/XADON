// XADON AI · tagadmins — mention only group admins.
const g = require('../../lib/groupline');

module.exports = {
  name: 'tagadmins',
  alias: ['admins', 'admintag'],
  desc: 'Mention all group admins',
  usage: '.tagadmins [message]',
  group: true, category: 'group',
  async run({ sock, m, text, reply }) {
    const meta = await sock.groupMetadata(m.chat).catch(() => null);
    if (!meta) return reply(g.say('No metadata', 'Could not fetch group info.', 'tagadmins', 'error'));
    const admins = (meta.participants || []).filter((p) => p.admin).map((p) => p.id || p.jid).filter(Boolean);
    if (!admins.length) return reply(g.say('No admins', 'No admin records found.', 'tagadmins', 'info'));
    const msg = (text || '').trim().slice(0, 300);
    const tags = admins.map((j) => '@' + j.split('@')[0]).join(' ');
    await reply(`♛ Admins ${g.EYE}\n${g.ARROW} ${msg || 'all admins report here'}\n${tags}\n\n${g.sig()}`, { mentions: admins });
  },
};
