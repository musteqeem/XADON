// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'approveall',
  alias: ['approvex'],
  desc: 'Approve join requests',
  group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    try {
      const req = await sock.groupRequestParticipantsList(m.chat).catch(() => []);
      if (!req?.length) return reply(g.say('No requests', 'Nobody is waiting to join.', 'approveall', 'info'));
      for (const r of req) await sock.groupRequestParticipantsUpdate(m.chat, [r.jid || r.id], 'approve').catch(() => {});
      return reply(g.say('Approved', `${req.length} request(s) approved.`, 'approveall', 'success'));
    } catch { return reply(g.say('Approve failed', 'I need admin rights.', 'approveall', 'error')); }
  },
};
