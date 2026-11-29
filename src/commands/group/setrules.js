// XADON AI · setrules (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'setrules',
  aliases: ['ruleset'],
  description: 'Set group rules text',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { args, reply, ui, db } = extra;
    if (!args.length) return reply(g.say('Set rules', 'Usage: .setrules no spam, no links...', 'setrules', 'info'));
    db.set(`rules:${m.chat}`, args.join(' ').slice(0, 800));
    return reply(g.say('Rules saved', 'Members read them with .rules.', 'setrules', 'success'));
  },
};
