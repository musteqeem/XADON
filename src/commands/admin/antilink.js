// XADON V6 · ANTI — Toggle group link moderation
// Modes: on = delete only · warn = delete + warn (3 warns = kick) · kick = delete + instant kick · off.
const { savePolicy, groupPolicy, modeOf } = require('../../message-handler');
const g = require('../../lib/groupline');

module.exports = {
  name: 'antilink',
  alias: ['linkguard'],
  desc: 'Toggle group link moderation (on|warn|kick|off)',
  usage: '.antilink on | .antilink warn | .antilink kick | .antilink off',
  group: true, admin: true, category: 'admin',
  async run({ sock, m, args, reply, ui }) {
    const cur = modeOf(groupPolicy(m.chat).antilink);
    const a = String(args[0] || '').toLowerCase();
    let val;
    if (/^(on|enable|yes|1|delete)$/.test(a)) val = true;
    else if (/^(off|disable|no|0)$/.test(a)) val = false;
    else if (/^warn/.test(a)) val = 'warn';
    else if (/^(kick|remove|ban)$/.test(a)) val = 'kick';
    else val = cur === 'off' ? true : false;
    const meta = await sock.groupMetadata(m.chat).catch(() => null);
    savePolicy(m.chat, { antilink: val, groupName: meta?.subject || 'the group' });
    const label = val === 'warn' ? 'WARN MODE (delete + warn, 3 warns = auto-kick)' : val === 'kick' ? 'KICK MODE (delete + instant kick)' : val ? 'ON (delete only)' : 'OFF';
    return reply(g.say(`Anti Link ` + label, `Catches http/https, www., short links AND bare domains (google.com, site.net) — even inside poll questions/options and "dot" evasions. Non-admin links are removed when the bot is a group admin.\n\nModes: .antilink on · .antilink warn · .antilink kick · .antilink off`, 'antilink', val ? 'success' : 'warn'));
  },
};
