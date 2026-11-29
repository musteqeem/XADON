// XADON V7 · gsclear — delete tracked group statuses.
const fx = require('../../lib/premium-fx');
const g = require('../../lib/groupline');

module.exports = {
  name: 'gsclear', alias: ['gsdel', 'clearstatus'], desc: 'Delete tracked group statuses', usage: '.gsclear', category: 'admin', group: true, admin: true,
  async run({ sock, m, reply, ui }) {
    try {
      const ids = fx.clearIds(m.chat);
      if (!ids.length) return reply(g.say('Nothing tracked', 'No statuses tracked for this group.', 'gsclear', 'info'));
      let ok = 0;
      for (const id of ids) {
        try { if (typeof sock.deleteGroupStatus === 'function') { await sock.deleteGroupStatus(m.chat, { remoteJid: m.chat, fromMe: true, id }); ok++; } } catch {}
        await new Promise((r) => setTimeout(r, 300));
      }
      return reply(g.say('Cleared', `Removed ${ok}/${ids.length} tracked status(es).`, 'gsclear', 'success'));
    } catch (e) { return reply(g.say('Clear failed', String(e.message || e).slice(0, 200), 'gsclear', 'error')); }
  },
};
