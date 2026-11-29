/** XADON · lcard — rich location card with buttons (from the sendLocationButtonCard function). */
module.exports = {
  name: 'lcard',
  alias: ['locationcard', 'loccard'],
  desc: 'Send a location card with buttons',
  usage: '.lcard 6.5244,3.3792 My Spot | reply to a location with .lcard',
  category: 'tools',
  async run({ sock, m, args, reply }) {
    const raw = args.join(' ').trim();
    let lat = 6.5244, lng = 3.3792, name = 'XADON • Spot';
    const mt = raw.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(.*)/);
    if (mt) { lat = Number(mt[1]); lng = Number(mt[2]); if (mt[3]) name = mt[3].slice(0, 60); }
    // quoted location wins when no coords typed
    try {
      const q = m.quoted;
      const loc = q?.message?.locationMessage || q?.locationMessage;
      if (!mt && loc?.degreesLatitude) {
        lat = loc.degreesLatitude; lng = loc.degreesLongitude;
        name = loc.name || loc.address || name;
      }
    } catch {}

    // 1 · native rich location-button card when the Baileys fork supports it
    try {
      if (typeof sock.sendLocationButtonCard === 'function') {
        let thumb = null;
        try {
          const r = await fetch('https://cdn.crysnova.qzz.io/files/1794083353032-2154fb90-2cab-45ca-bcbd-18c73fb6d478.jpeg');
          if (r.ok) thumb = Buffer.from(await r.arrayBuffer());
        } catch {}
        await sock.sendLocationButtonCard(m.chat, {
          title: 'XADON • Location',
          subtitle: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          text: `${name}\nTap a button below.`,
          thumbnail: thumb,
          degreesLatitude: lat,
          degreesLongitude: lng,
          buttons: [{ id: '.menu', text: 'Menu' }, { id: '.owner', text: 'Owner' }],
        });
        return;
      }
    } catch (e) { console.error('[lcard] button card failed, falling back:', e.message); }

    // 2 · fallback: plain location + menu text (works on every fork)
    try {
      await sock.sendMessage(m.chat, { location: { degreesLatitude: lat, degreesLongitude: lng, name } }, { quoted: m.raw });
    } catch (e) { return reply(`❌ Location failed: ${String(e.message || e).slice(0, 150)}`); }
    await reply(`◈ Location card ◉\n⟶ ${name} · ${lat.toFixed(4)}, ${lng.toFixed(4)}\n\nType .menu for options.`);
  },
};
