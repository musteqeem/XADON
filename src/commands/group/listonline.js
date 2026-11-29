// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'listonline',
  alias: ['onlinex'],
  desc: 'Show presence hint',
  group: true, category: 'group',
  async run({ sock, m, reply, ui, group }) {
    const { fonts } = ui;
    const n = group?.participants?.length || 0;
    return reply(g.cardS('Group presence', 'members', [['members', fonts.bold(String(n))]], `${fonts.smallCaps('tip: use .tagall for an activity ping')}\n\n`, 'listonline'));
  },
};
