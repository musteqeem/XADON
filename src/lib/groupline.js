/**
 * XADON · GROUPLINE — clean premium replies for group + admin commands.
 *
 * No boxes, no cards, no heavy UI. Every reply is high-level plain text
 * with rare premium unicode, in the same fitted style as .ping:
 *
 *   ❖ Group muted successfully ◉
 *   ⟶ only admins can send messages now
 *
 *   ⌬ xadon ai · premium
 *
 * Line 1:  {mark} {Title} {eye}
 * Line 2:  ⟶ {detail}            (optional)
 * Line 3:  tiny signature        (same family as ping / anti replies)
 *
 * Plain text only (no font transforms) so EVERY .setformat style
 * (raw / clean / elder / retro / mono / neon / canvas / animated …)
 * modifies these replies through fmt.sendFormatted, exactly like .ping.
 *
 * Usage in any group/admin command:
 *   const g = require('../../lib/groupline');
 *   return reply(g.say('Group muted successfully', 'only admins can send messages now', 'mute'));
 *   return reply(g.say('No rules', 'admins can set rules with .rules <text>', 'rules', 'info'));
 *   return reply(g.list('Group rules', ['no spam', 'be kind'], 'rules'));
 *   return reply(g.cardS('Invite link', 'share with care', null, 'https://…', 'invite'));
 */

const EYE = '◉';
const ARROW = '⟶';

const liveSig = () => {
  try { return require('./ui').footer(); }
  catch { return '⌬ xadon ai · premium'; }
};

/* Rare premium marks, curated one-by-one per command. */
const MARKS = {
  // ——— admin (src/commands/admin) ———
  mute: '◈', unmute: '◇', lockgc: '◈', unlockgc: '◇', lockdown: '⬔',
  unlockall: '⬣', lock: '◈', unlock: '◇', open: '◇', close: '◈',
  kick: '⊘', kickall: '⦿', tempkick: '◔', ghostkick: '◑',
  kickinactive: '◕', promote: '♛', demote: '◦', warn: '⚠',
  unwarn: '✓', warnings: '☰', warntop: '✦', add: '＋',
  invite: '✉', inviteplus: '✉', gclink: '⌘', groupqr: '⌗',
  revoke: '⎋', setname: '✎', setdesc: '✎', setpp: '◍',
  tagall: '⟐', everybody: '⟐', tagadmins: '♛', pingall: '◉',
  hidetag: '◌', luxurytag: '✧', gather: '⬣', summon: '⬢',
  rollcall: '☰', disarm: '⛨', warzone: '⚠', vanish: '◌',
  slowmode: '⏳', ephemeral: '◔', closetime: '◷', mutetimer: '◷',
  muteuser: '⊘', muteemoji: '⊘', mutesticker: '⊘',
  del: '✗', pinchat: '📌', recall: '⤷', savechat: '⤓',
  groupbackup: '⤓', approveall: '✓', rejectall: '✗',
  requests: '☰', joinreq: '☰', reqdelay: '⏳', reqcountry: '⌖',
  autoadd: '＋', autodecline: '✗', antilink: '⛔', antibadword: '⛔',
  antiset: '⛨', gstatus: '◐', gstatusall: '◐', gsmedia: '◍',
  gsclear: '✗', poll: '◑', schedule: '◷', giveaway: '❁',
  ownerzone: '♛', alladmin: '♛', welcome: '❀', goodbye: '❁',
  setbye: '❁', jidtag: '◌', listkicked: '☰', listleft: '☰',
  enable: '✓', disable: '✗',
  // ——— group normal (src/commands/group) ———
  groupinfo: '⬡', ginfo: '⬡', gc: '⬡', groupstats: '◍',
  groupstatus: '◐', listadmins: '♛', listonline: '◉',
  afk: '◔', afklist: '☰', attendance: '✓', attendlist: '☰',
  mystats: '◍', topactive: '✦', whois: '◎', rules: '☰',
  setrules: '☰', tagadmins2: '♛', vote: '◑', quiz: '✦',
  confess: '◌', checkbots: '◍', cmdlist: '☰', pin: '📌',
  autosticker: '◍', back: '⤷', disable2: '✗', enable2: '✓',
  savechat2: '⤓', gslist: '☰', svcontact: '⤓', warnings2: '☰',
};

const TYPE_MARK = { success: null, error: '✗', warn: '⚠', info: '◇' };

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function markFor(cmd, type) {
  if (type && TYPE_MARK[type] && (type === 'error' || type === 'warn')) return TYPE_MARK[type];
  if (type === 'info') return TYPE_MARK.info;
  return MARKS[String(cmd || '').toLowerCase()] || '❖';
}

/** One-liner / two-liner: "❖ Title ◉\n⟶ detail\n\nsig" */
function say(title, sub, cmdOrMark, type) {
  let mark = MARKS[String(cmdOrMark || '').toLowerCase()];
  if (!mark) mark = /^[^\s\w]{1,3}$/u.test(String(cmdOrMark || '')) ? String(cmdOrMark) : '❖';
  if (type && TYPE_MARK[type]) mark = TYPE_MARK[type] === null ? mark : TYPE_MARK[type];
  const t = clean(title) || 'Done';
  const d = clean(sub);
  return d
    ? `${mark} ${t} ${EYE}\n${ARROW} ${d}\n\n${liveSig()}`
    : `${mark} ${t} ${EYE}\n\n${liveSig()}`;
}

/** Title + bullet list, clean (for rules / lists / warnings). */
function list(title, items, cmdOrMark, type) {
  const arr = Array.isArray(items) ? items : [items];
  const body = arr.map((x) => `· ${clean(x)}`).filter(Boolean).join('\n');
  return say(title, '', cmdOrMark, type).replace(`\n\n${liveSig()}`, body ? `\n${body}\n\n${liveSig()}` : `\n\n${liveSig()}`);
}

/**
 * Card replacement: (title, subtitle, rows, body, cmd, type).
 * rows may be [[label, value], …] or ['plain line', …] — rendered as
 * "label ⟶ value" lines with no box drawing.
 */
function cardS(title, subtitle, rows, body, cmdOrMark, type) {
  const t = clean(title) || 'Notice';
  const sub = clean(subtitle);
  const lines = [];
  if (Array.isArray(rows)) {
    for (const r of rows) {
      if (Array.isArray(r)) lines.push(`${clean(r[0])} ${ARROW} ${clean(r[1])}`);
      else if (r) lines.push(`· ${clean(r)}`);
    }
  }
  if (body) lines.push(clean(body));
  const detail = [sub, ...lines].filter(Boolean).join('\n');
  return say(t, '', cmdOrMark, type).replace(`\n\n${liveSig()}`, detail ? `\n${ARROW} ${detail.split('\n').join('\n')}\n\n${liveSig()}` : `\n\n${liveSig()}`);
}

module.exports = { EYE, ARROW, MARKS, markFor, say, list, cardS, sig: liveSig };
