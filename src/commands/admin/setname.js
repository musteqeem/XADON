const g = require('../../lib/groupline');

module.exports = {
  name: 'setname',
  alias: ['subject', 'setsubject', 'gname'],
  desc: 'Change group name',
  usage: '.setname <new name>',
  group: true, admin: true, botAdmin: true,
  async run({ sock, m, args, reply, ui }) {
    const name = args.join(' ').trim();
    if (!name) return reply(g.say('Group name', 'Type the new name after the command.', 'setname', 'info'));
    try { await sock.groupUpdateSubject(m.chat, name.slice(0, 100)); await reply(g.say('Updated', `Group renamed to ${name.slice(0, 60)}.`, 'setname', 'success')); }
    catch { await reply(g.say('Failed', 'I need admin rights to rename the group.', 'setname', 'error')); }
  },
};
