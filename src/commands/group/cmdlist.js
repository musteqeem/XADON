// XADON AI · cmdlist (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'cmdlist',
  aliases: ['cmdoff', 'disabled'],
  description: 'List disabled commands',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { reply, ui, db } = extra;
    const off = db.get(`disabled:${m.chat}`, []);
    if (!off.length) return reply(g.say('All on', 'No disabled commands in this group.', 'cmdlist', 'info'));
    return reply(g.cardS('Disabled commands', `${off.length} off`, off.map((x) => ['.' + x, 'off']), '', 'cmdlist'));
  },
};
