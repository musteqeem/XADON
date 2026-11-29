// XADON V6 · ANTI — Toggle bad-word filter
// Modes: on = delete only · warn = delete + warn (3 warns = kick) · kick = delete + instant kick · off.
const { savePolicy, groupPolicy, modeOf } = require('../../message-handler');
const g = require('../../lib/groupline');

module.exports = {
  name: 'antibadword',
  alias: ['antibad', 'antiword'],
  desc: 'Toggle bad-word filter (on|warn|kick|off)',
  usage: '.antibadword on | .antibadword warn | .antibadword kick | .antibadword off',
  group: true, admin: true, category: 'admin',
  async run({ sock, m, args, reply, ui }) {
    const cur = modeOf(groupPolicy(m.chat).antibadword);
    const a = String(args[0] || '').toLowerCase();
    let val;
    if (/^(on|enable|yes|1|delete)$/.test(a)) val = true;
    else if (/^(off|disable|no|0)$/.test(a)) val = false;
    else if (/^warn/.test(a)) val = 'warn';
    else if (/^(kick|remove|ban)$/.test(a)) val = 'kick';
    else val = cur === 'off' ? true : false;
    const meta = await sock.groupMetadata(m.chat).catch(() => null);
    savePolicy(m.chat, { antibadword: val, groupName: meta?.subject || 'the group' });
    const label = val === 'warn' ? 'WARN MODE (delete + warn, 3 warns = auto-kick)' : val === 'kick' ? 'KICK MODE (delete + instant kick)' : val ? 'ON (delete only)' : 'OFF';
    return reply(g.say(`Anti Badword ` + label, `Offensive messages from non-admins are removed (bot must be admin).\n\nModes: .antibadword on · .antibadword warn · .antibadword kick · .antibadword off`, 'antibadword', val ? 'success' : 'warn'));
  },
};
