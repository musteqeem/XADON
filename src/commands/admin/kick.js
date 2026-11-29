const g = require('../../lib/groupline');

module.exports = {
  name: 'kick',
  alias: ['remove'],
  desc: 'Remove a member',
  usage: '.kick @user  |  reply with .kick',
  group: true,
  admin: true,
  botAdmin: true,
  async run({ sock, m, target, fail, reply }) {
    const jid = target();
    if (!jid) return fail('Who should I remove?', 'Mention someone, reply to their message, or type their number.');

    const [result] = await sock.groupParticipantsUpdate(m.chat, [jid], 'remove');
    if (result?.status && result.status !== '200') return fail('Could not remove', `WhatsApp said: ${String(result.status)}`);

    await reply(g.say('Member removed', `@${jid.split('@')[0]} removed by ${m.pushName}`, 'kick'), { mentions: [jid] });
  },
};
