// XADON V11 · PREMIUM — slowmode: one message per N seconds.
// Extra messages are deleted (admins + owner circle exempt).
// Usage: .slowmode 10 | .slowmode off | .slowmode status
const { savePolicy, groupPolicy } = require('../../message-handler');
const g = require('../../lib/groupline');

module.exports = {
  name: 'slowmode',
  alias: ['slowchat', 'ratelimit'],
  desc: 'Rate-limit chatter (one msg per N seconds)',
  usage: '.slowmode 10 | .slowmode off | .slowmode status',
  group: true, admin: true, botAdmin: true, category: 'admin',
  async run({ m, args, reply, ui }) {
    const cur = Number(groupPolicy(m.chat).slowmode) || 0;
    const a = String(args[0] || '').toLowerCase();
    if (!a || a === 'status' || a === 'info') {
      return reply(g.cardS('Slowmode', cur ? `${cur}s per message` : 'OFF', [['delay', cur ? `${cur}s` : 'off'], ['exempt', 'admins · owner circle']], '.slowmode 10 · .slowmode off', 'slowmode'));
    }
    if (/^(off|disable|no|0)$/.test(a)) {
      savePolicy(m.chat, { slowmode: 0 });
      return reply(g.say('Slowmode OFF', 'Everyone can talk freely again.', 'slowmode', 'warn'));
    }
    const secs = Math.min(300, Math.max(3, Number(a) || 0));
    if (!secs) return reply(g.say('Slowmode', 'Usage: .slowmode 10  (3–300 seconds) · .slowmode off', 'slowmode', 'info'));
    savePolicy(m.chat, { slowmode: secs });
    return reply(g.say(`Slowmode ${secs}s`, 'One message per member every few seconds. Flood extras are deleted.', 'slowmode', 'success'));
  },
};
