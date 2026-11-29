// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'rules',
  alias: ['grouprules'],
  desc: 'Set or show group rules',
  usage: '.rules <text>',
  group: true, category: 'group',
  async run({ m, text, reply, ui, db, isAdmin }) {
    const { fonts } = ui;
    const k = `rules:${m.chat}`;
    if (text && isAdmin) { db.set(k, text.slice(0, 800)); return reply(g.say('Rules saved', 'Members can read them with .rules.', 'rules', 'success')); }
    const r = db.get(k, '');
    if (!r) return reply(g.say('No rules', 'Admins can set rules with .rules <text>.', 'rules', 'info'));
    return reply(g.cardS('Group rules', 'be kind', [], `${r}\n\n`, 'rules'));
  },
};
