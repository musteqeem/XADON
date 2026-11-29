// XADON AI · attendance (imported format).
const g = require('../../lib/groupline');

module.exports = {
  name: 'attendance',
  aliases: ['present', 'absen'],
  description: 'Mark attendance today',
  category: 'group',
  groupOnly: true,
  ownerOnly: false,
  async execute(sock, m, extra) {
    const { reply, ui, db } = extra;
    const day = new Date().toISOString().slice(0, 10);
    const k = `attend:${m.chat}:${day}`;
    const list = db.get(k, []);
    if (!list.includes(m.sender)) list.push(m.sender);
    db.set(k, list);
    return reply(g.say('Present', `Marked present for ${day}. Total: ${list.length}.`, 'attendance', 'success'));
  },
};
