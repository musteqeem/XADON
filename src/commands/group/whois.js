// XADON AI · whois — group member card (join position, admin, number).
const g = require('../../lib/groupline');

module.exports = {
  name: 'whois',
  alias: ['member', 'who'],
  desc: 'Show group member info',
  usage: '.whois @user',
  group: true, category: 'group',
  async run({ sock, m, reply, ui, target, fail, group }) {
    const jid = target();
    if (!jid) return fail('Who?', 'Mention or reply to a member: .whois @user');
    let meta = group;
    try { if (!meta) meta = await sock.groupMetadata(m.chat); } catch {}
    const p = (meta?.participants || []).find((x) => [x.id, x.jid, x.lid].filter(Boolean).some((v) => String(v).split('@')[0].split(':')[0] === jid.split('@')[0]));
    const rows = [['jid', jid], ['admin', p?.admin || 'member'], ['in group', meta ? 'yes' : 'unknown']];
    return reply(g.cardS('Member', '@' + jid.split('@')[0], null, '', 'whois'), { mentions: [jid] });
  },
};
