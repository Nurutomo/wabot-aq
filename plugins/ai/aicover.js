/**
 * Hitoshi MD — WhatsApp & Tele Bot
 * Plugin  : AI Cover (ubah suara audio ke model suara AI) — gabungan semua endpoint
 * API     : https://zettai.my.id/api/v1/ai/cover
 *
 * Contoh:  reply audio/vn + .aicover patrick          → cover pakai model patrick
 *          reply audio/vn + .aicover miku 3           → pitch +3
 *          .aicover patrick https://site.com/a.mp3    → pakai link audio
 *          .coverpatrick / .covervillager / .covermiku (reply audio) → shortcut
 *          .covermodels                               → daftar model
 */

// [Fase 6 OTHERS+RTXZY 2026-11-29] Adaptasi HITOSHIMD-V4 plugins/ai/aicover.js (MIT).
// - CJS -> ESM. require('../../lib/hitoshi-compat.cjs') TIDAK dipakai: adapt()
//   di sana memakai ctx runner Hitoshi (shorekeeper/Reply/isCreator), bukan ctx
//   wabot-aq. pickMedia + fileTypeFromBuffer ditulis ulang lokal untuk bentuk
//   m target (lib/wa/normalize.js: m.quoted {mtype, msg, mimetype, download}).
// - file-type target v16.5.4 -> `fromBuffer` (bukan fileTypeFromBuffer v17+).
// - Handler asal handler(m, {sock, text, command, prefix, reply}) dibungkus:
//   sock = raw socket (conn.sock || conn, Baileys 7 native), reply = m.reply,
//   isCreator/isPremium tidak dipakai di dalam handler (limit via handler.limit).
// - Endpoint zettai.my.id LIVE saat verifikasi (GET /models 200 success=true).
//   Key hardcoded di sumber dipertahankan apa adanya (flag hardcoded-key).
// [Migrasi Wave 1 2026-11-30] HITOSHIMD-V4/plugins/ai/aicover.js -> plugins/ai/aicover.js.
// - ESM -> CJS (import -> require, export default -> module.exports).
// - hitoshi-compat.cjs TIDAK dipakai file ini (hanya disebut di komentar Fase 6),
//   jadi tidak ada lib yang ikut pindah.
// - Perintah/alias/output tidak berubah.
const axios = require('axios')
const FormData = require('form-data')
const fileTypePkg = require('file-type')
const { fromBuffer: fileTypeFromBuffer } = fileTypePkg // v16 CJS: fromBuffer

// pickMedia lokal (bentuk m target): quoted tidak punya .isMedia, pakai .mtype + .download
function pickMedia(m) {
  const q = m.quoted
  if (q && q.download) return { mtype: q.mtype || q.type, mime: q.mimetype || q.msg?.mimetype || '', download: q.download, node: q }
  if (m.isMedia && m.download) return { mtype: m.mtype || m.type, mime: m.msg?.mimetype || '', download: m.download, node: m.msg }
  return null
}

// [Audit 2026-12-05] Key ini dibagi semua instalasi (bocor di source publik).
// Set ZETTAI_API_KEY di environment dan rotasi key lama.
const APIKEY = process.env.ZETTAI_API_KEY || 'zet_free100'
const BASE = 'https://zettai.my.id/api/v1/ai/cover'
const SHORTCUT = ['patrick', 'villager', 'miku']
const DEFAULT_MODEL = 'patrick'
const MAX_AUDIO_MB = 16

const http = axios.create({
    timeout: 180000,
    headers: { 'x-api-key': APIKEY },
    validateStatus: () => true
})

const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')


// ── upload audio ke hosting sementara (coba beberapa host sampai berhasil) ──
async function uploadAudio(buffer) {
    const ft = (await fileTypeFromBuffer(buffer).catch(() => null)) || {}
    const ext = ft.ext || 'mp3'
    const contentType = ft.mime || 'audio/mpeg'
    const filename = `audio.${ext}`
    const opt = (form) => ({
        headers: form.getHeaders(),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 60000
    })
    const hosts = [
        ['catbox', async () => {
            const f = new FormData()
            f.append('reqtype', 'fileupload')
            f.append('fileToUpload', buffer, { filename, contentType })
            const r = await axios.post('https://catbox.moe/user/api.php', f, opt(f))
            return String(r.data || '').trim()
        }],
        ['uguu', async () => {
            const f = new FormData()
            f.append('files[]', buffer, { filename, contentType })
            const r = await axios.post('https://uguu.se/upload.php', f, opt(f))
            return r.data?.files?.[0]?.url
        }],
        ['tmpfiles', async () => {
            const f = new FormData()
            f.append('file', buffer, { filename, contentType })
            const r = await axios.post('https://tmpfiles.org/api/v1/upload', f, opt(f))
            return r.data?.data?.url?.replace('tmpfiles.org/', 'tmpfiles.org/dl/')
        }],
        ['qu.ax', async () => {
            const f = new FormData()
            f.append('files[]', buffer, { filename, contentType })
            f.append('expiry', '-1')
            const r = await axios.post('https://qu.ax/upload.php', f, opt(f))
            return r.data?.files?.[0]?.url
        }]
    ]
    const errs = []
    for (const [name, fn] of hosts) {
        try {
            const url = await fn()
            if (isUrl(url)) return url
            errs.push(`${name}: respons kosong`)
        } catch (e) {
            errs.push(`${name}: ${e.response?.status || e.code || e.message}`)
        }
    }
    throw new Error(`Semua hosting upload gagal (${errs.join(', ')})`)
}

// cari URL hasil di respons JSON apa pun bentuknya
function findUrl(obj, depth = 0) {
    if (!obj || depth > 5) return null
    if (typeof obj === 'string') return isUrl(obj) ? obj : null
    if (Array.isArray(obj)) {
        for (const it of obj) { const r = findUrl(it, depth + 1); if (r) return r }
        return null
    }
    if (typeof obj === 'object') {
        for (const k of ['result', 'url', 'output', 'audio', 'data', 'link']) {
            if (k in obj) { const r = findUrl(obj[k], depth + 1); if (r) return r }
        }
        for (const v of Object.values(obj)) { const r = findUrl(v, depth + 1); if (r) return r }
    }
    return null
}

const errText = (d) => {
    if (Buffer.isBuffer(d)) d = d.toString()
    if (typeof d === 'string') return d.slice(0, 300)
    return (d?.message || d?.error || JSON.stringify(d || {})).toString().slice(0, 300)
}

// panggil API cover → { url } atau { buffer }
// urutan percobaan: POST (JSON) → GET; model shortcut pakai /cover/<model> dulu
async function callCover({ audio, model, pitch }) {
    const isShortcut = SHORTCUT.includes(model)
    const q = { apikey: APIKEY }
    const get = (path, params) => () =>
        http.get(`${BASE}${path}`, { params: { ...params, apikey: APIKEY }, responseType: 'arraybuffer' })
    const post = (path, body) => () =>
        http.post(`${BASE}${path}`, body, { params: q, responseType: 'arraybuffer' })

    const attempts = isShortcut
        ? [
            post(`/${model}`, { audio, pitch }),
            get(`/${model}`, { audio, pitch }),
            post('', { audio, model, pitch }),
            get('', { audio, model, pitch, reverb: -1, execType: 'COVER' })
        ]
        : [
            post('', { audio, model, pitch }),
            get('', { audio, model, pitch, reverb: -1, execType: 'COVER' })
        ]

    let lastErr = 'tidak ada respons'
    for (const run of attempts) {
        try {
            const res = await run()
            const buf = Buffer.from(res.data || [])
            const type = String(res.headers?.['content-type'] || '')
            if (res.status >= 400) { lastErr = `API ${res.status}: ${errText(buf)}`; continue }
            if (/^audio\//i.test(type) && buf.length) return { buffer: buf }

            let json
            try { json = JSON.parse(buf.toString()) } catch { lastErr = `Respons tidak dikenali: ${errText(buf)}`; continue }
            if (json?.status === false || json?.success === false || json?.error) { lastErr = errText(json); continue }
            const url = findUrl(json)
            if (url) return { url }
            lastErr = `Hasil tidak ditemukan: ${errText(json)}`
        } catch (e) {
            lastErr = e.code || e.message
        }
    }
    throw new Error(lastErr)
}

async function getModels() {
    const res = await http.get(`${BASE}/models`, { params: { apikey: APIKEY } })
    if (res.status >= 400) throw new Error(`API ${res.status}: ${errText(res.data)}`)
    let d = res.data
    d = d?.result ?? d?.data ?? d?.models ?? d
    if (!Array.isArray(d)) d = Object.values(d || {})
    return d
        .map((x) => (typeof x === 'string' ? x : x?.name || x?.model || x?.id || x?.title))
        .filter(Boolean)
}

let aicoverHandler = async (m, { sock, text, command, prefix, reply }) => {
    const p = prefix || '.'
    const cmd = (command || '').toLowerCase()

    try {
        // ── daftar model ──
        if (cmd === 'covermodels' || cmd === 'listcover') {
            const list = await getModels()
            if (!list.length) return reply('❌ Daftar model kosong.')
            return reply(
                `🎤 *MODEL AI COVER* (${list.length})\n\n` +
                list.map((x, i) => `${i + 1}. ${x}`).join('\n') +
                `\n\n💡 Reply audio + ${p}aicover <model> [pitch]`
            )
        }

        // ── parse argumen: model, pitch, link ──
        let model = cmd.startsWith('cover') && SHORTCUT.includes(cmd.slice(5)) ? cmd.slice(5) : null
        let pitch = 0
        let audioUrl = null
        for (const t of (text || '').split(/\s+/).filter(Boolean)) {
            if (isUrl(t)) audioUrl = t
            else if (/^[+-]?\d{1,2}$/.test(t)) pitch = Math.max(-12, Math.min(12, parseInt(t)))
            else if (!model) model = t.toLowerCase()
        }
        model = model || DEFAULT_MODEL

        // ── sumber audio: link, atau audio/vn yang dikirim/di-reply ──
        if (!audioUrl) {
            const q = m.quoted?.text?.trim()
            if (isUrl(q)) audioUrl = q
        }
        if (!audioUrl) {
            const pm = pickMedia(m)
            if (!pm || !['audioMessage', 'videoMessage', 'documentMessage'].includes(pm.mtype)) {
                return reply(
                    `🎤 *AI COVER*\n\n` +
                    `Reply audio/vn lalu ketik:\n` +
                    `${p}aicover <model> [pitch]\n` +
                    `${p}aicover patrick https://link-audio.mp3\n\n` +
                    `Shortcut: ${SHORTCUT.map((s) => p + 'cover' + s).join(', ')}\n` +
                    `Daftar model: ${p}covermodels\n` +
                    `Pitch: -12 sampai 12 (default 0)`
                )
            }
            const buf = await pm.download()
            if (!Buffer.isBuffer(buf) || !buf.length) return reply('❌ Gagal mengunduh audio. Kirim ulang.')
            if (buf.length > MAX_AUDIO_MB * 1024 * 1024) return reply(`❌ Audio terlalu besar (maks ${MAX_AUDIO_MB}MB).`)
            await reply('⏳ Mengunggah audio...')
            audioUrl = await uploadAudio(buf)
        }

        await reply(`🎙️ Memproses cover *${model}* (pitch ${pitch})...\nTunggu sebentar, bisa sampai beberapa menit.`)

        const out = await callCover({ audio: audioUrl, model, pitch })
        let audio = out.buffer
        if (!audio) {
            const dl = await axios.get(out.url, { responseType: 'arraybuffer', timeout: 120000 })
            audio = Buffer.from(dl.data)
        }
        if (!audio?.length) throw new Error('Audio hasil kosong')

        await sock.sendMessage(m.chat, { audio, mimetype: 'audio/mpeg', ptt: false }, { quoted: m })
    } catch (e) {
        return reply(`❌ Gagal: ${e?.message || e}`)
    }
}

// Wrapper wabot-aq: ctx dispatcher = {conn (LegacyClient), text (argumen saja),
// command, usedPrefix, ...}; sock mentah dipakai supaya sendMessage Baileys-style
// + react jalan native. Role/limit ditangani dispatcher via handler.owner/limit.
let handler = async (m, ctx = {}) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aic': 'aicover', 'cove': 'covermodels', 'cvr': 'coverpatrick', 'cvrm': 'covermiku', 'cvrv': 'covervillager', 'ler': 'listcover' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = (ctx.conn && ctx.conn.sock) || ctx.conn
  const reply = (t) => m.reply(t)
  return aicoverHandler(m, {
    sock,
    text: ctx.text ?? '',
    command: ctx.command || 'aicover',
    prefix: ctx.usedPrefix || '.',
    reply,
  })
}
handler.command = ['aicover', 'cover', 'covermodels', 'listcover', ...SHORTCUT.map((s) => 'cover' + s), 'aic', 'cove', 'ler', 'cvr', 'cvrv', 'cvrm']
handler.help = ['aicover <model> [pitch]', 'covermodels', ...SHORTCUT.map((s) => 'cover' + s)]
handler.tags = ['ai']
handler.limit = true

module.exports = handler
