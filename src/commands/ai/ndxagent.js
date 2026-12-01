'use strict';

// NODAX Agent bridges the chatbot to XADON's existing command registry.
// Commands that carry owner/admin/group/bot-admin restrictions are deliberately
// not run here; use their normal prefixed command so XADON's full policy checks apply.
const loader = require('../../loader');
const { ask } = require('../../lib/ai');

const MAX_TEXT = 3000;
const MAX_COMMANDS = 70;
const RESTRICTED = ['owner', 'admin', 'botAdmin', 'group', 'ownerOnly', 'adminOnly', 'sudoOnly', 'groupOnly', 'requireBotAdmin'];

function allCommands() {
  const registry = loader.commands;
  if (registry && typeof registry.values === 'function') return [...registry.values()];
  return [];
}
function isRestricted(cmd) {
  return RESTRICTED.some((key) => cmd?.[key] === true);
}
function clean(s, n = MAX_TEXT) {
  return String(s || '').slice(0, n);
}
function quoteText(m) {
  return clean(m?.quoted?.body || '', 1800);
}

module.exports = {
  name: 'ndxagent',
  alias: ['nodaxagent', 'ndxplus'],
  desc: 'NODAX agent: use XADON tools, browse command registry, and ask AI',
  usage: '.ndxagent help | list [category] | find <tool> | run <tool> [args] | ask <question> | summarize [reply] | explain [reply] | rewrite [reply] | study <topic>',
  category: 'ai',
  async run(ctx) {
    const { sock, m, reply, prefix = '.', loader: ctxLoader } = ctx;
    const registry = ctxLoader || loader;
    const raw = clean(ctx.text || '', 2000).trim();
    const [subRaw = '', ...tail] = raw.split(/\s+/);
    const sub = subRaw.toLowerCase();
    const rest = tail.join(' ').trim();

    const send = (s) => reply(clean(s));
    const list = (filter = '') => {
      const cmds = allCommands().filter((c) => !isRestricted(c) && c.name !== 'ndxagent' && c.name !== 'ndxplus')
        .filter((c) => !filter || c.category === filter || c.name.includes(filter) || String(c.desc || '').toLowerCase().includes(filter));
      if (!cmds.length) return 'No matching public tools found.';
      return cmds.slice(0, MAX_COMMANDS).map((c) => `• ${prefix}${c.name}${c.desc ? ` — ${String(c.desc).slice(0, 90)}` : ''}`).join('\n')
        + (cmds.length > MAX_COMMANDS ? `\n…plus ${cmds.length - MAX_COMMANDS} more. Use ${prefix}menu for the full command catalog.` : '');
    };
    const help = [
      'NODAX Agent · XADON tool bridge',
      `${prefix}ndxagent list [category] — list installed public tools`,
      `${prefix}ndxagent find <word> — search tool names/descriptions`,
      `${prefix}ndxagent run <command> [args] — run a public XADON tool with normal command context`,
      `${prefix}ndxagent ask <question> — use XADON's configured AI providers`,
      `${prefix}ndxagent summarize|explain|rewrite [reply] — use quoted text or provide text`,
      `${prefix}ndxagent study <topic> — generate a concise lesson and quiz`,
      'Admin/owner/group-management commands remain available only through their normal commands and XADON permission checks.',
    ].join('\n');

    try {
      switch (sub) {
        case '':
        case 'help': return send(help);
        case 'list': return send(list(rest.toLowerCase()));
        case 'find':
          if (!rest) return send(`Usage: ${prefix}ndxagent find <tool or topic>`);
          return send(list(rest.toLowerCase()));
        case 'run': {
          const match = rest.match(/^(\S+)(?:\s+([\s\S]*))?$/);
          if (!match) return send(`Usage: ${prefix}ndxagent run <command> [args]`);
          const [, name, commandText = ''] = match;
          const cmd = registry.find(name);
          if (!cmd) return send(`I couldn't find .${name}. Try ${prefix}ndxagent find ${name}`);
          if (isRestricted(cmd) || ['admin', 'owner', 'boss'].includes(String(cmd.category || '').toLowerCase())) {
            return send(`.${cmd.name} has elevated access requirements. Run it directly so XADON can apply its full permission checks.`);
          }
          if (cmd.name === 'ndxagent' || cmd.name === 'ndxplus') return send('Agent commands cannot recursively invoke themselves.');
          const args = commandText.trim() ? commandText.trim().split(/\s+/) : [];
          const forwarded = {
            ...ctx,
            args,
            text: commandText,
            rawText: commandText,
            command: cmd.name,
            used: cmd.name,
          };
          if (typeof cmd.run === 'function') await cmd.run(forwarded);
          else if (typeof cmd.execute === 'function') await cmd.execute(sock, m, forwarded);
          else return send(`.${cmd.name} is not runnable.`);
          return;
        }
        case 'ask':
        case 'summarize':
        case 'summary':
        case 'explain':
        case 'rewrite':
        case 'study': {
          const quoted = quoteText(m);
          const question = rest || quoted;
          if (!question) return send(`Usage: ${prefix}ndxagent ${sub} <text> (or reply to a message)`);
          const task = {
            ask: `Answer this question clearly and accurately. If useful, structure the answer with short headings.\n\n${question}`,
            summarize: `Summarize the following text in concise bullet points. Preserve important facts and do not invent details.\n\n${question}`,
            summary: `Summarize the following text in concise bullet points. Preserve important facts and do not invent details.\n\n${question}`,
            explain: `Explain the following in simple terms, with a short example if helpful.\n\n${question}`,
            rewrite: `Rewrite the following text to be clear and natural while preserving its meaning. Return only the rewritten text.\n\n${question}`,
            study: `Teach this topic as a short lesson for a learner. Explain key ideas, then give three quiz questions and their answers under a separate answer key.\n\n${question}`,
          }[sub];
          try { await sock.sendPresenceUpdate('composing', m.chat).catch(() => {}); } catch {}
          const { answer, provider } = await ask(m.isGroup ? `${m.chat}:${m.number}` : m.chat, clean(task, 5000));
          return send(`${answer}\n\n⌬ ${provider || 'XADON AI'}`);
        }
        default:
          return send(`Unknown action. Try ${prefix}ndxagent help`);
      }
    } catch (error) {
      return send(`NODAX Agent couldn't complete that: ${String(error.message || error).slice(0, 250)}`);
    } finally {
      try { await sock.sendPresenceUpdate('paused', m.chat).catch(() => {}); } catch {}
    }
  },
};
