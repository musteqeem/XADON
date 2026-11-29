// XADON V7 · joinreq — list / approve / decline pending join requests.
const g = require('../../lib/groupline');

module.exports = {
  name: 'joinreq', alias: ['requests', 'pendingreq'], desc: 'Manage pending join requests', usage: '.joinreq | .joinreq approve | .joinreq decline', category: 'admin', group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, ui }) {
    try {
      const req = await sock.groupRequestParticipantsList(m.chat).catch(() => []);
      const sub = String(args[0] || '').toLowerCase();
      if (sub === 'approve' || sub === 'decline') {
        if (!req?.length) return reply(g.say('No requests', 'Nobody is waiting.', 'joinreq', 'info'));
        const action = sub === 'approve' ? 'approve' : 'reject';
        for (const r of req) await sock.groupRequestParticipantsUpdate(m.chat, [r.jid || r.id], action).catch(() => {});
        return reply(g.say(sub === 'approve' ? 'Approved' : 'Declined', `${req.length} request(s) ${sub}d.`, 'joinreq', 'success'));
      }
      if (!req?.length) return reply(g.say('No requests', 'Nobody is waiting to join.', 'joinreq', 'info'));
      const body = req.slice(0, 30).map((r, i) => `${i + 1}. @${String(r.jid || r.id).split('@')[0]}`).join('\n');
      return reply(g.cardS(`Join requests (${req.length})`, '.joinreq approve | .joinreq decline', [], '', 'joinreq'));
    } catch { return reply(g.say('Requests failed', 'I need admin rights, or this runtime lacks request APIs.', 'joinreq', 'error')); }
  },
};
