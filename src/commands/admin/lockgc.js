// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'lockgc',
  alias: ['gclock'],
  desc: 'Lock group (admins only)',
  group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    await sock.groupSettingUpdate(m.chat, 'announcement').catch(() => { throw new Error('lock failed'); });
    return reply(g.say('Group locked', 'Only admins can send messages now.', 'lockgc', 'success'));
  },
};
