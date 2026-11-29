/**
 * XADON AI · update — full panel updater from GitHub.
 *
 *   .update          check for updates (safe, changes nothing)
 *   .update now      WIPE + FRESH CLONE + RESTART the panel
 *
 * Install flow (.update now):
 *   1. snapshot protected files (.env · session/ · sessions/ · database/)
 *   2. fetch a FRESH copy of the repo into a temp dir
 *      (git clone --depth 1, or GitHub tarball when git is missing)
 *   3. verify the fresh copy (package.json + index.js + src/ must exist)
 *   4. delete EVERYTHING in the panel root EXCEPT
 *      .env · session/ · sessions/ · database/ · node_modules/
 *   5. copy the fresh files into the panel root (incl. .git on git hosts)
 *   6. verify protected files survived, npm install, restart the panel
 *
 * Source: https://github.com/musteqeem/xadon
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const REPO_URL = 'https://github.com/musteqeem/xadon.git';
const REPO_WEB = 'https://github.com/musteqeem/xadon';
const TARBALL = 'https://github.com/musteqeem/xadon/archive/refs/heads';
// NEVER deleted, NEVER overwritten from the repo copy:
const PROTECTED = ['.env', 'session', 'sessions', 'database', 'node_modules'];
const ROOT = path.resolve(__dirname, '../../..');

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd: opts.cwd || ROOT, timeout: opts.timeout || 120_000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err) return reject(new Error(`${cmd} ${args.join(' ')}\n${(stderr || err.message).slice(0, 1500)}`));
    resolve(String(stdout || '').trim());
  });
});

const countFiles = (dir) => {
  try {
    let n = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
    return n;
  } catch { return 0; }
};

const snapshotProtected = () => {
  const snap = {};
  try { snap.env = fs.existsSync(path.join(ROOT, '.env')) ? fs.readFileSync(path.join(ROOT, '.env'), 'utf8') : null; } catch { snap.env = null; }
  try { snap.session = fs.existsSync(path.join(ROOT, 'session')) ? countFiles(path.join(ROOT, 'session')) : 0; } catch { snap.session = 0; }
  try { snap.sessions = fs.existsSync(path.join(ROOT, 'sessions')) ? countFiles(path.join(ROOT, 'sessions')) : 0; } catch { snap.sessions = 0; }
  try { snap.db = fs.existsSync(path.join(ROOT, 'database', 'data.json')); } catch { snap.db = false; }
  return snap;
};

const verifyProtected = (snap) => {
  const notes = [];
  try {
    if (snap.env !== null && !fs.existsSync(path.join(ROOT, '.env'))) {
      fs.writeFileSync(path.join(ROOT, '.env'), snap.env);
      notes.push('.env was missing — restored from pre-update backup');
    }
  } catch (e) { notes.push(`.env restore failed: ${e.message}`); }
  for (const dir of ['session', 'sessions']) {
    try {
      const before = dir === 'session' ? snap.session : snap.sessions;
      if (before > 0 && (!fs.existsSync(path.join(ROOT, dir)) || countFiles(path.join(ROOT, dir)) === 0)) {
        notes.push(`WARNING: ${dir}/ looks empty after update — restore your session backup before scanning a new code`);
      }
    } catch {}
  }
  const kept = `Kept safe: .env ✓ · session/ (${snap.session} files) ✓ · sessions/ (${snap.sessions} files) ✓ · database ${snap.db ? '✓' : '(none yet) ✓'}`;
  return notes.length ? `${kept}\n${notes.join('\n')}` : kept;
};

// ---- git helpers (check mode on git hosts) ----
const currentBranch = async () => {
  try {
    const b = await run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (b && b !== 'HEAD') return b;
  } catch {}
  for (const fallback of ['main', 'master']) {
    try { await run('git', ['show-ref', '--verify', `refs/heads/${fallback}`]); return fallback; } catch {}
  }
  return 'main';
};

const ensureOrigin = async () => {
  try {
    const url = await run('git', ['remote', 'get-url', 'origin']);
    return url;
  } catch {
    await run('git', ['remote', 'add', 'origin', REPO_URL]);
    return REPO_URL + ' (just added)';
  }
};

const gitStatus = async () => {
  const branch = await currentBranch();
  const origin = await ensureOrigin();
  await run('git', ['fetch', 'origin', branch]);
  const local = await run('git', ['rev-parse', 'HEAD']);
  let remote = '';
  try { remote = await run('git', ['rev-parse', 'FETCH_HEAD']); } catch { remote = local; }
  let behind = 0;
  try { behind = Number(await run('git', ['rev-list', '--count', 'HEAD..FETCH_HEAD'])) || 0; } catch {}
  let log = '';
  try { log = await run('git', ['log', '--oneline', '-12', 'HEAD..FETCH_HEAD']); } catch {}
  return { branch, origin, local, remote, behind, log };
};

const pickBranch = async () => {
  try {
    const out = await run('git', ['ls-remote', '--heads', REPO_URL], { timeout: 30_000 });
    if (/refs\/heads\/main/.test(out)) return 'main';
    if (/refs\/heads\/master/.test(out)) return 'master';
  } catch {}
  try {
    const res = await fetch(`${TARBALL}/main.tar.gz`, { method: 'HEAD' });
    if (res && res.ok) return 'main';
  } catch {}
  return 'master';
};

// ---- fresh copy into temp (verified BEFORE anything is deleted) ----
const cloneFresh = async (branch) => {
  const tmp = path.join(os.tmpdir(), `xadon-fresh-${Date.now()}`);
  await run('git', ['clone', '--depth', '1', '--branch', branch, REPO_URL, tmp], { timeout: 180_000 });
  return tmp;
};

const tarballFresh = async (branch) => {
  const tmp = path.join(os.tmpdir(), `xadon-fresh-${Date.now()}`);
  const tgz = `${tmp}.tar.gz`;
  fs.mkdirSync(tmp, { recursive: true });
  const dl = await fetch(`${TARBALL}/${branch}.tar.gz`);
  if (!dl.ok) throw new Error(`GitHub download failed (HTTP ${dl.status})`);
  fs.writeFileSync(tgz, Buffer.from(await dl.arrayBuffer()));
  await run('tar', ['-xzf', tgz, '-C', tmp, '--strip-components=1'], { timeout: 120_000 });
  try { fs.unlinkSync(tgz); } catch {}
  return tmp;
};

const verifyFresh = (tmp) => {
  const missing = ['package.json', 'index.js', 'src'].filter((e) => !fs.existsSync(path.join(tmp, e)));
  if (missing.length) throw new Error(`Fresh copy failed verification (missing: ${missing.join(', ')}) — aborting, panel untouched.`);
  return fs.readdirSync(tmp).length;
};

// ---- wipe panel root except protected, then move fresh files in ----
const wipeRoot = () => {
  const entries = fs.readdirSync(ROOT);
  let removed = 0;
  for (const e of entries) {
    if (PROTECTED.includes(e)) continue;
    fs.rmSync(path.join(ROOT, e), { recursive: true, force: true });
    removed++;
  }
  return removed;
};

const copyFresh = (tmp) => {
  const entries = fs.readdirSync(tmp);
  for (const e of entries) {
    if (PROTECTED.includes(e)) continue; // never overwrite protected from the repo
    const dest = path.join(ROOT, e);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(path.join(tmp, e), dest, { recursive: true });
  }
  return entries.length;
};

const npmInstall = async () => {
  try {
    const out = await run('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { timeout: 300_000 });
    return out.split('\n').slice(-4).join('\n');
  } catch (e) { return `npm install warning: ${e.message.slice(0, 300)}`; }
};

module.exports = {
  name: 'update',
  alias: ['upgrade', 'syncbot', 'updateme'],
  desc: 'Panel updater — wipes root (keeps .env/session/database), clones fresh repo code, restarts',
  usage: '.update  ·  .update now',
  owner: true, category: 'owner',
  async run({ sock, m, args, reply, ui, prefix }) {
    const sub = String(args[0] || '').toLowerCase();
    const fonts = ui.fonts;

    let inGit = true;
    try { await run('git', ['rev-parse', '--is-inside-work-tree'], { timeout: 15_000 }); } catch { inGit = false; }

    try {
      // ── CHECK MODE (changes nothing) ──
      if (!['now', 'confirm', 'yes', 'install', 'go'].includes(sub)) {
        await sock.sendMessage(m.chat, { react: { text: '🔍', key: m.key } }).catch(() => {});
        if (!inGit) {
          return reply(ui.card({
            icon: '◈', title: 'Update check', subtitle: REPO_WEB,
            rows: [['Mode', fonts.bold('zip deploy (no git)')], ['Protected', fonts.mono('.env · session/ · sessions/ · database/ · node_modules/')]],
            body: `This copy has no git history.\n\nRun ${fonts.bold(`${prefix}update now`)} to WIPE the panel root (except .env/session/database/node_modules), clone ALL fresh files from the repo, and restart.`,
          }));
        }
        const st = await gitStatus();
        if (st.behind <= 0) {
          return reply(ui.notice('success', 'Already up to date', `Branch ${st.branch} · ${st.local.slice(0, 7)}\nRun ${fonts.bold(`${prefix}update now`)} anytime to force a clean wipe + fresh clone.`));
        }
        return reply(ui.card({
          icon: '⬆', title: `${st.behind} update${st.behind > 1 ? 's' : ''} available`, subtitle: `${st.branch} · ${st.local.slice(0, 7)} → ${st.remote.slice(0, 7)}`,
          rows: [['Branch', fonts.bold(st.branch)], ['Behind', fonts.bold(String(st.behind) + ' commit(s)')], ['Install', fonts.bold(`${prefix}update now = wipe + fresh clone + restart`)]],
          body: (st.log ? fonts.mono(st.log.slice(0, 900)) + '\n\n' : '') + `Run ${fonts.bold(`${prefix}update now`)} to install.\nKept safe: .env · session/ · sessions/ · database/ · node_modules/`,
        }));
      }

      // ── INSTALL MODE: wipe + fresh clone + restart ──
      await sock.sendMessage(m.chat, { react: { text: '⬆️', key: m.key } }).catch(() => {});
      const snap = snapshotProtected();
      await reply(ui.notice('info', 'Updating panel…', 'Fetching a FRESH copy from GitHub first (nothing is deleted until it verifies).'));

      const branch = await pickBranch();
      let tmp = null;
      let via = 'git clone';
      try {
        await run('git', ['--version'], { timeout: 15_000 });
        tmp = await cloneFresh(branch);
      } catch (e) {
        via = 'tarball';
        try { await run('tar', ['--version'], { timeout: 15_000 }); }
        catch { throw new Error('No git and no tar on this host — upload the new files manually from ' + REPO_WEB); }
        tmp = await tarballFresh(branch);
      }

      let freshCount = 0;
      try {
        freshCount = verifyFresh(tmp);
      } catch (e) {
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
        throw e;
      }

      await reply(ui.notice('info', 'Fresh copy verified', `Got ${freshCount} paths via ${via} (${branch}). Wiping panel root now — keeping .env · session/ · sessions/ · database/ · node_modules/`));
      const removed = wipeRoot();
      const copied = copyFresh(tmp);
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}

      const npmTail = await npmInstall();
      const kept = verifyProtected(snap);

      let head = branch;
      try { head = await run('git', ['rev-parse', '--short', 'HEAD']).catch(() => branch); } catch {}
      await reply(ui.card({
        icon: '✨', title: 'Panel updated — fresh clone installed', subtitle: `${branch} · ${head} · via ${via}`,
        rows: [['Wiped', fonts.bold(`${removed} old path(s) removed`)], ['Installed', fonts.bold(`${copied} fresh path(s)`)], ['Safety', fonts.bold('protected files kept')]],
        body: `${kept}\n${npmTail ? fonts.mono(npmTail.slice(0, 600)) + '\n' : ''}Restarting the panel now…`,
      }));
      setTimeout(() => process.exit(0), 2000);
    } catch (err) {
      console.error('[UPDATE]', err);
      return reply(ui.notice('error', 'Update failed', `${fonts.mono(String(err.message || err).slice(0, 900))}\n\nNothing was restarted. Your .env · session/ · sessions/ · database/ are untouched.`));
    }
  },
};
