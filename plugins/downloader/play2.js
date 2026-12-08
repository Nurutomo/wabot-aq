// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/downloader/play2.js -> plugins/downloader/play2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const yt = require('../../lib/xorizn/youtube.js');
const card = require('../../lib/xorizn/playercard.js');
const { sendRich, btn } = require('../../lib/xorizn/interactive.js');
const { readiness } = require('../../lib/xorizn/mediadl.js');
// [Fase 6 HOLD-key re-run 2026-11-29] Adaptasi target wabot-aq (Baileys 7 + LegacyClient).
// - 'm.react' tidak ada di target -> helper reactMsg via raw sock.
// - 'conn/sock.sendMessage' gaya Baileys -> raw sock ((c && c.sock) || c).
// - 'm.command' tidak ada di objek m target -> pakai ctx.command.
const rawSock = (c) => (c && c.sock) || c
async function reactMsg(m, conn, emoji) {
  try { const raw = rawSock(conn); if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}


// Cache hasil pencarian supaya tombol Berikutnya/Sebelumnya cepat dan konsisten (15 menit)
const cache = new Map()
const TTL = 15 * 60 * 1000
const keyOf = (q) => q.toLowerCase().replace(/\s+/g, ' ').trim()

async function results(query) {
  const k = keyOf(query)
  const hit = cache.get(k)
  if (hit && Date.now() - hit.at < TTL) return hit.list
  const list = await yt.search(query, 8)
  cache.set(k, { list, at: Date.now() })
  if (cache.size > 100) cache.delete(cache.keys().next().value)
  return list
}

const pluginConfig = {
  name: 'player',
  alias: ['carimusik', 'crms'], // 'play2' DIHAPUS: dispatch definitif me-routing .play2 ke plugins/downloader/play.js lokal; 'musik2' sudah dipakai HITOSHIMD play2.js
  category: 'downloader',
  description: 'Pemutar musik: kartu "Sedang Diputar" + tombol Putar, Video, Berikutnya, Sebelumnya',
  usage: '.player <judul lagu>',
  example: '.player teh hijau',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}
const _richFooter = 'wabot-aq'
async function handler(m, { sock, args, usedPrefix, command }) {
  const config = { richMode: true, footer: _richFooter }
  const prefix = usedPrefix || '.'
  const msg = m
  const from = m.chat
  const reply = (t) => m.reply(t)
  const react = (e) => reactMsg(m, sock, e)
  sock = rawSock(sock)
    // "#3 judul" = tampilkan hasil ke-3 (dipakai tombol navigasi)
    let index = 0
    if (/^#\d{1,2}$/.test(args[0] || '')) index = Number(args.shift().slice(1)) - 1
    const query = args.join(' ').trim()
    if (!query) return reply(`Masukkan judul lagu.\nContoh: ${prefix}player teh hijau`)

    react('⏳')

    let list
    try {
      list = await results(query)
    } catch (err) {
      return reply(err.message)
    }
    index = ((index % list.length) + list.length) % list.length
    const item = list[index]
    const next = (index + 1) % list.length
    const prev = (index - 1 + list.length) % list.length

    // kartu pemutar; kalau gagal digambar, pakai thumbnail biasa agar fitur tetap jalan
    const art = await yt.thumbBuffer(item.id, 1280, 720)
    let image = art
    try {
      image = await card.render({ artBuffer: art, title: item.title, artist: item.channel, duration: item.duration })
    } catch (err) {
      console.log('[PLAY2] kartu gagal digambar, pakai thumbnail:', err.message)
    }

    const body = [
      `🎵 *${yt.cut(item.title, 90)}*`,
      `${yt.cut(item.channel, 40)} • ${item.duration}${item.views ? ` • ${item.views}` : ''}`,
      '',
      `Hasil ${index + 1} dari ${list.length}. Tekan *▶️ Putar* untuk mendengarkan.`,
      readiness() && `\n${readiness()}`
    ]
      .filter((l) => typeof l === 'string')
      .join('\n')

    const q = keyOf(query)
    const buttons = [
      btn.reply('▶️ Putar (Audio)', `${prefix}ytmp3 ${item.url}`),
      btn.reply('🎬 Video', `${prefix}ytmp4 ${item.url}`),
      btn.reply('⏭️ Berikutnya', `${prefix}player #${next + 1} ${q}`),
      btn.reply('⏮️ Sebelumnya', `${prefix}player #${prev + 1} ${q}`),
      btn.list('🔎 Pilih lagu lain', [
        {
          title: 'HASIL PENCARIAN',
          rows: list.map((r, i) => ({
            header: r.duration,
            title: yt.cut(r.title, 24),
            description: yt.cut(r.channel, 72),
            id: `${prefix}player #${i + 1} ${q}`
          }))
        }
      ])
    ]
    const fallback = `${body}\n\nPutar : ${prefix}ytmp3 ${item.url}\nVideo : ${prefix}ytmp4 ${item.url}\nLagu lain : ${prefix}player #${next + 1} ${q}`

    if (config.richMode !== false) {
      try {
        return await sendRich(sock, from, { media: image ? { image } : undefined, body, footer: config.footer, buttons, quoted: msg })
      } catch (err) {
        console.log('[PLAY2] pesan interaktif gagal, pakai gambar + teks:', err.message)
      }
    }
    if (image) return sock.sendMessage(from, { image, caption: fallback }, { quoted: msg })
    await sock.sendMessage(from, { text: fallback }, { quoted: msg })
  }

module.exports = wrapRichbot(pluginConfig, handler);
