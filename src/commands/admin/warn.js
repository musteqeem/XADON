/** XADON warn system — 3 strikes auto-kick. Clean groupline replies. */
const g = require('../../lib/groupline');

module.exports = {
  name: 'warn',
  alias: ['warnuser'],
  desc: 'Warn a member (3 = kick)',
  usage: '.warn @user reason  ·  .warn reset @user',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, target, db, fail }) {
    const jid = target();
    if (!jid) return fail('Who to warn?', 'Mention, reply to, or type the number.');
    const key = `warns:${m.chat}:${jid}`;
    const tag = `@${jid.split('@')[0]}`;
    if (/^(reset|clear|0)$/i.test(args[0] || '')) { db.set(key, []); return reply(g.say('Warnings cleared', `All warnings for ${tag} removed.`, 'warn', 'success')); }
    // When first arg is a mention/number it is consumed as the target; rest is the reason.
    let reason = args.join(' ').replace(/@\d+/g, '').replace(/^\d+\s*/, '').trim() || 'No reason given';
    if (/^(reset|clear)/i.test(reason)) reason = 'No reason given';
    const warns = db.get(key, []);
    warns.push({ by: m.sender, reason: reason.slice(0, 200), at: Date.now() });
    db.set(key, warns.slice(-10));
    if (warns.length >= 3) {
      db.set(key, []);
      try { await sock.groupParticipantsUpdate(m.chat, [jid], 'remove'); } catch {}
      return reply(g.say('3 strikes — removed', `${tag} reached 3 warnings and was removed · last reason: ${reason.slice(0, 120)}`, 'warn'), { mentions: [jid] });
    }
    await reply(g.say(`Warning ${warns.length}/3`, `${tag}: ${reason.slice(0, 150)} · 3 warnings = automatic removal`, 'warn'), { mentions: [jid] });
  },
};
