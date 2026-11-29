// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'afk',
  alias: ['afkx'],
  desc: 'Set AFK status',
  usage: '.afk <reason>',
  category: 'group',
  async run({ m, text, reply, ui, db }) {
    const { fonts } = ui;
    db.set(`afk:${m.sender}`, { at: Date.now(), reason: text.slice(0, 120) || 'Away' });
    return reply(g.cardS('AFK on', m.pushName, [['reason', fonts.italic(text.slice(0, 120) || 'Away')]], g.sig(), 'afk'));
  },
};
