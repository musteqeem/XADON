// XADON AI · attendlist (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'attendlist',
  aliases: ['absenlist'],
  description: 'Show today attendance',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { reply, ui, db } = extra;
    const day = new Date().toISOString().slice(0, 10);
    const list = db.get(`attend:${m.chat}:${day}`, []);
    if (!list.length) return reply(g.say('Nobody yet', `No attendance for ${day}. Type .attendance to mark present.`, 'attendlist', 'info'));
    const rows = list.slice(0, 25).map((j, i) => [`#${i + 1}`, '@' + String(j).split('@')[0]]);
    return reply(g.cardS('Attendance', `${day} — ${list.length} present`, null, '', 'attendlist'), { mentions: list });
  },
};
