// XADON V7 · autodecline — auto-decline join requests.
const g = require('../../lib/groupline');

module.exports = {
  name: 'autodecline', alias: ['autoreject', 'nodecline'], desc: 'Auto-decline join requests', usage: '.autodecline on|off', category: 'admin', group: true, admin: true,
  async run({ m, args, reply, ui, db }) {
    const sub = String(args[0] || '').toLowerCase();
    const key = `autodecline:${m.chat}`;
    if (sub === 'on' || sub === '1') { db.set(key, true); return reply(g.say('Auto decline ON', 'Pending join requests are declined automatically.', 'autodecline', 'success')); }
    if (sub === 'off' || sub === '0') { db.set(key, false); return reply(g.say('Auto decline OFF', 'Requests stay pending.', 'autodecline', 'warn')); }
    return reply(g.say('Auto decline', `Currently ${db.get(key, false) ? 'ON' : 'OFF'}. Usage: .autodecline on|off`, 'autodecline', 'info'));
  },
};
