// XADON V7 · pingall - mention every member.
const g = require('../../lib/groupline');

module.exports = {
  name: 'pingall', alias: ['mentionall', 'mall'], desc: 'Mention all group members', usage: '.pingall [message]', category: 'admin', group: true, admin: true,
  async run({ sock, m, text, reply, ui }) {
    try {
      const meta = await sock.groupMetadata(m.chat).catch(() => null);
      const members = (meta?.participants || []).map((p) => p.id || p.jid).filter(Boolean);
      if (!members.length) return reply(g.say('No members', 'Could not read the member list.', 'pingall', 'error'));
      const msg = (text || '').trim().slice(0, 500) || 'Attention everyone!';
      const tags = members.map((j) => '@' + String(j).split('@')[0]);
      const head = '\u25C8 MENTION ALL \u25C8';
      const chunk = 40;
      for (let i = 0; i < members.slice(0, 200).length; i += chunk) {
        const slice = members.slice(i, i + chunk);
        await reply(((i === 0 ? head + '\n' + msg + '\n\n' : '')), { mentions: slice });
        void tags;
      }
      void tags;
    } catch (e) { return reply(g.say('Mention failed', String(e.message || e).slice(0, 200), 'pingall', 'error')); }
  },
};
