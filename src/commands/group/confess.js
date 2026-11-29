// XADON · confess — anonymous confession posted by the bot (sender hidden).
const g = require('../../lib/groupline');

module.exports = {
  name: 'confess',
  alias: ['confession', 'anonconfess'],
  desc: 'Post an anonymous confession here',
  usage: '.confess I actually love Mondays',
  category: 'group',
  group: true,
  async run({ args, reply }) {
    const text = args.join(' ').trim();
    if (!text) return reply(g.say('Confess', 'Usage: .confess <your secret> — the bot posts it with no name attached.', 'confess', 'info'));
    if (text.length > 800) return reply(g.say('Too long', 'Keep confessions under 800 characters.', 'confess', 'error'));
    try {
      await reply(`◌ Anonymous confession ${g.EYE}\n${g.ARROW} "${text}"\n${g.ARROW} send yours with .confess\n\n${g.sig()}`);
    } catch { return reply(g.say('Failed', 'Could not post that confession.', 'confess', 'error')); }
  },
};
