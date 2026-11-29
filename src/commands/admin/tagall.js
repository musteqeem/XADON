const g = require('../../lib/groupline');

module.exports = {
  name: 'tagall',
  alias: ['everyone', 'all'],
  desc: 'Mention every member',
  usage: '.tagall <message>',
  group: true,
  admin: true,
  async run({ m, group, text, reply }) {
    const members = group.participants;
    const jids = members.map((p) => p.id);
    const msg = (text || '').trim().slice(0, 500);
    const lines = members.map((p, i) => `${String(i + 1).padStart(2, '0')} ${p.admin ? '♛' : '◦'} @${p.id.split('@')[0]}`);
    const head = `⟐ Attention everyone ${g.EYE}\n${g.ARROW} called by ${m.pushName}${msg ? ` · ${msg}` : ''}`;
    await reply(`${head}\n${lines.join('\n')}\n${g.ARROW} total: ${members.length} members\n\n${g.sig()}`, { mentions: jids });
  },
};
