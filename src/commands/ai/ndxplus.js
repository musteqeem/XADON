'use strict';

// NODAX Plus: additive, dependency-free tools for XADON's existing command loader.
// This intentionally uses public read-only APIs and Baileys' existing socket methods.
const fs = require('fs');
const path = require('path');
const nodax = require('../../../nodax');

const ROOT = path.resolve(__dirname, '../../..');
const REMINDERS_FILE = path.join(ROOT, 'database', 'nodax_reminders.json');
const MAX_INPUT = 500;
const MAX_REPLY = 3500;
const activeTimers = new Map();

function decodeEntities(value = '') {
  return String(value).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function readReminders() {
  try { return JSON.parse(fs.readFileSync(REMINDERS_FILE, 'utf8')); } catch { return []; }
}
function writeReminders(rows) {
  fs.mkdirSync(path.dirname(REMINDERS_FILE), { recursive: true });
  fs.writeFileSync(REMINDERS_FILE, JSON.stringify(rows.slice(-100), null, 2));
}
function fetchJson(url, timeout = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  return fetch(url, { signal: controller.signal, headers: { 'user-agent': 'NODAX/2.0', accept: 'application/json' } })
    .then(async (res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
    .finally(() => clearTimeout(timer));
}
function fetchText(url, timeout = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  return fetch(url, { signal: controller.signal, headers: { 'user-agent': 'NODAX/2.0' } })
    .then(async (res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.text(); })
    .finally(() => clearTimeout(timer));
}

// Small recursive-descent arithmetic parser: no eval/new Function.
function calculate(source) {
  const s = String(source).replace(/,/g, '').trim();
  if (!s || s.length > 120 || !/^[\d.+\-*/%^()\s]+$/.test(s)) throw new Error('Use numbers and + - * / % ^ ( ).');
  let i = 0;
  const ws = () => { while (/\s/.test(s[i] || '')) i++; };
  function expr() { let n = term(); while (true) { ws(); const op = s[i]; if (op !== '+' && op !== '-') break; i++; const r = term(); n = op === '+' ? n + r : n - r; } return n; }
  function term() { let n = power(); while (true) { ws(); const op = s[i]; if (!['*', '/', '%'].includes(op)) break; i++; const r = power(); if ((op === '/' || op === '%') && r === 0) throw new Error('Cannot divide by zero.'); n = op === '*' ? n * r : op === '/' ? n / r : n % r; } return n; }
  function power() { let n = unary(); ws(); if (s[i] === '^') { i++; n **= power(); } return n; }
  function unary() { ws(); if (s[i] === '+') { i++; return unary(); } if (s[i] === '-') { i++; return -unary(); } return atom(); }
  function atom() { ws(); if (s[i] === '(') { i++; const n = expr(); ws(); if (s[i++] !== ')') throw new Error('Missing closing parenthesis.'); return n; } const m = s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/); if (!m) throw new Error('Expected a number.'); i += m[0].length; return Number(m[0]); }
  const value = expr(); ws(); if (i !== s.length || !Number.isFinite(value)) throw new Error('Invalid or out-of-range expression.');
  return Number(value.toPrecision(12));
}

async function search(query) {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const data = await fetchJson(url);
  const out = [];
  if (data.AbstractText) out.push(`${data.Heading || query}: ${data.AbstractText}${data.AbstractURL ? `\n${data.AbstractURL}` : ''}`);
  if (data.Answer) out.push(`Answer: ${data.Answer}`);
  for (const topic of (data.RelatedTopics || [])) {
    if (topic.Text) out.push(`• ${topic.Text}${topic.FirstURL ? ` — ${topic.FirstURL}` : ''}`);
    if (out.length >= 5) break;
  }
  return out.length ? out.join('\n\n') : `No instant answer found. Try a more specific query or use a web search: https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
}
async function news(query) {
  const xml = await fetchText(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en&gl=US&ceid=US:en`);
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 5);
  if (!items.length) return 'No recent news results found.';
  return items.map(([_, item]) => {
    const title = decodeEntities(item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || 'Untitled').replace(/<[^>]*>/g, '');
    const link = decodeEntities(item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '');
    const date = decodeEntities(item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '');
    return `• ${title}${date ? ` (${new Date(date).toLocaleDateString()})` : ''}\n${link}`;
  }).join('\n\n');
}
async function define(word) {
  const data = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  const entry = data?.[0];
  const meanings = (entry?.meanings || []).slice(0, 3).map((m) => {
    const defs = (m.definitions || []).slice(0, 2).map((d) => `  - ${d.definition}`).join('\n');
    return `${m.partOfSpeech}:\n${defs}`;
  });
  if (!meanings.length) throw new Error('No definition found.');
  return `${entry.word}\n${meanings.join('\n')}`;
}
function reminderDelay(input) {
  const m = String(input).trim().match(/^(\d{1,5})\s*(s|sec|seconds?|m|min|minutes?|h|hours?|d|days?)$/i);
  if (!m) throw new Error('Use a duration like 30s, 10m, 2h, or 1d.');
  const unit = m[2].toLowerCase();
  const mult = unit.startsWith('s') ? 1000 : unit.startsWith('m') ? 60000 : unit.startsWith('h') ? 3600000 : 86400000;
  const ms = Number(m[1]) * mult;
  if (ms < 10000 || ms > 30 * 86400000) throw new Error('Reminder must be between 10 seconds and 30 days.');
  return ms;
}
function armReminder(row, sock) {
  if (activeTimers.has(row.id)) clearTimeout(activeTimers.get(row.id));
  const delay = Math.max(0, Math.min(row.at - Date.now(), 2147480000));
  activeTimers.set(row.id, setTimeout(async () => {
    try { await sock.sendMessage(row.chat, { text: `⏰ Reminder: ${row.text}` }); } catch {}
    const rows = readReminders().filter((r) => r.id !== row.id);
    try { writeReminders(rows); } catch {}
    activeTimers.delete(row.id);
    if (row.at > Date.now()) armReminder(row, sock);
  }, delay));
}
function restoreReminders(sock) {
  for (const row of readReminders()) if (row.at > Date.now() && row.chat) armReminder(row, sock);
}

module.exports = {
  name: 'ndxplus',
  alias: ['nodaxplus', 'ndxtools'],
  desc: 'NODAX extra tools: search, news, dictionary, calculator, QR, reminders, and more',
  usage: '.ndxplus <help|search|news|define|calc|weather|wiki|translate|image|qr|remind|group|ask>',
  category: 'ai',
  async run(ctx) {
    const { sock, m, text = '', reply, prefix = '.', args = [] } = ctx;
    restoreReminders(sock);
    const input = String(text || args.slice(1).join(' ') || '').trim();
    const [subRaw, ...rest] = input.split(/\s+/);
    const sub = String(subRaw || '').toLowerCase();
    const value = rest.join(' ').trim();
    const answer = (s) => reply(String(s).slice(0, MAX_REPLY));
    try {
      switch (sub) {
        case 'help':
        case '':
          return answer([
            'NODAX Plus tools',
            `${prefix}ndxplus search <query> — instant web answers`,
            `${prefix}ndxplus news <topic> — recent headlines`,
            `${prefix}ndxplus define <word> · ${prefix}ndxplus calc <expression>`,
            `${prefix}ndxplus weather <city> · wiki <topic> · translate <text> to <language>`,
            `${prefix}ndxplus image <prompt> · qr <text-or-url>`,
            `${prefix}ndxplus remind <10s|10m|2h|1d> <message>`,
            `${prefix}ndxplus group · ask <question>`,
          ].join('\n'));
        case 'search':
        case 'web':
          if (!value) return answer(`Usage: ${prefix}ndxplus search <query>`);
          return answer(await search(value.slice(0, MAX_INPUT)));
        case 'news':
          if (!value) return answer(`Usage: ${prefix}ndxplus news <topic>`);
          return answer(await news(value.slice(0, MAX_INPUT)));
        case 'define':
        case 'dictionary':
          if (!value) return answer(`Usage: ${prefix}ndxplus define <word>`);
          return answer(await define(value.split(/\s+/)[0].slice(0, 80)));
        case 'calc':
        case 'calculate':
          if (!value) return answer(`Usage: ${prefix}ndxplus calc (12 + 8) * 3`);
          return answer(`${value.slice(0, 120)} = ${calculate(value)}`);
        case 'weather': {
          if (!value) return answer(`Usage: ${prefix}ndxplus weather <city>`);
          const w = await nodax.weatherFor(value.slice(0, 100));
          return answer(`${w.name}: ${w.cur}\n${w.days}\nSource: Open-Meteo`);
        }
        case 'wiki':
        case 'who': {
          if (!value) return answer(`Usage: ${prefix}ndxplus wiki <topic>`);
          const w = await nodax.wikiSummary(value.slice(0, MAX_INPUT));
          return answer(`${w.title}\n${w.extract}\n${w.url}`);
        }
        case 'translate': {
          const match = value.match(/^(.+?)\s+to\s+([\w-]+)$/i);
          if (!match) return answer(`Usage: ${prefix}ndxplus translate <text> to <language>`);
          const result = await nodax.translateText(match[1].slice(0, MAX_INPUT), match[2]);
          return answer(`${result.text}\n${result.source} → ${result.target}`);
        }
        case 'image':
        case 'draw': {
          if (!value) return answer(`Usage: ${prefix}ndxplus image <prompt>`);
          const url = nodax.imagineUrl(value.slice(0, 300));
          try { await sock.sendMessage(m.chat, { image: { url }, caption: value.slice(0, 500) }, { quoted: ctx.raw || m.raw }); }
          catch { await answer(`Image link: ${url}`); }
          return;
        }
        case 'qr': {
          if (!value) return answer(`Usage: ${prefix}ndxplus qr <text or URL>`);
          const url = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(value.slice(0, 1000))}`;
          try { await sock.sendMessage(m.chat, { image: { url }, caption: 'QR code' }, { quoted: ctx.raw || m.raw }); }
          catch { await answer(`QR image: ${url}`); }
          return;
        }
        case 'remind': {
          const match = value.match(/^(\S+)\s+([\s\S]+)$/);
          if (!match) return answer(`Usage: ${prefix}ndxplus remind <10s|10m|2h|1d> <message>`);
          const at = Date.now() + reminderDelay(match[1]);
          const row = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, chat: m.chat, at, text: match[2].slice(0, 500) };
          const rows = readReminders(); rows.push(row); writeReminders(rows);
          armReminder(row, sock);
          return answer(`Reminder set for ${new Date(at).toLocaleString()}.`);
        }
        case 'group': {
          if (!m.isGroup) return answer('Group info is only available in a group chat.');
          const meta = await sock.groupMetadata(m.chat);
          const admins = (meta.participants || []).filter((p) => p.admin).length;
          return answer(`${meta.subject || 'Group'}\nMembers: ${(meta.participants || []).length}\nAdmins: ${admins}\nGroup ID: ${m.chat}`);
        }
        case 'ask': {
          if (!value) return answer(`Usage: ${prefix}ndxplus ask <question>`);
          await nodax.handleText(sock, ctx.raw || m.raw, m, value.slice(0, 1500), {
            db: ctx.db, prefix, isPriv: false, dispatch: null,
          });
          return;
        }
        default:
          return answer(`Unknown tool. Try ${prefix}ndxplus help`);
      }
    } catch (error) {
      return answer(`That tool couldn't complete the request: ${String(error.message || error).slice(0, 250)}`);
    }
  },
};
