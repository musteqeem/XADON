const g = require('../../lib/groupline');

module.exports = {
  name: 'unmute',
  alias: ['unlock', 'open'],
  desc: 'Everyone can send messages',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, reply, ui }) {
    await sock.groupSettingUpdate(m.chat, 'not_announcement');
    await reply(g.say('Group opened', 'Everyone can send messages now.', 'unmute', 'success'));
  },
};
