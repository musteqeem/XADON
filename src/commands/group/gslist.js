// XADON V7 · gslist — list groups (for status targeting).
const g = require('../../lib/groupline');

module.exports = {
  name: 'gslist', alias: ['mygroups', 'listgc'], desc: 'List groups the bot is in', usage: '.gslist', category: 'group', group: false, admin: false,
  async run({ sock, reply, ui }) {
    try {
      const groups = await sock.groupFetchAllParticipating().catch(() => ({}));
      const ids = Object.keys(groups || {});
      if (!ids.length) return reply(g.say('No groups', 'The bot is not in any group.', 'gslist', 'info'));
      const body = ids.slice(0, 25).map((id, i) => `${i + 1}. ${(groups[id]?.subject || 'Group').slice(0, 40)}\n   ${id}`).join('\n');
      return reply(g.cardS(`Groups (${ids.length})`, 'status targeting', [], body + (ids.length > 25 ? `\n… and ${ids.length - 25} more` : ''), 'gslist'));
    } catch (e) { return reply(g.say('List failed', String(e.message || e).slice(0, 200), 'gslist', 'error')); }
  },
};
