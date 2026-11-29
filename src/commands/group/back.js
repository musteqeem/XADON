// XADON AI · back — return from AFK.
const g = require('../../lib/groupline');

module.exports = {
  name: 'back',
  alias: ['imback', 'unafk'],
  desc: 'Clear your AFK status',
  usage: '.back',
  category: 'group',
  async run({ m, reply, ui, db }) {
    if (!db.get(`afk:${m.sender}`, null)) return reply(g.say('Not AFK', 'You were not marked AFK.', 'back', 'info'));
    db.delete(`afk:${m.sender}`);
    return reply(g.say('Welcome back', `@${m.sender.split('@')[0]} is back.`, 'back', 'success'));
  },
};
