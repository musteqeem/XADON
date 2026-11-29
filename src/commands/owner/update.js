'use strict';

/**
 * XADON AI updater.
 *
 *   .update      Check for updates (does not install them)
 *   .update now  Install a fresh copy from GitHub and restart
 *
 * The install is staged and verified before touching the panel. Existing
 * non-protected files are backed up so a copy or npm failure can be rolled back.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const REPO_URL = 'https://github.com/musteqeem/xadon.git';
const REPO_WEB = 'https://github.com/musteqeem/xadon';
const API_URL = 'https://api.github.com/repos/musteqeem/XADON';
const TARBALL = `${REPO_WEB}/archive/refs/heads`;
const PROTECTED = new Set(['.env', 'session', 'sessions', 'database', 'node_modules']);
const ROOT = path.resolve(__dirname, '../../..');
let updateRunning = false;

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, {
    cwd: opts.cwd || ROOT,
    timeout: opts.timeout || 120_000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  }, (err, stdout, stderr) => {
    if (err) {
      const details = String(stderr || err.message || 'Unknown command error').trim();
      return reject(new Error(`${cmd} ${args.join(' ')} failed: ${details.slice(0, 1500)}`));
    }
    resolve(String(stdout || '').trim());
  });
});

const removePath = (target) => fs.rmSync(target, { recursive: true, force: true });

const copyEntries = (from, to, { skipProtected = true } = {}) => {
  let copied = 0;
  for (const name of fs.readdirSync(from)) {
    if (skipProtected && PROTECTED.has(name)) continue;
    const source = path.join(from, name);
    const destination = path.join(to, name);
    removePath(destination);
    fs.cpSync(source, destination, { recursive: true, verbatimSymlinks: true });
    copied++;
  }
  return copied;
};

const wipeRoot = () => {
  let removed = 0;
  for (const name of fs.readdirSync(ROOT)) {
    if (PROTECTED.has(name)) continue;
    removePath(path.join(ROOT, name));
    removed++;
  }
  return removed;
};

const currentBranch = async () => {
  try {
    const branch = await run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (branch && branch !== 'HEAD') return branch;
  } catch {}
  return getDefaultBranch();
};

const getDefaultBranch = async () => {
  try {
    const response = await fetch(API_URL, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'XADON-updater' },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) {
      const repository = await response.json();
      if (typeof repository.default_branch === 'string' && repository.default_branch) return repository.default_branch;
    }
  } catch {}

  // API access may be unavailable on some hosts; inspect public refs as fallback.
  try {
    const refs = await run('git', ['ls-remote', '--heads', REPO_URL], { timeout: 30_000 });
    const branches = refs.split('\n').map((line) => (line.match(/\srefs\/heads\/(.+)$/) || [])[1]).filter(Boolean);
    if (branches.includes('main')) return 'main';
    if (branches.includes('master')) return 'master';
  } catch {}
  throw new Error('Could not determine the repository default branch. The panel was not changed.');
};

const gitStatus = async () => {
  const branch = await currentBranch();
  const remoteRef = `refs/remotes/xadon-update/${branch}`;
  await run('git', ['fetch', '--quiet', REPO_URL, `+refs/heads/${branch}:${remoteRef}`], { timeout: 120_000 });
  const local = await run('git', ['rev-parse', 'HEAD']);
  const remote = await run('git', ['rev-parse', remoteRef]);
  const behind = Number(await run('git', ['rev-list', '--count', `HEAD..${remoteRef}`])) || 0;
  const ahead = Number(await run('git', ['rev-list', '--count', `${remoteRef}..HEAD`])) || 0;
  let log = '';
  if (behind) {
    try { log = await run('git', ['log', '--oneline', '-12', `HEAD..${remoteRef}`]); } catch {}
  }
  return { branch, local, remote, behind, ahead, log };
};

const cloneFresh = async (branch) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xadon-fresh-'));
  // git clone requires the destination not to exist.
  fs.rmdirSync(tmp);
  await run('git', ['clone', '--depth', '1', '--single-branch', '--branch', branch, REPO_URL, tmp], { timeout: 180_000 });
  return tmp;
};

const tarballFresh = async (branch) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xadon-fresh-'));
  const archive = `${tmp}.tar.gz`;
  try {
    const response = await fetch(`${TARBALL}/${encodeURIComponent(branch)}.tar.gz`, {
      signal: AbortSignal.timeout(180_000),
      headers: { 'User-Agent': 'XADON-updater' },
    });
    if (!response.ok) throw new Error(`GitHub download failed (HTTP ${response.status}).`);
    fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    await run('tar', ['-xzf', archive, '-C', tmp, '--strip-components=1'], { timeout: 120_000 });
    return tmp;
  } catch (error) {
    removePath(tmp);
    throw error;
  } finally {
    removePath(archive);
  }
};

const verifyFresh = (directory) => {
  for (const name of ['package.json', 'index.js', 'src']) {
    if (!fs.existsSync(path.join(directory, name))) {
      throw new Error(`Fresh download is missing ${name}; the existing panel was not changed.`);
    }
  }
  const packageJson = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  if (!packageJson || typeof packageJson !== 'object' || !packageJson.dependencies) {
    throw new Error('Fresh package.json is invalid or has no dependencies; the existing panel was not changed.');
  }
  return fs.readdirSync(directory).length;
};

const installDependencies = async () => {
  const output = await run('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { timeout: 300_000 });
  return output.split('\n').slice(-4).join('\n');
};

const cleanup = (directory) => {
  if (!directory) return;
  try { removePath(directory); } catch (error) { console.error('[UPDATE] Temporary directory cleanup failed:', error.message); }
};

module.exports = {
  name: 'update',
  alias: ['upgrade', 'syncbot', 'updateme'],
  desc: 'Check for or install a fresh panel update while preserving data and rolling back failed installs',
  usage: '.update  ·  .update now',
  owner: true,
  category: 'owner',
  async run({ sock, m, args, reply, ui, prefix }) {
    const sub = String(args[0] || '').toLowerCase();
    const fonts = ui.fonts;
    const installRequested = ['now', 'confirm', 'yes', 'install', 'go'].includes(sub);
    let tmp = null;
    let backup = null;
    let installStarted = false;
    let rollbackFailed = false;

    if (updateRunning) return reply(ui.notice('info', 'Update in progress', 'Please wait for the current update to finish.'));
    updateRunning = true;

    try {
      const inGit = await run('git', ['rev-parse', '--is-inside-work-tree'], { timeout: 15_000 }).then(() => true, () => false);

      if (!installRequested) {
        await sock.sendMessage(m.chat, { react: { text: '🔍', key: m.key } }).catch(() => {});
        if (!inGit) {
          return reply(ui.card({
            icon: '◈',
            title: 'Update check',
            subtitle: REPO_WEB,
            rows: [['Mode', fonts.bold('zip deploy (no git)')], ['Protected', fonts.mono('.env · session/ · sessions/ · database/ · node_modules/')]],
            body: `This copy has no git history, so commit status cannot be checked here. Run ${fonts.bold(`${prefix}update now`)} to install the latest repository version.`,
          }));
        }

        const status = await gitStatus();
        if (status.behind === 0) {
          const detail = status.ahead ? `Local branch is ${status.ahead} commit(s) ahead of GitHub.` : 'No updates are available.';
          return reply(ui.notice('success', 'Already up to date', `Branch ${status.branch} · ${status.local.slice(0, 7)}\n${detail}\nRun ${fonts.bold(`${prefix}update now`)} to force a fresh install.`));
        }
        return reply(ui.card({
          icon: '⬆',
          title: `${status.behind} update${status.behind === 1 ? '' : 's'} available`,
          subtitle: `${status.branch} · ${status.local.slice(0, 7)} → ${status.remote.slice(0, 7)}`,
          rows: [['Branch', fonts.bold(status.branch)], ['Behind', fonts.bold(`${status.behind} commit(s)${status.ahead ? ` · ${status.ahead} local commit(s) ahead` : ''}`)], ['Install', fonts.bold(`${prefix}update now = fresh install + restart`)]],
          body: (status.log ? `${fonts.mono(status.log.slice(0, 900))}\n\n` : '') + `Run ${fonts.bold(`${prefix}update now`)} to install. Protected data is preserved.`,
        }));
      }

      await sock.sendMessage(m.chat, { react: { text: '⬆️', key: m.key } }).catch(() => {});
      await reply(ui.notice('info', 'Updating panel…', 'Downloading and verifying the fresh files first. The panel is not changed until that succeeds.'));

      const branch = await getDefaultBranch();
      let via = 'git clone';
      try {
        await run('git', ['--version'], { timeout: 15_000 });
        tmp = await cloneFresh(branch);
      } catch (gitError) {
        via = 'GitHub tarball';
        try {
          await run('tar', ['--version'], { timeout: 15_000 });
        } catch {
          throw new Error(`Git and tar are unavailable on this host. Upload the files manually from ${REPO_WEB}.`);
        }
        tmp = await tarballFresh(branch);
      }

      const freshCount = verifyFresh(tmp);
      // Back up every entry that will be replaced. Protected entries are never
      // copied, deleted, or overwritten by this updater.
      backup = fs.mkdtempSync(path.join(os.tmpdir(), 'xadon-backup-'));
      copyEntries(ROOT, backup);
      await reply(ui.notice('info', 'Fresh copy verified', `Downloaded ${freshCount} paths from ${branch} via ${via}. Backing up the current files before installation.`));

      installStarted = true;
      const removed = wipeRoot();
      const copied = copyEntries(tmp, ROOT);
      const npmTail = await installDependencies();

      // Protected directories were excluded from both wipe and copy operations.
      const protectedMissing = [...PROTECTED].filter((name) =>
        ['.env', 'session', 'sessions', 'database'].includes(name) && !fs.existsSync(path.join(ROOT, name))
      );
      if (protectedMissing.length) throw new Error(`Protected path(s) unexpectedly missing: ${protectedMissing.join(', ')}`);

      const head = await run('git', ['rev-parse', '--short', 'HEAD']).catch(() => branch);
      await reply(ui.card({
        icon: '✨',
        title: 'Panel updated successfully',
        subtitle: `${branch} · ${head} · via ${via}`,
        rows: [['Replaced', fonts.bold(`${removed} old path(s)`)], ['Installed', fonts.bold(`${copied} fresh path(s)`)], ['Protected data', fonts.bold('preserved')]],
        body: `${npmTail ? `${fonts.mono(npmTail.slice(0, 600))}\n` : ''}Restarting the panel now…`,
      }));
      cleanup(tmp);
      tmp = null;
      cleanup(backup);
      backup = null;
      setTimeout(() => process.exit(0), 2000);
    } catch (error) {
      console.error('[UPDATE]', error);
      if (installStarted && backup) {
        try {
          wipeRoot();
          copyEntries(backup, ROOT, { skipProtected: false });
        } catch (rollbackError) {
          rollbackFailed = true;
          console.error('[UPDATE] Rollback failed; backup retained at', backup, rollbackError);
        }
      }
      const message = String(error.message || error).slice(0, 900);
      const suffix = rollbackFailed
        ? `\n\nAutomatic rollback failed. The previous non-protected files are retained in: ${backup}`
        : installStarted
          ? '\n\nThe install failed; the previous application files were restored.'
          : '\n\nThe existing panel files were not changed.';
      return reply(ui.notice('error', 'Update failed', `${fonts.mono(message)}${suffix}`));
    } finally {
      cleanup(tmp);
      if (backup && !rollbackFailed) cleanup(backup);
      updateRunning = false;
    }
  },
};
