// XADON AI · unwarn — remove one/all warnings.
const g = require('../../lib/groupline');

module.exports = {
  name: 'unwarn',
  alias: ['removewarn'],
  desc: 'Remove warnings from a member',
  usage: '.unwarn @user | .unwarn @user all',
  group: true, admin: true, category: 'admin',
  async run({ m, args, reply, ui, fail, target, db }) {
    const jid = target();
    if (!jid) return fail('Who?', 'Mention or reply: .unwarn @user');
    const key = `warns:${m.chat}:${jid}`;
    const warns = db.get(key, []);
    if (!warns.length) return reply(g.say('Clean', `@${jid.split('@')[0]} has no warnings.`, 'unwarn', 'info'));
    if (/^all$/i.test(args[1] || args[0] || '')) { db.set(key, []); return reply(g.say('Cleared', `All warnings for @${jid.split('@')[0]} removed.`, 'unwarn', 'success')); }
    warns.pop();
    db.set(key, warns);
    return reply(g.say('Unwarned', `@${jid.split('@')[0]} now has ${warns.length}/3 warnings.`, 'unwarn', 'success'));
  },
};
