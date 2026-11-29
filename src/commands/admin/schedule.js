// XADON · schedule — delayed group announcement (admins). Memory timers.
const timers = new Map(); // id -> { timeout, chat, text, at, by }
let seq = 0;
const parseDur = (s) => {
  const mt = String(s || '').match(/^(\d+)(s|m|h|d)$/i);
  if (!mt) return 0;
  const n = Number(mt[1]);
  const mult = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[mt[2].toLowerCase()];
  return n * mult;
};
const g = require('../../lib/groupline');

module.exports = {
  name: 'schedule',
  alias: ['sched', 'remindin', 'delaymsg'],
  desc: 'Schedule a message in this group',
  usage: '.schedule 10m Meeting in 10 mins  ·  .schedule list  ·  .schedule cancel 2',
  category: 'admin',
  group: true,
  admin: true,
  async run({ sock, args, m, reply, ui, prefix }) {
    const sub = String(args[0] || '').toLowerCase();
    const mine = [...timers.entries()].filter(([, t]) => t.chat === m.chat);
    if (sub === 'list') {
      if (!mine.length) return reply(g.say('Nothing scheduled', `Usage: ${prefix}schedule 30m Good morning`, 'schedule', 'info'));
      return reply(g.cardS('Scheduled messages', `${mine.length} pending`, mine.map(([id, t]) => [`#${id}`, `${new Date(t.at).toLocaleTimeString('en-GB')} — ${t.text.slice(0, 40)}`]), '', 'schedule'));
    }
    if (sub === 'cancel' || sub === 'del') {
      const id = Number(args[1]);
      const t = timers.get(id);
      if (!t || t.chat !== m.chat) return reply(g.say('Not found', 'Use .schedule list to see IDs.', 'schedule', 'error'));
      clearTimeout(t.timeout); timers.delete(id);
      return reply(g.say('Cancelled', `Scheduled message #${id} removed.`, 'schedule', 'warn'));
    }
    const ms = parseDur(args[0]);
    const text = args.slice(1).join(' ').trim();
    if (!ms || ms < 10_000 || ms > 7 * 86_400_000) {
      return reply(g.say('Schedule', `Usage: ${prefix}schedule 30m <message>\nUnits: s m h d (min 10s, max 7d).\n${prefix}schedule list · ${prefix}schedule cancel <id>`, 'schedule', 'info'));
    }
    if (!text) return reply(g.say('No message', 'Add the announcement text after the delay.', 'schedule', 'error'));
    const id = ++seq;
    const at = Date.now() + ms;
    const timeout = setTimeout(async () => {
      timers.delete(id);
      try { await reply(g.say('Scheduled announcement', text, 'schedule')); } catch {}
    }, ms);
    if (timeout.unref) timeout.unref();
    timers.set(id, { timeout, chat: m.chat, text: text.slice(0, 1000), at, by: m.sender });
    return reply(g.say('Scheduled', `#${id} will post in ${args[0]}.`, 'schedule', 'success'));
  },
};
