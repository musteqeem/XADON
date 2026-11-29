// XADON · cmdpic — toggle per-command beauty images (menu-style image + caption).
// Only matching commands carry an image; everything else is untouched. Default: on.
const cmdpic = require('../../lib/cmdpic');
module.exports = {
  name: 'cmdpic', alias: ['cmdpics', 'commandpic'], desc: 'Toggle beauty images on matching commands', usage: '.cmdpic on | .cmdpic off', category: 'owner', owner: true,
  async run({ args, reply, ui }) {
    const a = String(args[0] || '').toLowerCase();
    if (/^(on|enable|yes|1)$/.test(a)) {
      cmdpic.setOn(true);
      return reply(ui.notice('success', 'Command pictures on', 'Matching commands now reply with their beauty image + caption, just like the menu.'));
    }
    if (/^(off|disable|no|0)$/.test(a)) {
      cmdpic.setOn(false);
      return reply(ui.notice('warn', 'Command pictures off', 'All commands reply with plain text only.'));
    }
    const rows = cmdpic.list().map(([img, cmds]) => [img, cmds]);
    return reply(ui.card({ icon: '◍', title: 'Command pictures', subtitle: `currently: ${cmdpic.isOn() ? 'on' : 'off'} — usage: .cmdpic on|off`, rows, body: 'Each image shows on exactly 3 matching commands.' }));
  },
};
