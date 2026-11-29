const g = require('../../lib/groupline');

module.exports = {
  name: 'promote',
  alias: ['admin', 'makeadmin'],
  desc: 'Promote a member to admin',
  usage: '.promote @user  |  reply with .promote',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, target, fail, reply }) {
    const jid = target();
    if (!jid) return fail('Who to promote?', 'Mention someone, reply to them, or type their number.');
    await sock.groupParticipantsUpdate(m.chat, [jid], 'promote');
    await reply(g.say('Promoted', `@${jid.split('@')[0]} is now an admin`, 'promote'), { mentions: [jid] });
  },
};
