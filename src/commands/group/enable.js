// XADON AI · enable (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'enable',
  aliases: ['oncmd'],
  description: 'Re-enable a command in this group',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { args, reply, ui, db } = extra;
    const n = String(args[0] || '').toLowerCase();
    if (!n) return reply(g.say('Enable', 'Usage: .enable ping', 'enable', 'info'));
    const k = `disabled:${m.chat}`;
    db.set(k, db.get(k, []).filter((x) => x !== n));
    return reply(g.say('Enabled', `.${n} is on in this group.`, 'enable', 'success'));
  },
};
