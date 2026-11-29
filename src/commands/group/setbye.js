// XADON AI · setbye (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'setbye',
  aliases: ['setgoodbye2'],
  description: 'Set goodbye message',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { args, reply, ui, db } = extra;
    const { savePolicy } = require('../../message-handler');
    const t = args.join(' ').trim();
    if (!t) return reply(g.say('Set bye', 'Usage: .setbye Goodbye @user, see you soon!', 'setbye', 'info'));
    savePolicy(m.chat, { goodbye: true, goodbyeText: t.slice(0, 400) });
    db.set(`goodbye:${m.chat}`, t.slice(0, 400));
    return reply(g.say('Goodbye saved', t.slice(0, 200), 'setbye', 'success'));
  },
};
