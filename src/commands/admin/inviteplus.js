/** XADON V9 · inviteplus — group invite link + one-tap reset. */
const g = require('../../lib/groupline');

module.exports = {
  name: 'inviteplus',
  alias: ['glink2', 'gclink2'],
  desc: 'Get or reset the group invite link',
  usage: '.inviteplus | .inviteplus reset',
  category: 'admin',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, ui }) {
    const sub = String(args[0] || '').toLowerCase();
    try {
      if (sub === 'reset' || sub === 'revoke' || sub === 'new') {
        await sock.groupRevokeInvite(m.chat);
      }
      const code = await sock.groupInviteCode(m.chat);
      return reply(g.cardS(sub === 'reset' ? 'Invite reset' : 'Group invite', '', [['link', `https://chat.whatsapp.com/${code}`]], sub === 'reset' ? 'Old link is dead. Share the new one.' : 'Share it · reset anytime with .inviteplus reset', 'inviteplus'));
    } catch (e) {
      return reply(g.say('Invite failed', `${String(e.message || e).slice(0, 200)}\nI need admin rights for this.`, 'inviteplus', 'error'));
    }
  },
};
