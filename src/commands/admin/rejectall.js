// XADON V8 · rejectall — reject every pending join request.
const g = require('../../lib/groupline');

module.exports = {
  name: 'rejectall', alias: ['denyall', 'rejectx'], desc: 'Reject all join requests', usage: '.rejectall', group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    try {
      const req = await sock.groupRequestParticipantsList(m.chat).catch(() => []);
      if (!req?.length) return reply(g.say('No requests', 'Nobody is waiting to join.', 'rejectall', 'info'));
      let n = 0;
      for (const r of req) { try { await sock.groupRequestParticipantsUpdate(m.chat, [r.jid || r.id], 'reject'); n++; } catch {} }
      return reply(g.say('Rejected', `${n}/${req.length} request(s) rejected.`, 'rejectall', 'success'));
    } catch { return reply(g.say('Reject failed', 'I need admin rights.', 'rejectall', 'error')); }
  },
};
