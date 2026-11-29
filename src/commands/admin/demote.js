const g = require('../../lib/groupline');

module.exports = {
  name: 'demote',
  alias: ['unadmin', 'deadmin'],
  desc: 'Demote a group admin',
  usage: '.demote @user  |  reply with .demote',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, target, fail, reply }) {
    const jid = target();
    if (!jid) return fail('Who to demote?', 'Mention someone, reply to them, or type their number.');
    await sock.groupParticipantsUpdate(m.chat, [jid], 'demote');
    await reply(g.say('Demoted', `@${jid.split('@')[0]} is no longer an admin`, 'demote'), { mentions: [jid] });
  },
};
