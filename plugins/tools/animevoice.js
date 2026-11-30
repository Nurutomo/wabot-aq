// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-animevoice.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-animevoice.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-animevoice.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/animevoice.js): .animevoice <karakter>
// <teks> — text-to-speech suara karakter anime (VITS) via Hugging Face
// Space publik plachta-vits-umamusume-voice-synthesizer (gratis, tanpa key).
// Protokol Gradio: POST /gradio_api/call/tts_fn {data:[teks, speaker,
// bahasa, 1, false]} -> event_id -> poll GET .../event_id (SSE) sampai
// data[0]==="Success" dan data[1].url -> unduh audio -> kirim voice note.
// Bahasa ditebak dari aksara (Jepang/Cina/Inggris/Mix). Daftar karakter
// ditulis ulang (subset populer dari speaker yang disediakan Space itu).
const axios = require('axios')

const SPACE = 'https://plachta-vits-umamusume-voice-synthesizer.hf.space'
const CALL = `${SPACE}/gradio_api/call/tts_fn`
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// key -> label speaker persis seperti yang dipakai Space (nama + game)
const CHARACTERS = {
  paimon: '派蒙 Paimon (Genshin Impact)', raiden: '雷电将军 Raiden Shogun (Genshin Impact)',
  hutao: '胡桃 Hu Tao (Genshin Impact)', ganyu: '甘雨 Ganyu (Genshin Impact)',
  nahida: '纳西妲 Nahida (Genshin Impact)', keqing: '刻晴 Keqing (Genshin Impact)',
  ayaka: '神里绫华 Kamisato Ayaka (Genshin Impact)', zhongli: '钟离 Zhongli (Genshin Impact)',
  xiao: '魈 Xiao (Genshin Impact)', venti: '温迪 Venti (Genshin Impact)',
  klee: '可莉 Klee (Genshin Impact)', diluc: '迪卢克 Diluc (Genshin Impact)',
  yelan: '夜兰 Yelan (Genshin Impact)', yae: '八重神子 Yae Miko (Genshin Impact)',
  kokomi: '珊瑚宫心海 Sangonomiya Kokomi (Genshin Impact)', yoimiya: '宵宫 Yoimiya (Genshin Impact)',
  mona: '莫娜 Mona (Genshin Impact)', shenhe: '申鹤 Shenhe (Genshin Impact)',
  jean: '琴 Jean (Genshin Impact)', amber: '安柏 Amber (Genshin Impact)',
  lisa: '丽莎 Lisa (Genshin Impact)', barbara: '芭芭拉 Barbara (Genshin Impact)',
  noelle: '诺艾尔 Noelle (Genshin Impact)', qiqi: '七七 Qiqi (Genshin Impact)',
  sucrose: '砂糖 Sucrose (Genshin Impact)', xiangling: '香菱 Xiangling (Genshin Impact)',
  ayato: '神里绫人 Kamisato Ayato (Genshin Impact)', nilou: '妮露 Nilou (Genshin Impact)',
  wanderer: '流浪者 Wanderer (Genshin Impact)', eula: '优菈 Eula (Genshin Impact)',
  specialweek: '特别周 Special Week (Umamusume Pretty Derby)', teio: '东海帝王 Tokai Teio (Umamusume Pretty Derby)',
  goldship: '黄金船 Gold Ship (Umamusume Pretty Derby)', nene: '綾地 寧々 Ayachi Nene (Sanoba Witch)'
}

function detectLang(text) {
  const hira = /[぀-ゟ]/.test(text)
  const kata = /[゠-ヿ]/.test(text)
  const kanji = /[一-龯]/.test(text)
  const latin = /[a-zA-Z]/.test(text)
  if (hira || kata) return '日本語'
  if (kanji && !latin) return '简体中文'
  if (latin && !kanji && !hira && !kata) return 'English'
  if (kanji && latin) return 'Mix'
  return '日本語'
}

const config = {
  name: 'animevoice',
  alias: ['nmvc'],
  category: 'tools',
  description: 'Text to speech suara karakter anime (VITS, gratis)',
  usage: '.animevoice <karakter> <teks>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)
  const input = (args[0] || '').toLowerCase()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (!input) {
    return m.reply(`🎙️ *Anime Voice TTS*\n\nSuara karakter anime asli (VITS)\nSource: Hugging Face (gratis, tanpa API key)\n\n\`${p}animevoice <karakter> <teks>\`\n\nContoh:\n1. \`${p}animevoice paimon hello everyone\`\n2. \`${p}animevoice raiden hello world\`\n\nKarakter populer:\npaimon, raiden, hutao, ganyu, nahida, keqing, ayaka, zhongli, xiao, venti, klee, mona, yae, kokomi, yoimiya, shenhe, specialweek, teio, goldship, nene\n\nKetik \`${p}animevoice list\` untuk semua karakter`)
  }
  if (input === 'list') {
    const names = Object.keys(CHARACTERS)
    return m.reply(`🎙️ *Anime Voice — Daftar Karakter*\n\nTotal: ${names.length} karakter\n\n${names.join(', ')}\n\nPakai: ${p}animevoice <karakter> <teks>`)
  }
  let speakerKey = null
  let textStart = 0
  if (CHARACTERS[input]) { speakerKey = input; textStart = 1 }
  else {
    const match = Object.keys(CHARACTERS).find((k) => k.includes(input) || k.startsWith(input))
    if (match) { speakerKey = match; textStart = 1 }
  }
  if (!speakerKey) { speakerKey = 'paimon'; textStart = 0 }
  const text = args.slice(textStart).join(' ').trim()
  if (!text) return m.reply(`🎙️ Karakter: ${CHARACTERS[speakerKey].split('(')[0].trim()}\n\nMasukkan teks untuk diucapkan!\n\n\`${p}animevoice ${speakerKey} <teks>\``)
  if (text.length > 200) return m.reply('❌ Teks terlalu panjang (maks 200 karakter).')
  const lang = detectLang(text)
  const speaker = CHARACTERS[speakerKey]
  try {
    const callRes = await axios.post(CALL, { data: [text, speaker, lang, 1, false] }, {
      headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 30000, validateStatus: () => true
    })
    if (callRes.status !== 200 || !callRes.data?.event_id) throw new Error(`API error: HTTP ${callRes.status}`)
    const eventId = callRes.data.event_id
    let audioUrl = null
    for (let attempt = 0; attempt < 20 && !audioUrl; attempt++) {
      await new Promise((r) => setTimeout(r, 3000))
      const poll = await axios.get(`${CALL}/${eventId}`, { timeout: 30000, responseType: 'text', validateStatus: () => true })
      if (poll.status !== 200) continue
      for (const line of String(poll.data || '').split('\n')) {
        if (!line.startsWith('data: ')) continue
        try {
          const data = JSON.parse(line.slice(6))
          if (data[0] === 'Success' && data[1]?.url) { audioUrl = data[1].url; break }
          if (data[0] && data[0] !== 'Success') throw new Error(`TTS gagal: ${String(data[0]).slice(0, 120)}`)
        } catch (e) { if (String(e?.message || '').startsWith('TTS gagal')) throw e }
      }
    }
    if (!audioUrl) throw new Error('Timeout menunggu hasil TTS')
    if (!/^https?:\/\//i.test(audioUrl)) audioUrl = SPACE + audioUrl
    const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer', timeout: 30000, validateStatus: () => true })
    if (audioRes.status !== 200) throw new Error('Gagal download audio')
    const buf = Buffer.from(audioRes.data || [])
    if (buf.length < 1000) throw new Error('Audio hasil kosong')
    await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', ptt: true }, { quoted: m })
    await m.reply(`🎙️ *Anime Voice TTS*\n\nKarakter: ${speaker.split('(')[0].trim()}\nBahasa: ${lang}\nTeks: ${text.slice(0, 120)}`)
  } catch (e) {
    await m.reply(`🎙️ *Anime Voice*\n\nGagal generate voice!\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['animevoice', 'nmvc']
handler.help = ['animevoice <karakter> <teks>']
handler.tags = ['tools']

module.exports = handler