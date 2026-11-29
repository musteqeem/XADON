const g = require('../../lib/groupline');

module.exports = {
  name: 'setdesc',
  alias: ['description', 'setdescription'],
  desc: 'Change group description',
  usage: '.setdesc <new description>',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, ui }) {
    const desc = args.join(' ').trim();
    if (!desc) return reply(g.say('Description', 'Type the new description after the command.', 'setdesc', 'info'));
    try { await sock.groupUpdateDescription(m.chat, desc.slice(0, 500)); await reply(g.say('Updated', 'Group description changed.', 'setdesc', 'success')); }
    catch { await reply(g.say('Failed', 'I need admin rights to change the description.', 'setdesc', 'error')); }
  },
};
