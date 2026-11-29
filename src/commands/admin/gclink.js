// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'gclink',
  alias: ['glinkx'],
  desc: 'Get group invite link',
  group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    const { fonts } = ui;
    try {
      const code = await sock.groupInviteCode(m.chat);
      return reply(g.cardS('Invite link', 'share carefully', [], `${fonts.mono(`https://chat.whatsapp.com/${code}`)}\n\n`, 'gclink'));
    } catch { return reply(g.say('No link', 'I need admin rights to fetch the link.', 'gclink', 'error')); }
  },
};
