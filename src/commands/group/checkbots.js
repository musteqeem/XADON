// XADON AI · checkbots — list suspected bot accounts in the group (about-line scan via Baileys fetchStatus).
const g = require('../../lib/groupline');

module.exports = {
  name: 'checkbots',
  alias: ['listbots', 'botscan'],
  desc: 'List suspected bots in the group',
  usage: '.checkbots',
  group: true, category: 'group',
  async run({ sock, m, reply, ui }) {
    const meta = await sock.groupMetadata(m.chat).catch(() => null);
    if (!meta) return reply(g.say('No metadata', 'Could not fetch group info.', 'checkbots', 'error'));
    const parts = (meta.participants || []).slice(0, 25);
    const found = [];
    for (const p of parts) {
      const jid = p.id || p.jid;
      if (!jid) continue;
      let about = '';
      try { about = (await sock.fetchStatus(jid).catch(() => null))?.status || ''; } catch {}
      const num = jid.split('@')[0];
      if (/bot/i.test(about) || /bot$/i.test(num) || /cody|kord|wolf|xadon|ai[_-]?bot/i.test(about + ' ' + num)) found.push([num.slice(-6), about.slice(0, 40) || 'no about']);
    }
    if (!found.length) return reply(g.say('Clean scan', 'No suspected bots among the first 25 members.', 'checkbots', 'success'));
    return reply(g.cardS('Suspected bots', `${found.length} flagged`, found, '', 'checkbots'));
  },
};
