/**
 * XADON · View Once message handling.
 *
 * A linked-device event can arrive without its media body. This helper only
 * downloads media when a real media payload and non-empty mediaKey are present;
 * it reports missing content clearly instead of guessing a media type or
 * retrying an empty envelope.
 */
const { downloadMediaMessage, normalizeMessageContent } = require('@musteqeem/baileys');

const ABSENT_FROM_NODE = 'Message absent from node';
const MEDIA_TYPES = Object.freeze([
  ['imageMessage', 'image'],
  ['videoMessage', 'video'],
  ['audioMessage', 'audio'],
  ['documentMessage', 'document'],
  ['stickerMessage', 'sticker'],
]);
const WRAPPER_KEYS = Object.freeze([
  'ephemeralMessage',
  'deviceSentMessage',
  'documentWithCaptionMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
]);

function normalizeContent(message) {
  try { return normalizeMessageContent(message) || message || {}; }
  catch { return message || {}; }
}

function walk(value, visitor, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return false;
  seen.add(value);
  if (visitor(value)) return true;
  return Object.values(value).some(child => walk(child, visitor, seen));
}

function isViewOnce(value) {
  return walk(value, current =>
    WRAPPER_KEYS.some(key => !!current[key]) ||
    current.viewOnce === true ||
    current.extendedTextMessage?.viewOnce === true
  );
}

function isUnavailableViewOnce(message) {
  if (!message) return false;
  if (message.key?.isViewOnce) return true;
  if ((message.messageStubParameters || []).includes(ABSENT_FROM_NODE)) return true;
  return isViewOnce(message.message) && !findMedia(message.message);
}

function unwrap(message) {
  let current = message || {};
  const seen = new WeakSet();
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth += 1) {
    if (seen.has(current)) break;
    seen.add(current);
    const wrapper = WRAPPER_KEYS.find(key => current[key]?.message);
    if (!wrapper) break;
    current = current[wrapper].message;
  }
  return current;
}

function findMedia(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return null;
  seen.add(value);
  for (const [key, type] of MEDIA_TYPES) {
    if (value[key] && typeof value[key] === 'object') return { key, type, media: value[key] };
  }
  for (const child of Object.values(value)) {
    const found = findMedia(child, seen);
    if (found) return found;
  }
  return null;
}

function unavailableError() {
  return new Error('View Once media is not available on this linked device. WhatsApp did not provide downloadable media; ask the sender to resend it as a regular message.');
}

async function tryDownload(raw, reupload) {
  if (isUnavailableViewOnce(raw)) throw unavailableError();

  const content = normalizeContent(raw.message);
  const found = findMedia(content);
  if (!found || !found.media.mediaKey || found.media.mediaKey.length === 0) {
    throw unavailableError();
  }

  try {
    return await downloadMediaMessage(
      raw,
      'buffer',
      {},
      reupload ? { reuploadRequest: reupload } : undefined,
    );
  } catch (firstError) {
    // Older Baileys builds do not accept the optional re-upload argument.
    if (!reupload) throw firstError;
    return downloadMediaMessage(raw, 'buffer', {});
  }
}

async function downloadViewOnce(sock, m) {
  const quoted = m?.quoted;
  if (!quoted) throw new Error('Reply to the View Once message you want to handle.');

  const candidates = [];
  try {
    const rawstore = require('./rawstore');
    const full = rawstore.get(m.chat, quoted.id);
    if (full?.message) candidates.push({ raw: full, source: 'rawstore' });
  } catch {}
  if (quoted.raw?.message) candidates.push({ raw: quoted.raw, source: 'quoted message' });

  if (!candidates.length) throw unavailableError();

  const reupload = typeof sock?.updateMediaMessage === 'function'
    ? sock.updateMediaMessage.bind(sock)
    : null;
  let lastError;

  for (const candidate of candidates) {
    try {
      const buf = await tryDownload(candidate.raw, reupload);
      if (!buf?.length) throw unavailableError();

      const content = normalizeContent(candidate.raw.message);
      const unwrapped = unwrap(content);
      const found = findMedia(unwrapped) || findMedia(content);
      if (!found) throw unavailableError();

      return {
        buf,
        kind: found.key,
        mediaType: found.type,
        inner: found.media,
        source: candidate.source,
      };
    } catch (error) {
      lastError = error;
      if (/not available on this linked device/i.test(String(error?.message))) throw error;
    }
  }

  const message = String(lastError?.message || 'Media download failed.');
  if (/media key|not found|decrypt|bad mac|invalid/i.test(message)) throw unavailableError();
  throw new Error(message.slice(0, 250));
}

module.exports = {
  ABSENT_FROM_NODE,
  MEDIA_TYPES,
  isViewOnce,
  isUnavailableViewOnce,
  findMedia,
  unwrap,
  downloadViewOnce,
};
