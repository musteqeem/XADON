'use strict';
/**
 * XADON · stickervid — VIDEO/IMAGE TO STICKER WITH EMBEDDED AUDIO
 * Ported from RAHMAN TECH stickervid (integrated as a native XADON command).
 * Usage: reply to / send a video, photo or sticker with .stickervid [Pack|Author]
 *   video → instant audio-sticker · photo/sticker → then reply with audio/VN + .stickervid
 *   .stickervid cancel → drop the session
 */
const { randomBytes } = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const webp = require('node-webpmux');
const baileys = require('@musteqeem/baileys');
const { proto, prepareWAMessageMedia, downloadMediaMessage, normalizeMessageContent } = baileys;

const run = promisify(execFile);

let ffmpegBin = null;
async function getFfmpeg() {
  if (ffmpegBin) return ffmpegBin;
  try { await run('ffmpeg', ['-version']); ffmpegBin = 'ffmpeg'; return ffmpegBin; } catch {}
  try { const p = require('ffmpeg-static'); if (p) { ffmpegBin = p; return ffmpegBin; } } catch {}
  throw new Error('ffmpeg not found (install ffmpeg or run npm i ffmpeg-static).');
}

const MAX_SEC = 25;
const SESSION_SEC = 60;
const sessions = (globalThis.__xadonStickervidSessions ||= new Map());

function clearSession(key) {
  const s = sessions.get(key);
  if (s && s.timer) clearTimeout(s.timer);
  sessions.delete(key);
}

const KINDS = { stickerMessage: 'sticker', imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio' };

function pick(content, download) {
  if (!content) return null;
  for (const [type, kind] of Object.entries(KINDS)) {
    const body = content[type];
    if (body) return { kind, seconds: Number(body.seconds || 0), animated: Boolean(body.isAnimated), download };
  }
  return null;
}

const waDl = (sock, rawMsg) => downloadMediaMessage(rawMsg, 'buffer', {}, { logger: sock.logger || console, reuploadRequest: sock.updateMediaMessage });

function getMedia(sock, m) {
  try {
    const raw = m?.raw;
    const content = raw?.message ? normalizeMessageContent(raw.message) : null;
    const own = pick(content, () => waDl(sock, raw));
    if (own && (own.kind !== 'sticker' || true)) {
      // own message media (sent alongside the command)
      if (content && (content.imageMessage || content.videoMessage || content.stickerMessage || content.audioMessage)) return own;
    }
  } catch {}
  // quoted media (replied message) — XADON serialize paths first
  try {
    const q = m?.quoted;
    if (q) {
      if (typeof q.download === 'function') {
        const kind = q.type === 'videoMessage' ? 'video' : q.type === 'imageMessage' ? 'image' : q.type === 'audioMessage' || q.type === 'ptvMessage' ? 'audio' : q.type === 'stickerMessage' ? 'sticker' : null;
        if (kind) return { kind, seconds: Number(q.seconds || 0), animated: false, download: () => q.download() };
      }
      if (q.raw?.message) {
        const qc = normalizeMessageContent(q.raw.message);
        const hit = pick(qc, () => waDl(sock, q.raw));
        if (hit) return hit;
      }
      if (q.message) {
        const qc = normalizeMessageContent(q.message);
        const hit = pick(qc, () => waDl(sock, { key: { remoteJid: m.chat, id: q.id, participant: q.sender }, message: q.message }));
        if (hit) return hit;
      }
    }
  } catch {}
  return null;
}

async function ff(input, inExt, outExt, args) {
  const id = randomBytes(6).toString('hex');
  const inFile = path.join(os.tmpdir(), `xadonv_${id}.${inExt}`);
  const outFile = path.join(os.tmpdir(), `xadonv_${id}_out.${outExt}`);
  try {
    await fs.writeFile(inFile, input);
    const { stderr } = await run(await getFfmpeg(), ['-y', '-i', inFile, ...args, outFile], { maxBuffer: 1024 * 1024 * 32 });
    return { data: await fs.readFile(outFile), stderr };
  } finally {
    await fs.unlink(inFile).catch(() => {});
    await fs.unlink(outFile).catch(() => {});
  }
}

const SCALE = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000,setsar=1';

async function videoToWebp(buffer) {
  let out;
  for (const [fps, q] of [[10, 50], [8, 36], [6, 24], [5, 16]]) {
    out = (await ff(buffer, 'mp4', 'webp', ['-t', String(MAX_SEC), '-vf', `fps=${fps},${SCALE}`, '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q), '-loop', '0', '-preset', 'picture', '-an'])).data;
    if (out.length <= 880 * 1024) break;
  }
  if (out.length > 1024 * 1024) throw new Error('Video is too long or too detailed for a sticker. Use a shorter clip.');
  return out;
}

async function imageToWebp(buffer) {
  return (await ff(buffer, 'jpg', 'webp', ['-vf', SCALE, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', '-an'])).data;
}

async function toSticker(buffer, kind, pack, author) {
  let data = buffer;
  if (kind === 'video') data = await videoToWebp(buffer);
  else if (kind === 'image') data = await imageToWebp(buffer);
  const json = { 'sticker-pack-id': 'com.xadon.stickervid', 'sticker-pack-name': pack, 'sticker-pack-publisher': author, emojis: ['🎬'] };
  const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  const body = Buffer.from(JSON.stringify(json), 'utf-8');
  const exif = Buffer.concat([head, body]);
  exif.writeUIntLE(body.length, 14, 4);
  const img = new webp.Image();
  await img.load(data);
  img.exif = exif;
  return await img.save(null);
}

async function toAudioMessage(sock, buffer, ext, fallbackSec = 0) {
  const { data, stderr } = await ff(buffer, ext, 'ogg', ['-vn', '-map', '0:a:0', '-t', String(MAX_SEC), '-af', 'aresample=48000:async=1:first_pts=0', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-compression_level', '10', '-ac', '1', '-ar', '48000', '-application', 'audio', '-avoid_negative_ts', 'make_zero', '-f', 'ogg']);
  if (data.length < 200) throw new Error('Audio is empty or too short.');
  const times = [...stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].pop();
  const real = times ? +times[1] * 3600 + +times[2] * 60 + +times[3] : 0;
  const { audioMessage } = await prepareWAMessageMedia({ audio: data, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { upload: sock.waUploadToServer });
  audioMessage.seconds = Math.max(1, Math.min(MAX_SEC, Math.round(real || fallbackSec || 5)));
  audioMessage.ptt = true;
  audioMessage.mimetype = 'audio/ogg; codecs=opus';
  if (!audioMessage.waveform?.length) audioMessage.waveform = Buffer.from(Array.from({ length: 64 }, (_, i) => 18 + (data[(i * 19 + 7) % data.length] % 76)));
  return audioMessage;
}

function patchProto(p) {
  const M = p?.Message;
  if (!M || M.__xadonStickervidPatched) return;
  if (M.StickerMessage) {
    const encode = M.StickerMessage.encode;
    M.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (audio) delete message.audioMessage;
      const w = encode.call(this, message, writer);
      if (audio && M.AudioMessage) { message.audioMessage = audio; M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim(); }
      return w;
    };
    const fromObject = M.StickerMessage.fromObject;
    if (typeof fromObject === 'function') {
      M.StickerMessage.fromObject = function (object) {
        const msg = fromObject.call(this, object);
        if (object?.audioMessage) msg.audioMessage = M.AudioMessage?.fromObject ? M.AudioMessage.fromObject(object.audioMessage) : object.audioMessage;
        return msg;
      };
    }
  }
  const encode = M.encode;
  M.encode = function (message, writer) {
    const asm = message?.audioStickerMessage;
    if (asm) { delete message.stickerMessage; delete message.audioStickerMessage; }
    let w;
    try { w = encode.call(this, message, writer); }
    finally { if (asm) message.audioStickerMessage = asm; }
    if (asm && M.FutureProofMessage) M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
    return w;
  };
  const fromObject = M.fromObject;
  if (typeof fromObject === 'function') {
    M.fromObject = function (object) {
      const msg = fromObject.call(this, object);
      if (object?.audioStickerMessage) {
        const inner = object.audioStickerMessage.message || object.audioStickerMessage;
        if (inner?.stickerMessage && object.audioStickerMessage.message?.stickerMessage?.audioMessage) {
          inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) Object.setPrototypeOf(msg, inner);
      }
      return msg;
    };
  }
  M.__xadonStickervidPatched = true;
}

async function sendAudioSticker(sock, chat, sticker, animated, audioMsg) {
  patchProto(proto);
  const prepared = await prepareWAMessageMedia({ sticker, isAnimated: animated }, { upload: sock.waUploadToServer });
  prepared.stickerMessage.isAnimated = Boolean(animated);
  prepared.stickerMessage.audioMessage = audioMsg;
  await sock.relayMessage(chat, {
    __proto__: prepared,
    audioStickerMessage: { message: prepared },
    messageContextInfo: { messageSecret: randomBytes(32) },
  }, {});
}

module.exports = {
  name: 'stickervid',
  alias: ['audiosticker', 'srvid', 'stickeraduio', 'sprem'],
  desc: 'Video/image to sticker WITH embedded audio',
  usage: '.stickervid [Pack|Author] (reply/send video, photo or sticker)',
  async run({ sock, m, args, reply, prefix }) {
    const from = m.chat;
    const sender = m.sender;
    const key = `${from}:${sender}`;
    const session = sessions.get(key);
    const arg = (args || []).join(' ').trim();
    const cmd = prefix + 'stickervid';
    const react = (emoji) => sock.sendMessage(from, { react: { text: emoji, key: m.key } }).catch(() => {});

    try {
      if (/^(batal|cancel)$/i.test(arg)) {
        if (!session) return reply('❌ ɴᴏ ᴀᴄᴛɪᴠᴇ sᴛɪᴄᴋᴇʀ ᴠɪᴅ sᴇssɪᴏɴ.');
        clearSession(key);
        return reply('✅ sᴛɪᴄᴋᴇʀ ᴠɪᴅ sᴇssɪᴏɴ ᴄᴀɴᴄᴇʟʟᴇᴅ.');
      }

      const media = getMedia(sock, m);

      if (!media) {
        return reply(
          `🎬 sᴛɪᴄᴋᴇʀ ᴠɪᴅ\n\n` +
          `🎬 sᴇɴᴅ / ʀᴇᴘʟʏ ᴀ ᴠɪᴅᴇᴏ ᴡɪᴛʜ ${cmd}\n` +
          `↳ ᴄʀᴇᴀᴛᴇs ᴛʜᴇ ᴀᴜᴅɪᴏ sᴛɪᴄᴋᴇʀ ɪɴsᴛᴀɴᴛʟʏ\n` +
          `🖼️ sᴇɴᴅ / ʀᴇᴘʟʏ ᴀ ᴘʜᴏᴛᴏ ᴏʀ sᴛɪᴄᴋᴇʀ ᴡɪᴛʜ ${cmd}\n` +
          `↳ ᴛʜᴇɴ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀᴜᴅɪᴏ / ᴠɴ (ᴍᴀx ${SESSION_SEC} sᴇᴄs)\n` +
          `⚙️ ᴘᴀᴄᴋ ɴᴀᴍᴇ: ${cmd} Pack|Author\n` +
          `❌ ᴄᴀɴᴄᴇʟ: ${cmd} cancel`,
        );
      }

      if (session && (media.kind === 'audio' || media.kind === 'video')) {
        await react('⏳');
        const audio = await toAudioMessage(sock, await media.download(), media.kind === 'video' ? 'mp4' : 'ogg', media.seconds);
        await sendAudioSticker(sock, from, session.sticker, session.animated, audio);
        clearSession(key);
        await react('✅');
        return;
      }

      if (media.kind === 'audio') {
        return reply(`🖼️ sᴇɴᴅ ᴀ ᴘʜᴏᴛᴏ / sᴛɪᴄᴋᴇʀ ғɪʀsᴛ ᴡɪᴛʜ ${cmd},\nᴛʜᴇɴ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴛʜᴇ ᴀᴜᴅɪᴏ.`);
      }

      await react('⏳');
      let [pack, author] = arg.split('|').map((v) => v.trim());
      pack = pack || 'xadon';
      author = author || (m.pushName || 'xadon');

      const buffer = await media.download();
      const sticker = await toSticker(buffer, media.kind, pack, author);
      const animated = media.kind === 'video' || (media.kind === 'sticker' && media.animated);

      if (media.kind === 'video') {
        try {
          const audio = await toAudioMessage(sock, buffer, 'mp4', media.seconds);
          await sendAudioSticker(sock, from, sticker, true, audio);
          await react('✅');
          return;
        } catch (e) {
          console.error('[stickervid] video without audio, opening session:', String(e.message).split('\n')[0].slice(0, 120));
        }
      }

      clearSession(key);
      const timer = setTimeout(() => {
        if (sessions.delete(key)) {
          sock.sendMessage(from, { text: '⌛ sᴇssɪᴏɴ ᴇxᴘɪʀᴇᴅ. sᴇɴᴅ ᴛʜᴇ ɪᴍᴀɢᴇ ᴀɢᴀɪɴ ᴛᴏ sᴛᴀʀᴛ ᴏᴠᴇʀ.' }, { quoted: m.raw }).catch(() => {});
        }
      }, SESSION_SEC * 1000);
      if (timer.unref) timer.unref();

      sessions.set(key, { sticker, animated, timer });
      await react('🖼️');
      return reply(
        `✅ sᴛɪᴄᴋᴇʀ ᴠɪᴅ sᴇssɪᴏɴ ᴀᴄᴛɪᴠᴇ\n\n` +
        `⏱️ ᴛɪᴍᴇ: ${SESSION_SEC} sᴇᴄs\n` +
        `🎙️ ɴᴏᴡ ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀ ᴠᴏɪᴄᴇ ɴᴏᴛᴇ / ᴀᴜᴅɪᴏ / ᴠɪᴅᴇᴏ ᴜsɪɴɢ ${cmd}\n` +
        `❌ ᴄᴀɴᴄᴇʟ: ${cmd} cancel`,
      );
    } catch (e) {
      console.error('[stickervid] Error:', e.message);
      await react('❌');
      const msg = /ffmpeg/i.test(String(e.message || e))
        ? 'ffmpeg is missing on the server — install ffmpeg to use audio stickers.'
        : `ғᴀɪʟᴇᴅ ᴛᴏ ᴄʀᴇᴀᴛᴇ ᴛʜᴇ sᴛɪᴄᴋᴇʀ:\n${String(e.message || e).split('\n')[0].slice(0, 200)}`;
      return reply(`❌ ${msg}`).catch(() => {});
    }
  },
};
