// XADON AI · GROUP — premium unicode card, no emojis.
const g = require('../../lib/groupline');

module.exports = {
  name: 'kickinactive',
  alias: ['inactivex'],
  desc: 'Preview inactive sweep',
  group: true, admin: true, category: 'admin',
  async run({ reply, ui, sock, m }) {
    const { fonts } = ui;
    const meta = await sock.groupMetadata(m.chat).catch(() => null);
    const n = meta?.participants?.length || 0;
    return reply(g.cardS('Inactive sweep', 'safe preview', [['members', fonts.bold(String(n))]], `${fonts.smallCaps('auto-kick needs 30-day logs. Reply-kick one by one with .kick for now.')}\n\n`, 'kickinactive'));
  },
};
