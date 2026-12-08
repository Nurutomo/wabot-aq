// Migrated from plugins-foreign/rara-rewrite/rara-group-auto.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-auto.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-auto.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/auto*.js + plugins/smart/smartreply.js
// Rara-AI): pengirim otomatis berkala di grup — challenge, doa, fakta, hadits,
// horoskop, joke, pertanyaan, roast, tips — plus autocompress, automute,
// autochatsummary, autotranslate, smartreply, autoreaction. Ditulis ulang dari
// nol; bank konten ditulis sendiri (bukan salinan daftar Rara).
// BATASAN: pengiriman berkala memakai timer in-memory yang dibuat saat admin
// menyalakan fitur (timer hilang bila bot restart — nyalakan ulang); auto-
// translate / smart-reply / auto-reaction / auto-compress / auto-summary
// butuh hook pesan yang tidak tersedia untuk plugin asing, jadi file ini
// menyediakan pengaturan + subcommand `now`/`test` yang langsung bekerja.
// Autotranslate `test` memakai endpoint Google Translate gratis tanpa key.
// Autochatsummary `now [teks]` memakai ringkasan ekstraktif lokal.
// Klaster: 222, 276, 280, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356,
// 357 (357 autoreaction digabung ke 276 — perintah yang sama), 358, 359.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STORE = path.join(os.tmpdir(), 'rara-group-auto.json')
const COMMANDS = ['autochallenge', 'autodoa', 'autofact', 'autohadith', 'autohoroscope', 'autojoke', 'autoquestion', 'autoroast', 'autotips', 'autocompress', 'automute', 'autochatsummary', 'autotranslate', 'atranslate', 'autotr', 'smartreply', 'smartreplyfuture', 'autoreactionemoji', 'autoreaction']

const BANKS = {
  autochallenge: [
    'Tantangan: sebut 3 makanan favoritmu tanpa mikir lama!',
    'Tantangan: kirim emoji yang paling menggambarkan mood kamu hari ini!',
    'Tantangan: tebak — siapa member yang paling cepat balas chat di grup ini?',
    'Tantangan: tulis 1 kalimat dengan huruf awal namamu!',
    'Tantangan: sebut 1 hal yang kamu syukuri hari ini!',
    'Tantangan truth: apa hal paling random yang pernah kamu lakukan?',
    'Tantangan: kirim foto terakhir di galerimu (yang sopan ya)!',
    'Tantangan: siapa yang bisa menebak umur admin grup ini?',
  ],
  autodoa: [
    'Ya Allah, mudahkanlah urusan kami hari ini dan berkahilah setiap langkah kami.',
    'Ya Allah, berikanlah kami kesehatan, rezeki yang halal, dan hati yang tenang.',
    'Ya Allah, jadikanlah hari ini lebih baik dari kemarin, dan esok lebih baik dari hari ini.',
    'Ya Allah, lindungilah keluarga kami di mana pun mereka berada.',
    'Ya Allah, lapangkanlah hati kami dan jauhkan kami dari prasangka buruk.',
  ],
  autofact: [
    'Fakta: madu murni tidak pernah basi — madu berusia 3.000 tahun pernah ditemukan masih layak makan.',
    'Fakta: gurita punya 3 jantung dan darahnya berwarna biru.',
    'Fakta: pisang secara botani termasuk buah beri, sedangkan stroberi bukan.',
    'Fakta: suara bebek tidak menghasilkan gema yang mudah didengar karena frekuensinya.',
    'Fakta: otak manusia menghasilkan listrik sekitar 20 watt — cukup untuk menyalakan lampu kecil.',
    'Fakta: Indonesia adalah negara kepulauan terbesar di dunia dengan lebih dari 17.000 pulau.',
    'Fakta: kucing menghabiskan sekitar 70% hidupnya untuk tidur.',
    'Fakta: air panas bisa membeku lebih cepat daripada air dingin dalam kondisi tertentu (efek Mpemba).',
  ],
  autohadith: [
    'Hadits: "Kebersihan itu sebagian dari iman." (HR. Muslim)',
    'Hadits: "Sebaik-baik kalian adalah yang paling baik akhlaknya." (HR. Bukhari-Muslim)',
    'Hadits: "Barangsiapa beriman kepada Allah dan hari akhir, hendaklah ia berkata baik atau diam." (HR. Bukhari-Muslim)',
    'Hadits: "Tidak beriman salah seorang dari kalian hingga ia mencintai saudaranya sebagaimana ia mencintai dirinya sendiri." (HR. Bukhari-Muslim)',
    'Hadits: "Sesungguhnya Allah itu Maha Lembut dan menyukai kelembutan dalam segala hal." (HR. Bukhari-Muslim)',
    'Hadits: "Orang mukmin yang paling sempurna imannya adalah yang paling baik akhlaknya." (HR. Tirmidzi)',
  ],
  autohoroscope: [
    'Zodiak hari ini: energi kamu sedang bagus — waktu yang tepat untuk memulai hal yang lama tertunda.',
    'Zodiak hari ini: jangan terburu-buru mengambil keputusan, dengarkan dulu semua pihak.',
    'Zodiak hari ini: ada kabar baik dari arah yang tidak terduga. Tetap tenang dan bersyukur.',
    'Zodiak hari ini: fokus pada satu hal saja, jangan kerjakan semuanya sekaligus.',
    'Zodiak hari ini: waktunya istirahat — tubuhmu butuh jeda, bukan dipaksa terus.',
    'Zodiak hari ini: keberuntungan kecil menanti di hal-hal sederhana. Perhatikan sekelilingmu.',
  ],
  autojoke: [
    'Kenapa programmer tidak suka alam? Karena di sana terlalu banyak bug.',
    'Apa bedanya kamu sama WiFi? WiFi kalau jauh sinyalnya hilang, kamu kalau jauh malah makin dikangenin.',
    'Kenapa matematika benci hujan? Karena banyak soal yang belum terjawab.',
    'Saya tanya ke tukang parkir: "Bang, di sini aman?" Dia jawab: "Aman, yang penting jangan lupa bayar."',
    'Kenapa kucing tidak pernah ikut ujian? Karena dia selalu "meong"hindar.',
    'Hidup itu seperti kopi: pahit di awal, manis kalau sudah terbiasa.',
  ],
  autoquestion: [
    'Pertanyaan seru: kalau bisa makan malam bareng tokoh siapa pun, kamu pilih siapa dan kenapa?',
    'Pertanyaan seru: apa skill paling random yang kamu kuasai?',
    'Pertanyaan seru: kalau diberi 1 miliar tapi harus pindah kota, kamu mau pindah ke mana?',
    'Pertanyaan seru: lagu apa yang langsung mengubah mood kamu?',
    'Pertanyaan seru: apa kenangan masa kecil yang paling kamu ingat sampai sekarang?',
    'Pertanyaan seru: kalau kamu bisa punya kekuatan super 1 hari, kamu mau apa?',
    'Pertanyaan seru: makanan apa yang menurutmu overrated?',
  ],
  autoroast: [
    'Roast ringan: ada member yang ketiknya cepat banget... sayang isinya cuma "wkwk".',
    'Roast ringan: grup ini aktifnya pas tengah malam — paginya pada pura-pura sibuk.',
    'Roast ringan: ada yang tiap hari bilang mau tidur cepat, tapi online-nya paling malam.',
    'Roast ringan: member yang paling sering "nyimak" tapi tidak pernah balas, kami lihat kamu.',
    'Roast ringan: ada yang galerinya penuh screenshot, tapi tidak pernah ada yang dibagikan.',
  ],
  autotips: [
    'Tips: minum air putih sebelum makan bisa membantu mengontrol porsi.',
    'Tips: simpan kata sandi yang berbeda untuk tiap akun penting, dan aktifkan verifikasi dua langkah.',
    'Tips: istirahat 5 menit tiap 25 menit kerja membantu fokus tetap tajam.',
    'Tips: sebelum belanja online, cek dulu ulasan toko dan bandingkan harga di dua tempat.',
    'Tips: biasakan mencadangkan foto penting ke penyimpanan kedua.',
    'Tips: tidur cukup 7–8 jam lebih berpengaruh ke mood daripada kopi pagi.',
  ],
}
const AUTO_FEATURES = Object.keys(BANKS)

function defaults() {
  const d = { autocompress: { on: false, maxWidth: 1280, quality: 80 }, automute: { on: false, schedules: [] }, autochatsummary: { on: false, intervalHours: 6, maxSentences: 5 }, autotranslate: { on: false, lang: 'id' }, smartreply: { on: false }, autoreaction: { on: false } }
  for (const f of AUTO_FEATURES) d[f] = { on: false, minutes: 60 }
  return d
}
function loadAll() { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')) } catch { return {} } }
function saveAll(s) { try { fs.writeFileSync(STORE, JSON.stringify(s, null, 2), { mode: 0o600 }) } catch {} }
function getChat(chat) {
  const all = loadAll()
  if (!all[chat]) { all[chat] = defaults(); saveAll(all) }
  return all[chat]
}
function setChat(chat, cfg) { const all = loadAll(); all[chat] = cfg; saveAll(all) }
function onOff(v) { return v ? '✅ ON' : '❌ OFF' }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const timers = new Map() // `${chat}:${feature}` -> interval
function armTimer(chat, feature, sock, minutes) {
  const key = `${chat}:${feature}`
  if (timers.has(key)) clearInterval(timers.get(key))
  const t = setInterval(async () => {
    try {
      const cfg = getChat(chat)[feature]
      if (!cfg?.on) { clearInterval(t); timers.delete(key); return }
      const s = sock || null
      if (s?.sendMessage) await s.sendMessage(chat, { text: `📌 ${feature}\n\n${pick(BANKS[feature])}` })
    } catch {}
  }, Math.max(1, minutes) * 60000)
  if (typeof t.unref === 'function') t.unref()
  timers.set(key, t)
}
function disarmTimer(chat, feature) {
  const key = `${chat}:${feature}`
  if (timers.has(key)) { clearInterval(timers.get(key)); timers.delete(key) }
}

// --- automute: pemeriksa jadwal tiap menit (satu interval global) ---
let muteChecker = null
function parseHHMM(s) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(s || '').trim())
  return m ? { h: +m[1], m: +m[2] } : null
}
function inWindow(now, start, end) {
  const t = now.getHours() * 60 + now.getMinutes()
  const a = start.h * 60 + start.m, b = end.h * 60 + end.m
  return a <= b ? (t >= a && t < b) : (t >= a || t < b)
}
function startMuteChecker(sock) {
  if (muteChecker) return
  muteChecker = setInterval(async () => {
    try {
      const all = loadAll()
      for (const [chat, cfg] of Object.entries(all)) {
        const am = cfg.automute
        if (!am?.on || !am.schedules?.length) continue
        const now = new Date()
        const muted = am.schedules.some((s) => inWindow(now, parseHHMM(s.start), parseHHMM(s.end)))
        const want = muted ? 'announcement' : 'not_announcement'
        if (am.lastState === want) continue
        if (!sock?.groupSettingUpdate) continue
        await sock.groupSettingUpdate(chat, want)
        am.lastState = want; setChat(chat, cfg)
      }
    } catch {}
  }, 60000)
  if (typeof muteChecker.unref === 'function') muteChecker.unref()
}

function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  return { command, text: text.trim(), args: text.trim().split(/\s+/).filter(Boolean) }
}
const isAdminLike = (m, ctx) => !!(m.isAdmin || ctx.isAdmin || m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)
const isOwnerLike = (m, ctx) => !!(m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)

async function translateFree(text, target) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(target) + '&dt=t&q=' + encodeURIComponent(text)
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (res.status === 429 || res.status === 402) { await sleep(1500 * (attempt + 1)); continue }
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    const out = (data?.[0] || []).map((x) => x?.[0]).filter(Boolean).join('')
    if (!out) throw new Error('terjemahan kosong')
    return { text: out, src: data?.[2] || 'auto' }
  }
  throw new Error('limit terjemahan (429) — coba lagi nanti')
}

function summarize(text, maxSentences) {
  const sentences = String(text).match(/[^.!?\n]+[.!?]?/g)?.map((s) => s.trim()).filter((s) => s.length > 10) || []
  if (!sentences.length) return ''
  const freq = {}
  for (const s of sentences) for (const w of s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/)) if (w.length > 3) freq[w] = (freq[w] || 0) + 1
  const scored = sentences.map((s, i) => ({ s, i, score: s.toLowerCase().split(/\s+/).reduce((a, w) => a + (freq[w] || 0), 0) }))
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, Math.max(1, maxSentences)).sort((a, b) => a.i - b.i).map((x) => '• ' + x.s).join('\n')
}

const AUTO_USAGE = 'on [menit] | off | status | now — kirim konten otomatis tiap interval'
async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'atr': 'atranslate', 'aute': 'automute', 'smar': 'smartreply', 'smr': 'smartreplyfuture', 'tc': 'autochallenge', 'tch': 'autochatsummary', 'tcm': 'autocompress', 'td': 'autodoa', 'tfc': 'autofact', 'thd': 'autohadith', 'thrs': 'autohoroscope', 'tjk': 'autojoke', 'tq': 'autoquestion', 'trc': 'autoreactionemoji', 'trct': 'autoreaction', 'trs': 'autoroast', 'ttps': 'autotips', 'ttrn': 'autotranslate' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command === 'atranslate' || command === 'autotr' ? 'autotranslate' : command === 'smartreplyfuture' ? 'smartreply' : command
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')

    // ---- smartreply: owner only, semua chat ----
    if (cmd === 'smartreply') {
      if (!isOwnerLike(m, ctx)) { await m.reply('Perintah ini khusus owner.'); return }
      const cfg = getChat(m.chat)
      if (!sub || sub === 'status') { await m.reply(`Smart reply AI: ${onOff(cfg.smartreply.on)}\n\n.smartreply on|off\n\nCatatan: balasan otomatis butuh hook pesan dispatcher; pengaturan ini tersimpan dan siap dipakai bila dihubungkan.`); return }
      if (sub === 'on' || sub === 'off') { cfg.smartreply.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Smart reply ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`); return }
      await m.reply('.smartreply on|off|status')
      return
    }

    if (!m.isGroup) { await m.reply('Perintah ini hanya bisa dipakai di grup.'); return }
    if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
    const cfg = getChat(m.chat)

    // ---- fitur auto-poster berkala ----
    if (AUTO_FEATURES.includes(cmd)) {
      if (!sub || sub === 'status') {
        await m.reply(`${cmd}: ${onOff(cfg[cmd].on)}${cfg[cmd].on ? ` (tiap ${cfg[cmd].minutes} menit)` : ''}\n\n.${cmd} ${AUTO_USAGE}`)
        return
      }
      if (sub === 'on') {
        const mins = parseInt(args[1], 10)
        cfg[cmd].on = true
        if (mins && mins >= 1 && mins <= 1440) cfg[cmd].minutes = mins
        setChat(m.chat, cfg)
        armTimer(m.chat, cmd, sock, cfg[cmd].minutes)
        await m.reply(`${cmd} DIAKTIFKAN ✅ — kirim otomatis tiap ${cfg[cmd].minutes} menit.\n(Catatan: timer berjalan selama bot hidup; bila bot restart, nyalakan ulang.)`)
        return
      }
      if (sub === 'off') { cfg[cmd].on = false; setChat(m.chat, cfg); disarmTimer(m.chat, cmd); await m.reply(`${cmd} DIMATIKAN ❌.`); return }
      if (sub === 'now') { await m.reply(`📌 ${cmd}\n\n${pick(BANKS[cmd])}`); return }
      await m.reply(`.${cmd} ${AUTO_USAGE}`)
      return
    }

    // ---- autoreaction ----
    if (cmd === 'autoreaction' || cmd === 'autoreactionemoji') {
      if (!sub || sub === 'status') { await m.reply(`Auto reaction: ${onOff(cfg.autoreaction.on)}\n\n.autoreaction on|off|status\n\nCatatan: memberi reaksi otomatis butuh hook pesan dispatcher; pengaturan ini tersimpan dan siap dipakai bila dihubungkan.`); return }
      if (sub === 'on' || sub === 'off') { cfg.autoreaction.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Auto reaction ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`); return }
      await m.reply('.autoreaction on|off|status')
      return
    }

    // ---- autocompress ----
    if (cmd === 'autocompress') {
      if (!sub || sub === 'status') { await m.reply(`Auto compress gambar: ${onOff(cfg.autocompress.on)} (maks ${cfg.autocompress.maxWidth}px, kualitas ${cfg.autocompress.quality}%)\n\n.autocompress on|off|status\n.autocompress set <lebar-maks> <kualitas 1-100>\n\nCatatan: kompresi otomatis butuh hook pesan dispatcher; pengaturan ini tersimpan dan siap dipakai bila dihubungkan.`); return }
      if (sub === 'on' || sub === 'off') { cfg.autocompress.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Auto compress ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`); return }
      if (sub === 'set') {
        const w = parseInt(args[1], 10), q = parseInt(args[2], 10)
        if (!w || w < 100 || w > 4096 || !q || q < 1 || q > 100) { await m.reply('Contoh: .autocompress set 1280 80'); return }
        cfg.autocompress.maxWidth = w; cfg.autocompress.quality = q; setChat(m.chat, cfg)
        await m.reply(`Auto compress diatur: maks ${w}px, kualitas ${q}%.`)
        return
      }
      await m.reply('.autocompress on|off|status|set <lebar> <kualitas>')
      return
    }

    // ---- automute ----
    if (cmd === 'automute') {
      if (!sub || sub === 'status') {
        const list = cfg.automute.schedules.map((s, i) => `${i + 1}. ${s.start}–${s.end}`).join('\n') || '(belum ada jadwal)'
        await m.reply(`Auto mute grup: ${onOff(cfg.automute.on)}\nJadwal:\n${list}\n\n.automute on|off|status\n.automute set <mulai JJ:MM> <selesai JJ:MM>\n.automute list — (sama dengan status)\n\nSaat jadwal aktif bot menutup grup (hanya admin bisa chat), di luar jadwal dibuka lagi. Bot harus admin grup.`)
        return
      }
      if (sub === 'on' || sub === 'off') {
        cfg.automute.on = sub === 'on'; setChat(m.chat, cfg)
        if (cfg.automute.on) startMuteChecker(sock)
        await m.reply(`Auto mute ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}${sub === 'on' && !cfg.automute.schedules.length ? ' — belum ada jadwal, atur dulu dengan .automute set 23:00 06:00' : ''}.`)
        return
      }
      if (sub === 'set') {
        const a = parseHHMM(args[1]), b = parseHHMM(args[2])
        if (!a || !b) { await m.reply('Contoh: .automute set 23:00 06:00'); return }
        cfg.automute.schedules = [{ start: args[1], end: args[2] }]
        setChat(m.chat, cfg)
        if (cfg.automute.on) startMuteChecker(sock)
        await m.reply(`Jadwal auto mute diatur: ${args[1]}–${args[2]} setiap hari.${cfg.automute.on ? '' : ' (automute masih OFF — nyalakan dengan .automute on)'}`)
        return
      }
      if (sub === 'list') { await handler(m, { ...ctx, text: 'status', command }); return }
      await m.reply('.automute on|off|status|set <mulai> <selesai>')
      return
    }

    // ---- autochatsummary ----
    if (cmd === 'autochatsummary') {
      if (!sub || sub === 'status') { await m.reply(`Auto chat summary: ${onOff(cfg.autochatsummary.on)} (tiap ${cfg.autochatsummary.intervalHours} jam, maks ${cfg.autochatsummary.maxSentences} kalimat)\n\n.autochatsummary on|off|status\n.autochatsummary set <interval jam>\n.autochatsummary setmax <jumlah kalimat>\n.autochatsummary now [teks] — ringkas teks yang diberikan (ringkasan ekstraktif lokal, tanpa AI)`); return }
      if (sub === 'on' || sub === 'off') { cfg.autochatsummary.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Auto chat summary ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.\nCatatan: ringkasan berkala butuh log pesan grup; saat ini ringkasan bisa dibuat lewat .autochatsummary now <teks>.`); return }
      if (sub === 'set') {
        const h = parseInt(args[1], 10)
        if (!h || h < 1 || h > 72) { await m.reply('Contoh: .autochatsummary set 6 (1–72 jam)'); return }
        cfg.autochatsummary.intervalHours = h; setChat(m.chat, cfg)
        await m.reply(`Interval auto summary diubah jadi tiap ${h} jam.`)
        return
      }
      if (sub === 'setmax') {
        const n = parseInt(args[1], 10)
        if (!n || n < 1 || n > 15) { await m.reply('Contoh: .autochatsummary setmax 5 (1–15)'); return }
        cfg.autochatsummary.maxSentences = n; setChat(m.chat, cfg)
        await m.reply(`Maksimal kalimat ringkasan diubah jadi ${n}.`)
        return
      }
      if (sub === 'now') {
        if (!rest) { await m.reply('Contoh: .autochatsummary now <teks panjang yang mau diringkas>'); return }
        const out = summarize(rest, cfg.autochatsummary.maxSentences)
        await m.reply(`📝 Ringkasan:\n${out || '(teks terlalu pendek untuk diringkas)'}`)
        return
      }
      await m.reply('.autochatsummary on|off|status|set <jam>|setmax <n>|now [teks]')
      return
    }

    // ---- autotranslate ----
    if (cmd === 'autotranslate') {
      if (!sub || sub === 'status') { await m.reply(`Auto translate: ${onOff(cfg.autotranslate.on)} (bahasa tujuan: ${cfg.autotranslate.lang})\n\n.autotranslate on|off|status\n.autotranslate lang <kode: id/en/ar/...>\n.autotranslate test <teks> — terjemahkan teks sekarang\n\nCatatan: terjemahan otomatis butuh hook pesan dispatcher; pengaturan ini tersimpan dan siap dipakai bila dihubungkan.`); return }
      if (sub === 'on' || sub === 'off') { cfg.autotranslate.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Auto translate ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'} (tujuan: ${cfg.autotranslate.lang}).`); return }
      if (sub === 'lang') {
        const lang = (args[1] || '').toLowerCase()
        if (!/^[a-z]{2,3}(-[a-z]{2})?$/.test(lang)) { await m.reply('Contoh: .autotranslate lang en'); return }
        cfg.autotranslate.lang = lang; setChat(m.chat, cfg)
        await m.reply(`Bahasa tujuan auto translate diubah jadi ${lang}.`)
        return
      }
      if (sub === 'test') {
        if (!rest) { await m.reply('Contoh: .autotranslate test hello world'); return }
        const r = await translateFree(rest, cfg.autotranslate.lang)
        await m.reply(`🌐 Terjemahan (${r.src} → ${cfg.autotranslate.lang}):\n${r.text}`)
        return
      }
      await m.reply('.autotranslate on|off|status|lang <kode>|test <teks>')
      return
    }

    await m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'autochallenge',
  alias: [...COMMANDS.slice(1), 'tc', 'td', 'tfc', 'thd', 'thrs', 'tjk', 'tq', 'trs', 'ttps', 'tcm', 'aute', 'tch', 'ttrn', 'atr', 'smar', 'smr', 'trc', 'trct'],
  category: 'group',
  description: 'Fitur otomatis grup: pengirim berkala (challenge/doa/fakta/hadits/horoskop/joke/pertanyaan/roast/tips), autocompress, automute, auto summary, auto translate, smart reply, auto reaction',
  usage: '.autochallenge/.autodoa/... on [menit]|off|status|now — lihat tiap fitur',
}
handler.command = [...COMMANDS, "atr", "aute", "smar", "smr", "tc", "tch", "tcm", "td", "tfc", "thd", "thrs", "tjk", "tq", "trc", "trct", "trs", "ttps", "ttrn"]
handler.help = ['autochallenge on [menit]|off|status|now', 'autodoa on [menit]|off|status|now', 'autofact on [menit]|off|status|now', 'autohadith on [menit]|off|status|now', 'autohoroscope on [menit]|off|status|now', 'autojoke on [menit]|off|status|now', 'autoquestion on [menit]|off|status|now', 'autoroast on [menit]|off|status|now', 'autotips on [menit]|off|status|now', 'autocompress on|off|status|set <lebar> <kualitas>', 'automute on|off|status|set <mulai> <selesai>', 'autochatsummary on|off|status|set <jam>|now [teks]', 'autotranslate on|off|status|lang <kode>|test <teks>', 'smartreply on|off (owner)', 'autoreaction on|off|status']
handler.tags = ['group']
handler.group = true

module.exports = handler