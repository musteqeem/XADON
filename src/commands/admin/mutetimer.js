/** XADON AI · mutetimer — mute a group for a set time, then auto-unmute. */
function parseDur(s = '') {
  const m = String(s).trim().toLowerCase().match(/^(\d+)\s*([smh])$/);
  if (!m) return null;
  const mult = m[2] === 's' ? 1000 : m[2] === 'm' ? 60000 : 3600000;
  const ms = Number(m[1]) * mult;
  if (!ms || ms < 10000 || ms > 12 * 3600000) return null;
  return ms;
}
function fmt(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}
const g = require('../../lib/groupline');

module.exports = {
  name: 'mutetimer',
  alias: ['timedmute', 'mutefor'],
  desc: 'Mute the group for a set time (auto-unmute)',
  usage: '.mutetimer 10m  ·  .mutetimer 1h  ·  .mutetimer 30s',
  category: 'admin', group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, ui }) {
    const ms = parseDur(args[0] || '');
    if (!ms) return reply(g.say('Mute timer', `${ui.fonts.mono('.mutetimer 10m')} (10s – 12h)`, 'mutetimer', 'info'));
    try {
      await sock.groupSettingUpdate(m.chat, 'announcement');
      await reply(g.cardS('Group muted', `auto-unmute in ${fmt(ms)}`, [], 'Only admins can chat till then.', 'mutetimer'));
      setTimeout(() => sock.groupSettingUpdate(m.chat, 'not_announcement').then(() =>
        reply(g.say('Group reopened', `mute timer (${fmt(ms)}) elapsed`, 'mutetimer')).catch(() => {})
      ).catch(() => {}), ms);
    } catch { await reply(g.say('Mute failed', 'I need admin rights with message rights.', 'mutetimer', 'error')); }
  },
};
