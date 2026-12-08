// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-voicechanger.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-voicechanger.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-voicechanger.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/voicechanger.js): .vc/.voicechanger
// <model> (reply audio/vn) — 25 model lokal ffmpeg + 23 karakter anime RVC
// (Genshin Impact) via HF Space publik arkandash-rvc-genshin-impact
// (gratis, tanpa key). Protokol RVC: konversi ke WAV -> POST /upload
// (multipart 'files') -> POST /queue/join {data:[...], fn_index,
// session_hash} -> poll /queue/data?session_hash= (SSE) sampai
// process_completed -> unduh hasil -> kirim voice note opus.
// Tabel model lokal (nama -> filter ffmpeg) dan karakter RVC (id/nama/
// region/fn_index) ditulis ulang dari perilaku referensi.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')
const axios = require('axios')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024
const RVC = 'https://arkandash-rvc-genshin-impact.hf.space'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const LOCAL_MODELS = {
  loli: { desc: 'Suara cewek anime imut (high pitch + smooth)', filter: 'asetrate=44100*1.5,aresample=44100,atempo=1.1,treble=g=3' },
  shota: { desc: 'Suara anak cowok anime (pitch up medium)', filter: 'asetrate=44100*1.25,aresample=44100,atempo=1.05' },
  animegirl: { desc: 'Suara cewek anime umum (pitch + chorus)', filter: 'asetrate=44100*1.35,aresample=44100,atempo=0.98,chorus=0.7:0.9:50:0.4:0.25:2' },
  animeboy: { desc: 'Suara cowok anime (pitch up slight + echo)', filter: 'asetrate=44100*1.1,aresample=44100,atempo=1.0,aecho=0.8:0.7:60:0.3' },
  tsundere: { desc: 'Suara tsundere (pitch up + slight distortion)', filter: 'asetrate=44100*1.3,aresample=44100,atempo=1.05,acrusher=level_in=2:level_out=3:bits=10:mode=log:aa=0.5' },
  kawaii: { desc: 'Suara kawaii (pitch up tinggi + chorus)', filter: 'asetrate=44100*1.6,aresample=44100,atempo=1.1,chorus=0.8:1:40:0.3:0.2:1.5,treble=g=4' },
  yandere: { desc: 'Suara yandere (pitch up + vibrato)', filter: 'asetrate=44100*1.2,aresample=44100,aecho=0.9:0.8:120:0.4,vibrato=f=5:d=0.5' },
  villain: { desc: 'Suara villain (pitch down + bass)', filter: 'asetrate=44100*0.8,aresample=44100,bass=g=8,aecho=0.8:0.9:200:0.5' },
  mascot: { desc: 'Suara maskot (pitch up + vibrato)', filter: 'asetrate=44100*1.4,aresample=44100,atempo=1.15,vibrato=f=8:d=1' },
  demon: { desc: 'Suara iblis (pitch down + distorsi)', filter: 'asetrate=44100*0.7,aresample=44100,bass=g=12,acrusher=level_in=4:level_out=5:bits=6:mode=log:aa=1,aecho=0.8:0.9:100:0.4' },
  ghost: { desc: 'Suara hantu (pitch down + gema panjang)', filter: 'asetrate=44100*0.75,aresample=44100,aecho=0.9:0.95:300:0.6,vibrato=f=3:d=2' },
  alien: { desc: 'Suara alien (flanger + treble)', filter: 'asetrate=44100*1.2,aresample=44100,flanger=delay=10:depth=2:regen=3:speed=1,treble=g=5' },
  monster: { desc: 'Suara monster (pitch down + bass + distorsi)', filter: 'asetrate=44100*0.6,aresample=44100,bass=g=15,acrusher=level_in=6:level_out=7:bits=4:mode=log:aa=1,distort=0.3' },
  robot: { desc: 'Suara robot (flanger + bandpass)', filter: 'flanger=delay=5:depth=5:regen=5:speed=2,highpass=f=300,lowpass=f=4000,asetrate=44100*0.95' },
  giant: { desc: 'Suara raksasa (pitch down + bass)', filter: 'asetrate=44100*0.65,aresample=44100,atempo=0.85,bass=g=10,aecho=0.7:0.8:250:0.5' },
  chipmunk: { desc: 'Suara tupai (pitch up tinggi)', filter: 'asetrate=44100*1.8,aresample=44100,atempo=1.2' },
  helium: { desc: 'Suara helium (pitch up)', filter: 'asetrate=44100*1.7,aresample=44100,atempo=1.0' },
  baby: { desc: 'Suara bayi (pitch up + vibrato)', filter: 'asetrate=44100*1.45,aresample=44100,atempo=1.1,vibrato=f=6:d=1.5,treble=g=3' },
  oldman: { desc: 'Suara kakek (pitch down + tremolo)', filter: 'asetrate=44100*0.85,aresample=44100,atempo=0.85,tremolo=f=3:d=0.5,bass=g=4' },
  zombie: { desc: 'Suara zombie (pitch down + distorsi)', filter: 'asetrate=44100*0.7,aresample=44100,atempo=0.7,acrusher=level_in=3:level_out=4:bits=8:mode=log:aa=1,lowpass=f=2000' },
  narrator: { desc: 'Suara narator (pitch down + gema)', filter: 'asetrate=44100*0.88,aresample=44100,bass=g=5,aecho=0.5:0.7:150:0.3,highpass=f=100' },
  phone: { desc: 'Suara telepon (bandpass sempit)', filter: 'highpass=f=500,lowpass=f=3000' },
  cave: { desc: 'Gema gua', filter: 'aecho=0.9:0.95:500:0.7,aecho=0.8:0.9:300:0.5' },
  underwater: { desc: 'Bawah air (lowpass + vibrato)', filter: 'lowpass=f=800,vibrato=f=2:d=2,asetrate=44100*0.9,aresample=44100' },
  megaphone: { desc: 'Suara megaphone', filter: 'highpass=f=300,lowpass=f=4000,acrusher=level_in=3:level_out=4:bits=8:mode=log:aa=1,bass=g=5,treble=g=5' }
}

const ANIME_MODELS = [
  { id: 'aether', name: 'Aether', region: 'Main Character', fn_index: 0, pitch: 0 },
  { id: 'lumine', name: 'Lumine', region: 'Main Character', fn_index: 5, pitch: 0 },
  { id: 'paimon', name: 'Paimon', region: 'Main Character', fn_index: 10, pitch: 0 },
  { id: 'venti', name: 'Venti', region: 'Mondstadt', fn_index: 15, pitch: 0 },
  { id: 'diluc', name: 'Diluc', region: 'Mondstadt', fn_index: 20, pitch: 0 },
  { id: 'eula', name: 'Eula', region: 'Mondstadt', fn_index: 25, pitch: 0 },
  { id: 'mona', name: 'Mona', region: 'Mondstadt', fn_index: 30, pitch: 0 },
  { id: 'zhongli', name: 'Zhongli', region: 'Liyue', fn_index: 35, pitch: 0 },
  { id: 'hutao', name: 'Hu Tao', region: 'Liyue', fn_index: 40, pitch: 0 },
  { id: 'xiao', name: 'Xiao', region: 'Liyue', fn_index: 45, pitch: 0 },
  { id: 'kazuha', name: 'Kazuha', region: 'Liyue', fn_index: 50, pitch: 0 },
  { id: 'raiden', name: 'Raiden Shogun', region: 'Inazuma', fn_index: 55, pitch: 0 },
  { id: 'yaemiko', name: 'Yae Miko', region: 'Inazuma', fn_index: 60, pitch: 0 },
  { id: 'ayaka', name: 'Kamisato Ayaka', region: 'Inazuma', fn_index: 65, pitch: 0 },
  { id: 'kuki', name: 'Kuki Shinobu', region: 'Inazuma', fn_index: 70, pitch: 0 },
  { id: 'nahida', name: 'Nahida', region: 'Sumeru', fn_index: 75, pitch: 0 },
  { id: 'nilou', name: 'Nilou', region: 'Sumeru', fn_index: 80, pitch: 0 },
  { id: 'wanderer', name: 'Wanderer', region: 'Sumeru', fn_index: 85, pitch: 0 },
  { id: 'kaveh', name: 'Kaveh', region: 'Sumeru', fn_index: 90, pitch: 0 },
  { id: 'furina', name: 'Furina', region: 'Fontaine', fn_index: 95, pitch: 0 },
  { id: 'neuvillette', name: 'Neuvillette', region: 'Fontaine', fn_index: 100, pitch: 0 },
  { id: 'wriothesley', name: 'Wriothesley', region: 'Fontaine', fn_index: 105, pitch: 0 },
  { id: 'navia', name: 'Navia', region: 'Fontaine', fn_index: 110, pitch: 0 }
]

async function quotedAudio(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    const mt = String(q.mtype || '')
    if (/audio|video/i.test(mime) || /audio|ptt|video/.test(mt)) {
      const buf = await q.download()
      if (Buffer.isBuffer(buf) && buf.length > 100) return buf
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download()
    if (Buffer.isBuffer(buf) && buf.length > 100) return buf
  }
  return null
}

const config = {
  name: 'vc',
  alias: ['voicechanger', 'voi'],
  category: 'tools',
  description: 'Voice changer: 25 model ffmpeg + 23 suara anime RVC',
  usage: '.vc <model> (reply audio) | .vc anime <karakter>'
}

async function runRvc(srcBuf, char) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-vc-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const wavPath = path.join(dir, 'audio.wav')
    fs.writeFileSync(inPath, srcBuf)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-ar', '22050', '-ac', '1', wavPath], { timeout: 120000 })
    const wav = fs.readFileSync(wavPath)
    const form = new FormData()
    form.append('files', new Blob([wav], { type: 'audio/wav' }), 'audio.wav')
    const upRes = await axios.post(RVC + '/upload', form, { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const uploadedPath = Array.isArray(upRes.data) ? upRes.data[0] : null
    if (!uploadedPath) throw new Error('Gagal upload ke RVC server')
    const sessionHash = 'rara_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    const joinRes = await axios.post(RVC + '/queue/join', {
      data: ['Upload audio', uploadedPath, null, '', '', char.pitch, 'pm', 0.5, 3, 0, 1, 0.5],
      fn_index: char.fn_index, session_hash: sessionHash
    }, { timeout: 30000, headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, validateStatus: () => true })
    const eventId = joinRes.data?.event_id
    if (!eventId) throw new Error('Gagal join queue RVC')
    let resultUrl = null
    for (let attempt = 0; attempt < 30 && !resultUrl; attempt++) {
      await new Promise((r) => setTimeout(r, 2000))
      const dataRes = await axios.get(RVC + '/queue/data?session_hash=' + sessionHash, { timeout: 15000, responseType: 'text', validateStatus: () => true })
      if (dataRes.status !== 200) continue
      for (const line of String(dataRes.data || '').split('\n')) {
        if (!line.startsWith('data: ')) continue
        try {
          const evt = JSON.parse(line.slice(6))
          if (evt.msg === 'process_completed' && evt.output?.data) {
            const audioData = evt.output.data[1]
            if (audioData?.url) resultUrl = audioData.url
            else if (audioData?.path) resultUrl = RVC + '/file=' + audioData.path
          }
          if (evt.msg === 'process_completed' && !resultUrl && typeof evt.output?.data?.[0] === 'string' && evt.output.data[0].includes('Error')) {
            throw new Error('RVC error: ' + evt.output.data[0].slice(0, 200))
          }
        } catch (e) { if (String(e?.message || '').startsWith('RVC error')) throw e }
      }
    }
    if (!resultUrl) throw new Error('Timeout menunggu RVC (coba lagi)')
    if (!/^https?:\/\//i.test(resultUrl)) resultUrl = RVC + resultUrl
    const res = await axios.get(resultUrl, { timeout: 60000, responseType: 'arraybuffer', validateStatus: () => true })
    if (res.status !== 200) throw new Error('Gagal download hasil RVC')
    const resultWav = path.join(dir, 'result.wav')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(resultWav, Buffer.from(res.data || []))
    await run('ffmpeg', ['-y', '-v', 'error', '-i', resultWav, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil RVC kosong')
    return out
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const input = (args[0] || '').toLowerCase()
  const sub = (args[1] || '').toLowerCase()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (input === 'anime' && (!sub || sub === 'list' || sub === 'menu')) {
    const regions = {}
    for (const c of ANIME_MODELS) { (regions[c.region] = regions[c.region] || []).push(c) }
    const lines = ['🎙️ *Anime Voice — RVC Genshin Impact*', '23 Karakter (AI Voice Conversion, Gratis)', '']
    for (const [region, chars] of Object.entries(regions)) {
      lines.push(`*${region}*`)
      for (const c of chars) lines.push(`  ${c.id} (${c.name})`)
      lines.push('')
    }
    lines.push(`Cara: Reply audio/VN lalu ${p}vc anime <karakter>`)
    lines.push(`Contoh: ${p}vc anime raiden`)
    lines.push('')
    lines.push('Note: RVC butuh 5-15 detik untuk proses')
    return m.reply(lines.join('\n'))
  }
  if (!input || input === 'list' || input === 'menu') {
    const cats = {
      Anime: ['loli', 'shota', 'animegirl', 'animeboy', 'tsundere', 'kawaii', 'yandere', 'villain', 'mascot'],
      Creature: ['demon', 'ghost', 'alien', 'monster', 'robot', 'giant'],
      Fun: ['chipmunk', 'helium', 'baby', 'oldman', 'zombie', 'narrator'],
      Effect: ['phone', 'cave', 'underwater', 'megaphone']
    }
    const lines = [`🎙️ *Voice Changer — ${Object.keys(LOCAL_MODELS).length + ANIME_MODELS.length} Model*`, '', '*LOCAL (ffmpeg — instant)*']
    for (const [cat, keys] of Object.entries(cats)) {
      lines.push(`*${cat}*`)
      for (const k of keys) if (LOCAL_MODELS[k]) lines.push(`  ${k} - ${LOCAL_MODELS[k].desc}`)
      lines.push('')
    }
    lines.push('*ANIME RVC (Genshin Impact — AI)*')
    lines.push(`  Ketik ${p}vc anime list untuk 23 karakter`)
    lines.push('')
    lines.push(`Cara: Reply audio/VN lalu ketik ${p}vc <model>`)
    lines.push(`Contoh: ${p}vc loli | ${p}vc anime raiden`)
    return m.reply(lines.join('\n'))
  }
  if (input === 'anime' && sub) {
    const char = ANIME_MODELS.find((c) => c.id === sub || c.name.toLowerCase() === sub)
    if (!char) return m.reply(`❌ Karakter anime tidak ditemukan: ${sub}\nKetik ${p}vc anime list untuk daftar.`)
    const src = await quotedAudio(m).catch(() => null)
    if (!src) return m.reply(`🎙️ Reply audio/VN yang mau diubah ke suara ${char.name}.`)
    if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
    try {
      const out = await runRvc(src, char)
      await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
      await m.reply(`🎙️ *Voice Changer (RVC)* — ${char.name}`)
    } catch (e) {
      await m.reply(`🎙️ *Voice Changer (RVC)*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
    }
    return
  }
  const model = LOCAL_MODELS[input]
  if (!model) return m.reply(`❌ Model "${input}" tidak ada.\nKetik ${p}vc list untuk daftar model.`)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply(`🎙️ Reply audio/VN yang mau diubah suaranya (model ${input}).`)
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-vc-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', model.filter, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🎙️ *Voice Changer* — ${input} (${model.desc})`)
  } catch (e) {
    await m.reply(`🎙️ *Voice Changer*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['vc', 'voicechanger', 'voi']
handler.help = ['vc <model> (reply audio)']
handler.tags = ['tools']

module.exports = handler