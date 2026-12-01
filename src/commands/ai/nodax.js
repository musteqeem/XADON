'use strict';

// NODAX bridge: preserve the existing NODAX engine while adding an explicit
// activation switch and owner-only, read-only GitHub code research.
const engine = require('../../../nodax');
const path = require('path');
try { require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') }); } catch {}

const originalRun = engine.command.run.bind(engine.command);
const MAX = 3500;

async function githubRequest(url) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) throw new Error('Set a read-only GitHub token in GITHUB_TOKEN in your .env first.');
  const response = await fetch(url, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'XADON-NODAX',
    },
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `GitHub returned HTTP ${response.status}`);
  return data;
}

function parseRepoPath(value) {
  const match = String(value || '').match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\s+([^\s]+))?(?:\s+([\s\S]+))?$/);
  if (!match) throw new Error('Use owner/repo [file/path.js] [search terms].');
  return { owner: match[1], repo: match[2], file: match[3] || '', query: match[4] || '' };
}

async function assertOwnRepo(owner, repo) {
  const me = await githubRequest('https://api.github.com/user');
  if (String(me.login).toLowerCase() !== owner.toLowerCase()) {
    throw new Error(`For safety, NODAX can inspect only repositories owned by your authenticated GitHub account (${me.login}).`);
  }
  return githubRequest(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
}

async function githubTool(action, input) {
  const { owner, repo, file, query } = parseRepoPath(input);
  await assertOwnRepo(owner, repo);
  if (action === 'read') {
    if (!file) throw new Error('Provide owner/repo and a file path, e.g. .nodax github read myname/myfork src/index.js');
    const data = await githubRequest(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${file.split('/').map(encodeURIComponent).join('/')}`);
    if (Array.isArray(data) || data.type !== 'file' || !data.content) throw new Error('That path is not a readable file.');
    const content = Buffer.from(data.content, 'base64').toString('utf8');
    return `GitHub file: ${owner}/${repo}/${file}\n${content.slice(0, 9000)}`;
  }
  if (action === 'search' || action === 'debug') {
    const terms = query || file;
    if (!terms) throw new Error('Provide search terms after owner/repo.');
    const result = await githubRequest(`https://api.github.com/search/code?q=${encodeURIComponent(`${terms} repo:${owner}/${repo}`)}&per_page=5`);
    const snippets = (result.items || []).map((item) => `${item.path}\n${item.html_url}`).join('\n\n');
    if (!snippets) return 'No matching code files found.';
    if (action === 'search') return `GitHub code search (${result.total_count || 0} result(s)):\n${snippets}`;
    const { ask } = require('../../../src/lib/ai');
    const reviewed = await ask(`nodax-github-debug:${owner}/${repo}`, `Review this GitHub code search result as a debugging lead. We have paths and links only, so do not claim to have seen source contents. Suggest the next read-only inspection step.\n\n${snippets}`);
    return `${reviewed.answer}\n\n${snippets}`;
  }
  throw new Error('Unknown GitHub action. Use read, search, or debug.');
}

engine.command.run = async function run(ctx) {
  const text = String(ctx.text || '').trim();
  const [sub = '', ...parts] = text.split(/\s+/);
  const action = sub.toLowerCase();
  const rest = parts.join(' ').trim();
  const respond = (message) => ctx.reply(String(message).slice(0, MAX));

  // Activation is persisted per chat. The NODAX engine's existing auto-chat
  // gate uses this setting; in DMs this enables chat replies, and in groups
  // it enables replies to bot mentions/quotes. Calling NODAX by name remains
  // a direct trigger in the current no-prefix hook.
  if (action === 'on' || action === 'off') {
    if (!ctx.isOwner && !ctx.isSudo) return respond('Only the bot owner or a sudo can switch NODAX on or off.');
    if (!ctx.db) return respond('NODAX needs the XADON database to save its activation setting.');
    ctx.db.set('nodax:auto', { on: action === 'on' });
    return respond(action === 'on'
      ? 'NODAX is ON for this chat. I will answer in DMs and when mentioned or quoted in groups.'
      : 'NODAX auto-chat is OFF.');
  }

  if (action === 'github') {
    if (!ctx.isOwner && !ctx.isSudo) return respond('GitHub code inspection is owner/sudo only.');
    const [mode = '', ...args] = rest.split(/\s+/);
    try {
      return respond(await githubTool(mode.toLowerCase(), args.join(' ')));
    } catch (error) {
      return respond(`GitHub tool: ${String(error.message || error).slice(0, 250)}`);
    }
  }

  if (action === 'help' || !text) {
    return respond([
      'NODAX',
      '.nodax on / off — enable or disable auto-chat for this chat',
      '.nodax <message> — chat, weather, translate, image, wiki, and existing NODAX tools',
      '.nodax github read <your-account>/<repo> <path> — read a file from your own GitHub repository',
      '.nodax github search <your-account>/<repo> <terms> — search your repository code',
      '.nodax github debug <your-account>/<repo> <terms> — get a read-only debugging lead',
      'GitHub tools require a read-only GITHUB_TOKEN or GH_TOKEN in .env. Arbitrary eval/shell execution is not exposed.',
    ].join('\n'));
  }

  return originalRun(ctx);
};

module.exports = engine.command;
