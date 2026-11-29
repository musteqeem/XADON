/** XADON AI · security — ethical, defensive recon only. Educational use. */
const net = require('net');
const dns = require('dns').promises;
const PORTS = [21, 22, 23, 25, 53, 80, 110, 143, 443, 3306, 8080];
function probe(host, port, ms = 2500) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    s.setTimeout(ms);
    s.on('connect', () => { s.destroy(); resolve(true); });
    s.on('timeout', () => { s.destroy(); resolve(false); });
    s.on('error', () => resolve(false));
    s.connect(port, host);
  });
}
module.exports = {
  name: 'portcheck', alias: ['portscan', 'ports'], desc: 'Check common ports on YOUR OWN server (educational, max 11 ports)',
  usage: '.portcheck <your host>', category: 'security',
  async run({ args, reply, ui }) {
    const host = String(args[0] || '').trim().replace(/^https?:\/\//i, '').split('/')[0];
    if (!host) return reply(ui.notice('info', 'Port check', `${ui.fonts.mono('.portcheck myserver.com')}\nOnly scan hosts you own or are allowed to test.`));
    let ip = host;
    try { const r = await dns.lookup(host); ip = r.address; } catch { return reply(ui.notice('error', 'DNS failed', 'Could not resolve that host.')); }
    await reply(ui.notice('info', 'Scanning…', `Probing ${PORTS.length} common ports on ${host} — only scan hosts you own.`));
    const open = [];
    for (const p of PORTS) { try { if (await probe(ip, p)) open.push(p); } catch {} }
    await reply(ui.card({ icon: '\uD83D\uDEE1\uFE0F', title: 'Port check', subtitle: `${host} (${ip})`, rows: [['open', open.length ? open.join(', ') : 'none of the common set'], ['note', 'Scan only hosts you own']], body: ui.footer() }));
  },
};
