// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'unlockgc',
  alias: ['gcunlock'],
  desc: 'Unlock group chat',
  group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    await sock.groupSettingUpdate(m.chat, 'not_announcement').catch(() => { throw new Error('unlock failed'); });
    return reply(g.say('Group unlocked', 'Everyone can send messages now.', 'unlockgc', 'success'));
  },
};
