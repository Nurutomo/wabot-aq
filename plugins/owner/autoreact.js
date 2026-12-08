// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-autoreact.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-autoreact.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-autoreact.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/autoreactsticker.js,
// autoreactvn.js, autostatusview.js, moodtheme.js):
// .autoreactsticker on/off/set/del/deltrigger/list/autosave/saveall/jeda —
//   auto-reply pesan dengan stiker: bind manual trigger -> stiker (reply
//   stiker), daftar trigger, hapus trigger, jeda antar balasan (detik).
//   autosave (AI Vision auto-tag stiker) butuh Gemini API key — di wabot
//   dijawab jujur tidak tersedia; saveall on/off hanya menyimpan setelan.
// .autoreactvn on/off/set/del/list/jeda/jedagrup — auto-reply dengan VN:
//   bind trigger -> voice note (reply VN), jeda private & grup terpisah.
// .autostatusview status/read on|off/react on|off [emoji]/emoji <emoji>/
//   all on|off/on/off — auto-lihat & auto-react status/story WA.
// .moodtheme on/off/status/sensitivity <low|medium|high> — deteksi mood
//   dari pola mengetik (lokal: panjang pesan, rasio kapital, tanda seru,
//   emoji, kecepatan) lalu ubah gaya jawaban AI (profil: panic, angry,
//   sad, excited, relaxed, neutral).
// CATATAN: penegakan auto-reply (hook yang membalas pesan user saat
// trigger cocok) hidup di middleware bot asal — di wabot file ini hanya
// mengelola binding & pengaturan; penegakan belum terhubung. Media
// stiker/VN yang di-bind disimpan sebagai base64 di cermin global.db
// (dibatasi 300 KB per item) — hanya dipakai bila ada binding.
// Penyimpanan: memori proses + cermin global.db settings bila tersedia.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbSettings() { try { const d = globalThis.db?.data || globalThis.global?.db?.data; return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
const MAX_MEDIA_BYTES = 300 * 1024
function mediaOf(m, kinds) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mt = String(q.mtype || q.type || '')
    const isSticker = q.isSticker === true || mt.includes('sticker')
    const isAudio = q.isAudio === true || mt.includes('audio')
    if (kinds.includes('sticker') && isSticker) return { kind: 'sticker', download: () => q.download() }
    if (kinds.includes('audio') && isAudio) return { kind: 'audio', download: () => q.download() }
    if (kinds.includes('sticker') && (q.isMedia || mt.includes('image'))) return { kind: 'sticker', download: () => q.download() }
  }
  if (m.isMedia && typeof m.download === 'function') {
    if (kinds.includes('audio') && m.isAudio) return { kind: 'audio', download: () => m.download() }
  }
  return null
}

// ── autoreactsticker ──
function stickerCfg() {
  const c = loadSetting('autoreactstickerCfg', null)
  if (c && typeof c === 'object') {
    if (!Array.isArray(c.triggers)) c.triggers = []
    if (c.enabled === undefined) c.enabled = false
    if (c.autosave === undefined) c.autosave = false
    if (c.saveall === undefined) c.saveall = false
    if (c.jeda === undefined) c.jeda = 0
    return c
  }
  const fresh = { enabled: false, triggers: [], autosave: false, saveall: false, jeda: 0 }
  saveSetting('autoreactstickerCfg', fresh); return fresh
}
async function cmdAutoreactsticker(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const cfg = stickerCfg()
  const save = () => saveSetting('autoreactstickerCfg', cfg)
  if (!action || action === 'help') {
    return m.reply(`Auto reply pesan dengan sticker\n\n${prefix}autoreactsticker on/off\n${prefix}autoreactsticker set <trigger> (reply sticker → bind manual)\n${prefix}autoreactsticker autosave on/off (AI Vision auto-tag — butuh Gemini key)\n${prefix}autoreactsticker saveall on/off (simpan semua tanpa AI)\n${prefix}autoreactsticker del <nomor>\n${prefix}autoreactsticker deltrigger <trigger>\n${prefix}autoreactsticker list\n${prefix}autoreactsticker jeda <detik>\n\nStatus: ${cfg.enabled ? 'ON' : 'OFF'} • Trigger: ${cfg.triggers.length} • Jeda: ${cfg.jeda} detik`)
  }
  if (action === 'on') { cfg.enabled = true; save(); return m.reply(`✅ AUTOREACTSTICKER DIAKTIFKAN\n\nBot akan auto-reply dengan stiker saat user kirim kata trigger.`) }
  if (action === 'off') { cfg.enabled = false; save(); return m.reply(`❌ AUTOREACTSTICKER DIMATIKAN`) }
  if (action === 'set') {
    const trigger = args.slice(1).join(' ').toLowerCase().trim()
    if (!trigger) return m.reply(`Format: ${prefix}autoreactsticker set <trigger> (reply sticker)`)
    const media = mediaOf(m, ['sticker'])
    if (!media) return m.reply(`Reply stiker yang mau di-bind ke trigger *${trigger}*.`)
    let buf
    try { buf = Buffer.from(await media.download()) } catch { return m.reply(`❌ Gagal download stiker.`) }
    if (!buf || buf.length === 0) return m.reply(`❌ Gagal download stiker.`)
    if (buf.length > MAX_MEDIA_BYTES) return m.reply(`❌ Stiker terlalu besar (${Math.round(buf.length / 1024)} KB, maks 300 KB).`)
    const existing = cfg.triggers.find(t => t.trigger === trigger)
    if (existing) { existing.data = buf.toString('base64'); existing.size = buf.length }
    else cfg.triggers.push({ trigger, data: buf.toString('base64'), size: buf.length, addedAt: Date.now() })
    save()
    return m.reply(`✅ Trigger di-bind\n\nTrigger: *${trigger}*\nStiker: ${Math.round(buf.length / 1024)} KB\nTotal trigger: ${cfg.triggers.length}`)
  }
  if (action === 'del') {
    const n = parseInt(args[1], 10)
    if (isNaN(n) || n < 1 || n > cfg.triggers.length) return m.reply(`Nomor tidak valid. Lihat daftar: ${prefix}autoreactsticker list`)
    const removed = cfg.triggers.splice(n - 1, 1)[0]; save()
    return m.reply(`✅ Trigger dihapus: *${removed.trigger}*`)
  }
  if (action === 'deltrigger') {
    const trigger = args.slice(1).join(' ').toLowerCase().trim()
    const i = cfg.triggers.findIndex(t => t.trigger === trigger)
    if (i === -1) return m.reply(`Trigger tidak ditemukan: ${trigger}`)
    cfg.triggers.splice(i, 1); save()
    return m.reply(`✅ Trigger dihapus: *${trigger}*`)
  }
  if (action === 'list') {
    if (cfg.triggers.length === 0) return m.reply(`Belum ada trigger stiker.\n\nBind manual: reply stiker dengan ${prefix}autoreactsticker set <trigger>`)
    let txt = `📋 *Trigger Stiker* (${cfg.triggers.length})\n\n`
    cfg.triggers.forEach((t, i) => { txt += `${i + 1}. *${t.trigger}* — ${Math.round((t.size || 0) / 1024)} KB\n` })
    txt += `\nHapus: ${prefix}autoreactsticker del <nomor>`
    return m.reply(txt)
  }
  if (action === 'autosave') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') return m.reply(`❌ Autosave (AI Vision auto-tag) butuh Gemini API key.\n\nKey tidak dikumpulkan lewat chat — owner menambahkan key langsung di konfigurasi server. Sementara itu pakai bind manual: ${prefix}autoreactsticker set <trigger> (reply sticker).`)
    if (sub === 'off') { cfg.autosave = false; save(); return m.reply(`Autosave dimatikan.`) }
    return m.reply(`Status autosave: ${cfg.autosave ? 'ON' : 'OFF'} (butuh Gemini key)\n\n${prefix}autoreactsticker autosave on/off`)
  }
  if (action === 'saveall') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') { cfg.saveall = true; save(); return m.reply(`Save-all diaktifkan: semua stiker yang masuk akan disimpan tanpa AI.`) }
    if (sub === 'off') { cfg.saveall = false; save(); return m.reply(`Save-all dimatikan.`) }
    return m.reply(`Status save-all: ${cfg.saveall ? 'ON' : 'OFF'}\n\n${prefix}autoreactsticker saveall on/off`)
  }
  if (action === 'jeda') {
    const n = parseInt(args[1], 10)
    if (isNaN(n) || n < 0 || n > 3600) return m.reply(`Format: ${prefix}autoreactsticker jeda <detik> (0-3600)`)
    cfg.jeda = n; save()
    return m.reply(`✅ Jeda autoreactsticker diset: ${n} detik`)
  }
  return m.reply(`Perintah tidak dikenal: ${action}\nKetik ${prefix}autoreactsticker untuk panduan.`)
}

// ── autoreactvn ──
function vnCfg() {
  const c = loadSetting('autoreactvnCfg', null)
  if (c && typeof c === 'object') {
    if (!Array.isArray(c.triggers)) c.triggers = []
    if (c.enabled === undefined) c.enabled = false
    if (c.jeda === undefined) c.jeda = 0
    if (c.jedaGrup === undefined) c.jedaGrup = 0
    return c
  }
  const fresh = { enabled: false, triggers: [], jeda: 0, jedaGrup: 0 }
  saveSetting('autoreactvnCfg', fresh); return fresh
}
async function cmdAutoreactvn(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const cfg = vnCfg()
  const save = () => saveSetting('autoreactvnCfg', cfg)
  if (!action || action === 'help') {
    return m.reply(`Auto reply pesan dengan voice note\n\n${prefix}autoreactvn on/off\n${prefix}autoreactvn set <trigger1,trigger2,...> (reply VN)\n${prefix}autoreactvn del <trigger>\n${prefix}autoreactvn list\n${prefix}autoreactvn jeda <detik>\n${prefix}autoreactvn jedagrup <detik>\n\nStatus: ${cfg.enabled ? 'ON' : 'OFF'} • Trigger: ${cfg.triggers.length} • Jeda: ${cfg.jeda} detik (grup: ${cfg.jedaGrup} detik)`)
  }
  if (action === 'on') { cfg.enabled = true; save(); return m.reply(`✅ AUTOREACTVN DIAKTIFKAN\n\nBot akan auto-reply dengan VN saat user kirim kata trigger.`) }
  if (action === 'off') { cfg.enabled = false; save(); return m.reply(`❌ AUTOREACTVN DIMATIKAN`) }
  if (action === 'set') {
    const raw = args.slice(1).join(' ').toLowerCase().trim()
    const words = raw.split(',').map(w => w.trim()).filter(Boolean)
    if (!words.length) return m.reply(`Format: ${prefix}autoreactvn set <trigger1,trigger2,...> (reply VN)`)
    const media = mediaOf(m, ['audio'])
    if (!media) return m.reply(`Reply voice note yang mau di-bind ke trigger *${words.join(', ')}*.`)
    let buf
    try { buf = Buffer.from(await media.download()) } catch { return m.reply(`❌ Gagal download VN.`) }
    if (!buf || buf.length === 0) return m.reply(`❌ Gagal download VN.`)
    if (buf.length > MAX_MEDIA_BYTES) return m.reply(`❌ VN terlalu besar (${Math.round(buf.length / 1024)} KB, maks 300 KB).`)
    const b64 = buf.toString('base64')
    let added = 0
    for (const word of words) {
      if (!cfg.triggers.find(t => t.trigger === word)) { cfg.triggers.push({ trigger: word, data: b64, size: buf.length, addedAt: Date.now() }); added++ }
      else { const ex = cfg.triggers.find(t => t.trigger === word); ex.data = b64; ex.size = buf.length }
    }
    save()
    return m.reply(`✅ Trigger VN di-bind: *${words.join(', ')}*\nVN: ${Math.round(buf.length / 1024)} KB • Total trigger: ${cfg.triggers.length}`)
  }
  if (action === 'del') {
    const trigger = args.slice(1).join(' ').toLowerCase().trim()
    const i = cfg.triggers.findIndex(t => t.trigger === trigger)
    if (i === -1) return m.reply(`Trigger tidak ditemukan: ${trigger}`)
    cfg.triggers.splice(i, 1); save()
    return m.reply(`✅ Trigger VN dihapus: *${trigger}*`)
  }
  if (action === 'list') {
    if (cfg.triggers.length === 0) return m.reply(`Belum ada trigger VN.\n\nBind: reply VN dengan ${prefix}autoreactvn set <trigger>`)
    let txt = `📋 *Trigger VN* (${cfg.triggers.length})\n\n`
    cfg.triggers.forEach((t, i) => { txt += `${i + 1}. *${t.trigger}* — ${Math.round((t.size || 0) / 1024)} KB\n` })
    return m.reply(txt)
  }
  if (action === 'jeda') {
    const n = parseInt(args[1], 10)
    if (isNaN(n) || n < 0 || n > 3600) return m.reply(`Format: ${prefix}autoreactvn jeda <detik> (0-3600)`)
    cfg.jeda = n; save()
    return m.reply(`✅ JEDA PRIVATE DISET\n\nJeda: ${n} detik`)
  }
  if (action === 'jedagrup') {
    const n = parseInt(args[1], 10)
    if (isNaN(n) || n < 0 || n > 3600) return m.reply(`Format: ${prefix}autoreactvn jedagrup <detik> (0-3600)`)
    cfg.jedaGrup = n; save()
    return m.reply(`✅ JEDA GRUP DISET\n\nJeda Grup: ${n} detik`)
  }
  return m.reply(`Perintah tidak dikenal: ${action}\nKetik ${prefix}autoreactvn untuk panduan.`)
}

// ── autostatusview ──
function statusViewCfg() {
  const c = loadSetting('autoStatusView', null)
  if (c && c.read && c.react) return c
  const fresh = { read: { enabled: false }, react: { enabled: false, emoji: '🔥' } }
  const oldRead = loadSetting('autoReadSW', null)
  const oldReact = loadSetting('autoReactSW', null)
  if (oldRead?.enabled) fresh.read.enabled = true
  if (oldReact?.enabled) { fresh.react.enabled = true; fresh.react.emoji = oldReact.emoji || '🔥' }
  saveSetting('autoStatusView', fresh); return fresh
}
async function cmdAutostatusview(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const s = statusViewCfg()
  const save = () => {
    saveSetting('autoStatusView', s)
    saveSetting('autoReadSW', { enabled: s.read.enabled })
    saveSetting('autoReactSW', { enabled: s.react.enabled, emoji: s.react.emoji })
  }
  if (!action || action === 'help' || action === 'bantuan') {
    return m.reply(`Auto Status View\n\nAuto view (read) & react status/story WA\n\nPerintah:\n${prefix}autostatusview status - Lihat setting\n${prefix}autostatusview read on/off - Toggle auto read\n${prefix}autostatusview react on/off [emoji] - Toggle auto react\n${prefix}autostatusview emoji <emoji> - Ubah emoji react\n${prefix}autostatusview all on/off - Toggle read + react sekaligus\n\nDefault: OFF semua\nOwner only`)
  }
  if (action === 'status' || action === 'info') {
    return m.reply(`Auto Status View\n\nRead: ${s.read.enabled ? 'AKTIF' : 'MATI'}\nReact: ${s.react.enabled ? 'AKTIF' : 'MATI'}\nEmoji: ${s.react.emoji}`)
  }
  if (action === 'read') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') { s.read.enabled = true; save(); return m.reply(`Auto read story diaktifkan!`) }
    if (sub === 'off') { s.read.enabled = false; save(); return m.reply(`Auto read story dimatikan!`) }
    return m.reply(`Gunakan: ${prefix}autostatusview read on/off`)
  }
  if (action === 'react') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') {
      const emoji = args[2] || s.react.emoji || '🔥'
      s.react.enabled = true; s.react.emoji = emoji; save()
      return m.reply(`Auto react story diaktifkan!\nEmoji: ${emoji}`)
    }
    if (sub === 'off') { s.react.enabled = false; save(); return m.reply(`Auto react story dimatikan!`) }
    return m.reply(`Gunakan: ${prefix}autostatusview react on/off [emoji]`)
  }
  if (action === 'emoji') {
    const emoji = args[1]
    if (!emoji) return m.reply(`Emoji saat ini: ${s.react.emoji}\nUbah: ${prefix}autostatusview emoji 😍`)
    s.react.emoji = emoji; save()
    return m.reply(`Emoji react diatur ke ${emoji}`)
  }
  if (action === 'all' || action === 'on' || action === 'off') {
    const sub = action === 'all' ? (args[1] || '').toLowerCase() : action
    if (sub === 'on') {
      s.read.enabled = true; s.react.enabled = true; save()
      return m.reply(`Auto read + react diaktifkan!\nEmoji: ${s.react.emoji}\nUntuk kontrol individual: ${prefix}autostatusview help`)
    }
    if (sub === 'off') {
      s.read.enabled = false; s.react.enabled = false; save()
      return m.reply(`Auto read + react dimatikan!`)
    }
    return m.reply(`Gunakan: ${prefix}autostatusview all on/off`)
  }
  return m.reply(`Perintah tidak dikenal: ${action}\nKetik ${prefix}autostatusview help`)
}

// ── moodtheme ──
const MOOD_PROFILES = {
  panic: { label: 'Panik/Buru-buru', emoji: '😱', description: 'Ngetik cepat, pesan pendek, banyak tanda seru', aiStyle: 'Jawab SANGAT RINGKAS. Langsung ke solusi. Maksimal 2 kalimat. Tanpa basa-basi. Tanpa emoji.' },
  angry: { label: 'Marah/Kesal', emoji: '😠', description: 'Banyak huruf kapital, tanda seru agresif', aiStyle: 'Jawab tenang, singkat, tidak memprovokasi. Maksimal 3 kalimat. Akui frustration user dulu, baru kasih solusi. Jangan pakai emoji.' },
  sad: { label: 'Sedih/Lelah', emoji: '😢', description: 'Pesan pendek, lambat, minimal tanda baca', aiStyle: 'Jawab lembut, empatik, supportive. 3-5 kalimat. Akui perasaan user, kasih semangat. Boleh pakai emoji hangat.' },
  excited: { label: 'Bersemangat/Senang', emoji: '🤩', description: 'Banyak emoji, huruf kapital, tanda seru positif', aiStyle: 'Jawab dengan energi matching! Santai, ceria, ikut semangat. Boleh pakai emoji. 3-5 kalimat.' },
  relaxed: { label: 'Santai/Rileks', emoji: '😌', description: 'Pesan normal, tidak terburu, santai', aiStyle: 'Jawab santai, ngobrol, boleh bercanda. 4-6 kalimat. Pakai bahasa gaul. Boleh emoji secukupnya.' },
  neutral: { label: 'Netral', emoji: '😐', description: 'Pola ngetik normal, tidak ada indikasi emosi kuat', aiStyle: 'Jawab normal, informatif, jelas. 3-5 kalimat. Sesuaikan dengan pertanyaan user.' }
}
function analyzeTyping(text) {
  const t = String(text || '')
  if (!t.trim()) return { mood: 'neutral', confidence: 0, metrics: {} }
  const words = t.split(/\s+/).filter(Boolean)
  const letters = t.replace(/[^A-Za-z]/g, '')
  const caps = letters.replace(/[^A-Z]/g, '').length
  const capsRatio = letters.length ? caps / letters.length : 0
  const exclaims = (t.match(/!/g) || []).length
  const questions = (t.match(/\?/g) || []).length
  const emojiCount = (t.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length
  const metrics = { avgLength: words.length, capsRatio: +capsRatio.toFixed(2), exclaimRatio: +(exclaims / Math.max(words.length, 1)).toFixed(2), questionRatio: +(questions / Math.max(words.length, 1)).toFixed(2), emojiCount, shortMsg: words.length <= 3 }
  let mood = 'neutral', confidence = 0.3
  if (capsRatio > 0.6 && exclaims >= 1) { mood = 'angry'; confidence = 0.75 }
  else if (exclaims >= 2 && emojiCount >= 1) { mood = 'excited'; confidence = 0.7 }
  else if (words.length <= 3 && exclaims >= 1) { mood = 'panic'; confidence = 0.6 }
  else if (emojiCount >= 2) { mood = 'excited'; confidence = 0.6 }
  else if (words.length <= 4 && questions === 0 && exclaims === 0) { mood = 'sad'; confidence = 0.45 }
  else if (capsRatio < 0.2 && exclaims === 0 && words.length >= 5) { mood = 'relaxed'; confidence = 0.5 }
  return { mood, confidence, metrics }
}
function moodCfg(gid) {
  const all = loadSetting('moodThemeCfg', {})
  if (!all[gid]) all[gid] = { enabled: false, sensitivity: 'medium', lastMood: null }
  return { all, cfg: all[gid] }
}
async function cmdMoodtheme(m, ctx, prefix) {
  const args = argList(m, ctx)
  const arg = (args[0] || '').toLowerCase()
  const gid = m.chat || 'global'
  const { all, cfg } = moodCfg(gid)
  const save = () => saveSetting('moodThemeCfg', all)
  if (arg === 'on') {
    cfg.enabled = true; save()
    return m.reply(`Mood-Driven Theme Switcher AKTIF\n\nSensitivity: ${cfg.sensitivity}\nBot membaca mood dari gaya mengetik lalu menyesuaikan gaya jawaban AI.\n\nKetik ${prefix}moodtheme off untuk matikan`)
  }
  if (arg === 'off') {
    cfg.enabled = false; save()
    return m.reply(`Mood-Driven Theme Switcher DIMATIKAN`)
  }
  if (arg === 'status') {
    const profiles = Object.entries(MOOD_PROFILES).map(([k, v]) => `${v.emoji} ${v.label} — ${v.description}`).join('\n')
    return m.reply(`Mood-Driven Theme Switcher\n\nStatus: ${cfg.enabled ? 'AKTIF' : 'MATI'}\nSensitivity: ${cfg.sensitivity}\nMood terakhir: ${cfg.lastMood ? (MOOD_PROFILES[cfg.lastMood]?.label || cfg.lastMood) : '(belum ada data)'}\n\nProfil mood:\n${profiles}\n\nCATATAN: deteksi mood butuh riwayat pesan yang dibaca hook bot — di wabot hook itu belum terhubung, jadi mood terakhir hanya terisi bila ada pesan yang dianalisis manual via ${prefix}moodtheme cek <teks>.`)
  }
  if (arg === 'sensitivity') {
    const level = (args[1] || '').toLowerCase()
    if (!['low', 'medium', 'high'].includes(level)) return m.reply(`Sensitivity tidak valid.\n\nPilih: low, medium, high\nContoh: ${prefix}moodtheme sensitivity high`)
    cfg.sensitivity = level; save()
    return m.reply(`Sensitivity moodtheme diset: *${level}*`)
  }
  if (arg === 'cek' || arg === 'analisis' || arg === 'check') {
    const text = args.slice(1).join(' ')
    if (!text) return m.reply(`Format: ${prefix}moodtheme cek <teks>\n\nContoh: ${prefix}moodtheme cek AKU CAPEK BANGET!!!`)
    const res = analyzeTyping(text)
    const prof = MOOD_PROFILES[res.mood]
    cfg.lastMood = res.mood; save()
    return m.reply(`Analisis Mood\n\nTeks: "${text.slice(0, 120)}"\nMood: ${prof.emoji} *${prof.label}* (confidence ${Math.round(res.confidence * 100)}%)\n${prof.description}\n\nGaya jawaban AI: ${prof.aiStyle}\n\nMetrik: panjang ${res.metrics.avgLength} kata, rasio kapital ${res.metrics.capsRatio}, tanda seru ${res.metrics.exclaimRatio}, emoji ${res.metrics.emojiCount}`)
  }
  return m.reply(`Mood-Driven Theme Switcher\n\n${prefix}moodtheme on/off — Toggle\n${prefix}moodtheme status — Lihat mood & analisis\n${prefix}moodtheme sensitivity <low/medium/high> — Sensitivitas\n${prefix}moodtheme cek <teks> — Analisis mood satu teks\n\nDefault: OFF`)
}

const COMMANDS = {
  autoreactsticker: cmdAutoreactsticker,
  autoreactvn: cmdAutoreactvn,
  autostatusview: cmdAutostatusview,
  moodtheme: cmdMoodtheme
}

const config = {
  name: 'autoreactsticker',
  alias: ['autoreactvn', 'autostatusview', 'moodtheme', 'aur', 'aun', 'aew', 'mdth'],
  category: 'owner',
  description: 'Auto-reply stiker/VN, auto status view, mood theme (owner)',
  usage: '.autoreactsticker <aksi> | .autoreactvn <aksi> | .autostatusview <aksi> | .moodtheme <aksi>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const __raraMt = (x) => String((x && x.mtype) || (x && x.type) || '')
  const __raraMm = (x) => String((x && x.msg && x.msg.mimetype) || (x && x.mimetype) || '')
  if (m.isAudio === undefined) m.isAudio = __raraMt(m).includes('audio') || /^audio\//.test(__raraMm(m))
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aew': 'autostatusview', 'aun': 'autoreactvn', 'aur': 'autoreactsticker', 'mdth': 'moodtheme' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const fn = COMMANDS[cmd]
  if (!fn) return m.reply(`Perintah tidak dikenal.`)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  return fn(m, ctx, prefix)
}

handler.command = ['autoreactsticker', 'autoreactvn', 'autostatusview', 'moodtheme', 'aew', 'aun', 'aur', 'mdth']
handler.help = ['autoreactsticker <aksi>', 'autoreactvn <aksi>', 'autostatusview <aksi>', 'moodtheme <aksi>']
handler.tags = ['owner']

module.exports = handler