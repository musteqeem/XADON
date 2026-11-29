// XADON V7 · reqdelay — global join-request approval delay.
const g = require('../../lib/groupline');

module.exports = {
  name: 'reqdelay', alias: ['adddelay', 'approvaldelay'], desc: 'Set join-approval delay (seconds)', usage: '.reqdelay 60', category: 'admin', group: true, admin: true,
  async run({ args, reply, ui, db }) {
    const s = parseInt(args[0], 10);
    if (isNaN(s) || s < 0) return reply(g.say('Request delay', `Currently ${db.get('autoaddDelay', 0)}s. Usage: .reqdelay 60`, 'reqdelay', 'info'));
    db.set('autoaddDelay', s);
    return reply(g.say('Delay set', `Join requests wait ${s}s before approval.`, 'reqdelay', 'success'));
  },
};
