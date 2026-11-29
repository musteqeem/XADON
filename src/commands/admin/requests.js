// XADON AI · requests — pending group join requests (Baileys groupRequestParticipantsList).
const g = require('../../lib/groupline');

module.exports = {
  name: 'requests',
  alias: ['reqlist', 'pendings'],
  desc: 'List pending join requests',
  usage: '.requests',
  group: true, admin: true, category: 'admin',
  async run({ sock, m, reply, ui }) {
    try {
      const list = await sock.groupRequestParticipantsList(m.chat).catch(() => null);
      if (!list || !list.length) return reply(g.say('No requests', 'No pending join requests.', 'requests', 'info'));
      const rows = list.slice(0, 20).map((r, i) => [`#${i + 1}`, '@' + String(r.jid || r).split('@')[0]]);
      return reply(g.cardS('Join requests', `${list.length} pending`, null, '', 'requests'), { mentions: list.map((r) => r.jid).filter(Boolean) });
    } catch { return reply(g.say('Not supported', 'This Baileys build has no join-request API.', 'requests', 'error')); }
  },
};
