// Adaptasi dari xorizn-bot (ISC) src/plugins/search/amfind.js — Stage 7 Batch C (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({ sock, msg, from, args, text, prefix, reply }) ->
//   kontrak target wabot-aq: (m, { conn, text, usedPrefix, command }), m.reply.
// - Kredit pribadi sumber di output ("JH a.k.a Dhika", "Fiony Alveria♡",
//   "© JH a.k.a Dhika — Fiony's Bot Admin") DIBUANG (data pribadi pemilik
//   sumber); header diganti netral "AM FIND".
// - Bahasa gaul sumber dipertahankan seperlunya, tapi pesan error dibuat jelas.
// - Daftar preset dibatasi tampilannya maks. 20 entri (total tetap dilaporkan)
//   agar pesan tidak kepanjangan.
// - react via raw socket (conn.sock), pola plugins/downloader/tiktok.js Stage 4.
// - Endpoint TikTok diverifikasi live dari VPS 2026-11-29:
//   GET www.tiktok.com/api/comment/list/ -> HTTP 200 JSON
//   (status_code 5 untuk aweme_id dummy — wajar, ID tidak valid).
//   Root www.tiktok.com/vt.tiktok.com live (Prompt 2 liveness, VPS 200).
// - Tanpa API key. axios + cheerio sudah ada di target.
const axios = require('axios')
const cheerio = require('cheerio')

const BASE_URL = 'https://www.tiktok.com'
const MAX_MAIN_COMMENTS = 100
const MAX_REPLY_COMMENTS = 300
const MAX_SHOWN = 20

const headers = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  Accept: 'application/json, text/plain, text/html, */*',
  Referer: 'https://www.tiktok.com/'
}

const formatAngka = value => Number(value || 0).toLocaleString('id-ID')
const formatWaktu = timestamp => {
  if (!timestamp) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Asia/Jakarta'
  }).format(new Date(timestamp * 1000)) + ' WIB'
}

const extractPresetLinks = text => {
  const links = text.match(/https?:\/\/(?:www\.)?(?:alightcreative\.com\/am\/share\/|alight\.link\/)[^\s'"><]+/gi) || []
  const otherLinks = (text.match(/https?:\/\/[^\s'"><]+/gi) || []).filter(link => !links.includes(link))
  return { links, otherLinks }
}

async function JHAmFind(input) {
  const baseRes = { status: true, data: null }
  try {
    const sumber = input.match(/https?:\/\/[^\s]+/i)?.[0]
    if (!sumber) throw new Error('Masukkan link TikTok.\n\nContoh: .amfind https://vt.tiktok.com/ZSbHnpaX6/')
    let tautanAsli = sumber.replace(/[),.!?]+$/, '').trim()

    if (/vt\.tiktok\.com|vm\.tiktok\.com|\/t\//i.test(tautanAsli)) {
      const response = await axios.get(tautanAsli, { headers, maxRedirects: 5, timeout: 30000, validateStatus: () => true })
      tautanAsli = response.request?.res?.responseUrl || response.request?.responseURL || tautanAsli
    }

    const idVT = (tautanAsli.match(/(?:video|photo|v)\/(\d+)/i) || tautanAsli.match(/(\d{15,22})/))?.[1]
    if (!idVT) throw new Error('ID Video TikTok tidak ditemukan. Pastikan link TikTok valid.')

    let metaVT = { id: idVT }
    try {
      const response = await axios.get(`https://www.tiktok.com/@_/video/${idVT}`, { headers, timeout: 20000 })
      const $ = cheerio.load(response.data)
      const script = $('script#__UNIVERSAL_DATA_FOR_REHYDRATION__').html()
      if (script) {
        const parsed = JSON.parse(script)
        const scope = parsed?.__DEFAULT_SCOPE__ || {}
        const video = scope['webapp.video-detail']?.itemInfo?.itemStruct || scope['webapp.reflow.video.detail']?.itemInfo?.itemStruct
        if (video) {
          metaVT = {
            id: video.id,
            desc: video.desc || '',
            author: { username: video.author?.uniqueId || '', nickname: video.author?.nickname || '', verified: Boolean(video.author?.verified) },
            stats: { likes: video.stats?.diggCount || 0, comments: video.stats?.commentCount || 0, shares: video.stats?.shareCount || 0, views: video.stats?.playCount || 0 }
          }
        }
      }
    } catch {}

    const ditemukan = new Set()
    const hasilGacor = []
    let cursorUtama = 0, scanUtama = 0, scanBalasan = 0, hasMoreUtama = true

    while (hasMoreUtama && scanUtama < MAX_MAIN_COMMENTS) {
      const response = await axios.get(`${BASE_URL}/api/comment/list/`, {
        headers, timeout: 20000,
        params: { aid: 1988, app_language: 'id', app_name: 'tiktok_web', aweme_id: idVT, count: 50, cursor: cursorUtama }
      })
      const data = response.data
      const komentar = data?.comments || []
      if (!komentar.length) break
      for (const k of komentar) {
        if (scanUtama >= MAX_MAIN_COMMENTS) break
        scanUtama++
        const { links, otherLinks } = extractPresetLinks(k.text || '')
        for (const url of links) {
          if (ditemukan.has(url)) continue
          ditemukan.add(url)
          hasilGacor.push({ url, author: `@${k.user?.unique_id || 'unknown'} (${k.user?.nickname || '-'})`, source: 'Komentar Utama', likes: formatAngka(k.digg_count), date: formatWaktu(k.create_time), other_links: otherLinks })
        }
        if (Number(k.reply_comment_total || 0) > 0 && scanBalasan < MAX_REPLY_COMMENTS) {
          let cursorBalas = 0, hasMoreBalas = true
          while (hasMoreBalas && scanBalasan < MAX_REPLY_COMMENTS) {
            const replyResponse = await axios.get(`${BASE_URL}/api/comment/list/reply/`, {
              headers, timeout: 20000,
              params: { aid: 1988, app_language: 'id', app_name: 'tiktok_web', item_id: idVT, comment_id: k.cid, count: 20, cursor: cursorBalas }
            })
            const replyData = replyResponse.data
            const balasan = replyData?.comments || []
            if (!balasan.length) break
            for (const b of balasan) {
              if (scanBalasan >= MAX_REPLY_COMMENTS) break
              scanBalasan++
              const { links: replyLinks, otherLinks: replyOtherLinks } = extractPresetLinks(b.text || '')
              for (const url of replyLinks) {
                if (ditemukan.has(url)) continue
                ditemukan.add(url)
                hasilGacor.push({ url, author: `@${b.user?.unique_id || 'unknown'} (${b.user?.nickname || '-'})`, source: `Balasan ke @${k.user?.unique_id || 'unknown'}`, likes: formatAngka(b.digg_count), date: formatWaktu(b.create_time), other_links: replyOtherLinks })
              }
            }
            hasMoreBalas = Boolean(replyData?.has_more)
            const nextCursor = replyData?.cursor
            if (nextCursor == null || String(nextCursor) === String(cursorBalas)) break
            cursorBalas = nextCursor
          }
        }
      }
      hasMoreUtama = Boolean(data?.has_more)
      const nextCursor = data?.cursor
      if (nextCursor == null || String(nextCursor) === String(cursorUtama)) break
      cursorUtama = nextCursor
    }

    baseRes.data = { video_info: metaVT, scan_stats: { main_comments: scanUtama, reply_comments: scanBalasan, total_preset_found: hasilGacor.length }, presets: hasilGacor }
    return baseRes
  } catch (err) {
    return { ...baseRes, status: false, error: err.response?.data?.status_msg || err.message || 'Terjadi kesalahan saat mengambil data TikTok.' }
  }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try { if (sock?.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  if (!text?.trim()) {
    return m.reply(`Masukkan link video TikTok.\n\nContoh:\n${usedPrefix}${command} https://vt.tiktok.com/ZSbHnpaX6/`)
  }
  await react('⏳')
  const result = await JHAmFind(text.trim())
  if (!result.status) { await react('❌'); return m.reply(`❌ Gagal: ${result.error}`) }
  await react('✅')

  const data = result.data
  const info = data.video_info
  const stats = data.scan_stats
  const presets = data.presets

  let output = `🔍 *AM FIND — Preset Alight Motion di Komentar TikTok*\n\n`
  output += `*VIDEO INFO*\n• ID: ${info.id || '-'}\n`
  if (info.author) {
    output += `• Author: ${info.author.nickname || '-'}\n• Username: @${info.author.username || '-'}\n• Verified: ${info.author.verified ? 'Ya' : 'Tidak'}\n`
  }
  if (info.stats) {
    output += `• Views: ${formatAngka(info.stats.views)}\n• Likes: ${formatAngka(info.stats.likes)}\n• Comments: ${formatAngka(info.stats.comments)}\n• Shares: ${formatAngka(info.stats.shares)}\n`
  }
  output += `\n*SCAN STATS*\n• Komentar utama: ${stats.main_comments}\n• Balasan discan: ${stats.reply_comments}\n• Total preset: ${stats.total_preset_found}\n\n`

  if (!presets.length) {
    output += `Preset Alight Motion tidak ditemukan pada komentar yang berhasil discan.`
  } else {
    output += `*DAFTAR PRESET*\n\n`
    for (let i = 0; i < Math.min(presets.length, MAX_SHOWN); i++) {
      const p = presets[i]
      output += `${i + 1}. ${p.url}\n   • Author: ${p.author}\n   • Sumber: ${p.source}\n   • Likes: ${p.likes}\n   • Tanggal: ${p.date}\n`
      if (p.other_links?.length) output += `   • Link lain: ${p.other_links.join(', ')}\n`
      output += '\n'
    }
    if (presets.length > MAX_SHOWN) output += `...dan ${presets.length - MAX_SHOWN} preset lainnya.\n`
  }
  return m.reply(output.trim())
}

handler.help = ['amfind <link tiktok>', 'jh-amfind <link tiktok>']
handler.tags = ['search']
handler.command = /^(amfind|jh-amfind|jh)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = true

module.exports = handler
