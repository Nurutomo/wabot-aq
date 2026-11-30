// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-menu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-menu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-menu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/setmenucat.js, setmenuimage.js,
// setmenuvideo.js, setpayment.js, setsupport.js, change-ownername.js,
// clone.js):
// .setmenucat [v1|v2|v5|v6] — varian tampilan menu per kategori (v1 Plain
//   Text, v2 Interactive + Image Header, v5 NATIVEFLOW, v6 LOCATION).
// .setmenuimage [asset <key>|url <url>] — mode gambar menu (asset lokal /
//   URL, URL dicek dengan fetch). Tanpa argumen = tampilkan mode saat ini.
// .setmenuvideo [url <url>|allmenu <url>|local] — URL video menu & allmenu.
// .setpayment — metode pembayaran toko (cash on/off/info, qris via URL atau
//   gambar reply -> upload Catbox keyless, ewallet add/del, bank add/del,
//   list/status). Disimpan di settings.tokoPayment; dibaca .buysewa.
// .setsupport group|groupname|saluran|saluranname|id|reset — link & nama
//   grup/saluran resmi bot (link divalidasi format chat.whatsapp.com /
//   whatsapp.com/channel).
// .ganti-namaowner [main <nama>|<nomor> <nama>] — direktori nama tampil
//   owner (settings.ownerNames). Nama owner UTAMA ada di config.js dan
//   TIDAK diubah lewat chat — subcommand `main` dijawab jujur.
// .clone (grup saja, owner) — ambil foto profil grup lalu kirim ulang
//   sebagai gambar beserta info media (engine WhatsApp CDN).
// Penyimpanan: memori proses + cermin global.db settings bila tersedia.
// TIDAK menulis config.js, TIDAK mengumpulkan kredensial.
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
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
async function uploadToCatbox(buffer, filename) {
  try {
    const form = new FormData()
    form.append('fileToUpload', new Blob([buffer]), filename || 'file.jpg')
    form.append('reqtype', 'fileupload')
    const res = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form, signal: AbortSignal.timeout(30000) })
    const txt = (await res.text()).trim()
    return txt.startsWith('http') ? txt : null
  } catch { return null }
}

// ── setmenucat ──
const VARIANTS = {
  v1: { id: 1, name: 'Plain Text', desc: 'Tampilan teks biasa tanpa media, cocok untuk koneksi lambat atau device yang tidak support interactive message', emoji: '📝' },
  v2: { id: 2, name: 'Interactive + Image Header', desc: 'Tampilan premium dengan gambar header, limited time offer, dan tombol navigasi interaktif', emoji: '🖼️' },
  v5: { id: 5, name: 'MENUCAT NATIVEFLOW', desc: 'Tampilan native flow premium dengan video & cuaca', emoji: '🎬' },
  v6: { id: 6, name: 'MENUCAT LOCATION', desc: 'Tampilan location message tanpa tombol interaktif', emoji: '📍' }
}
async function cmdSetmenucat(m, ctx, prefix) {
  const args = argList(m, ctx)
  const variant = (args[0] || '').toLowerCase()
  if (variant) {
    const selected = VARIANTS[variant]
    if (!selected) return m.reply(`❌ *VARIANT TIDAK VALID*\n\nGunakan: *v1*, *v2*, *v5*, atau *v6*`)
    saveSetting('menucatVariant', selected.id)
    return m.reply(`✅ *MENUCAT VARIANT DIUBAH*\n\n${selected.emoji} *V${selected.id} — ${selected.name}*\n${selected.desc}`)
  }
  const current = loadSetting('menucatVariant', 2)
  let txt = `🧩 *menucat variant*\n\nAtur tampilan menu per kategori ketika user memilih kategori dari menu utama 📋\nVariant aktif saat ini: *V${current} — ${VARIANTS['v' + current]?.name || 'Unknown'}* 🎯\n\n`
  for (const [key, val] of Object.entries(VARIANTS)) {
    const mark = val.id === current ? ' ✓' : ''
    txt += `${val.emoji} ${key.toUpperCase()}${mark} — ${val.name}\n  ${val.desc}\n  Pilih: ${prefix}setmenucat ${key}\n\n`
  }
  return m.reply(txt.trim())
}

// ── setmenuimage ──
async function cmdSetmenuimage(m, ctx, prefix) {
  const args = argList(m, ctx)
  const mode = (args[0] || '').toLowerCase()
  if (!mode || !['asset', 'url'].includes(mode)) {
    const curMode = loadSetting('menuImageMode', 'asset')
    const curAsset = loadSetting('menuImageAsset', 'rara')
    const curUrl = loadSetting('menuImageUrl', '')
    return m.reply(`Mode saat ini: *${curMode}*\nAsset: *${curAsset}*\nURL: *${curUrl || '(kosong)'}*\n「 Cara pakai 」\n 1. \`${prefix}setmenuimage asset\` → pakai gambar lokal\n 2. \`${prefix}setmenuimage asset rara2\` → ganti key asset\n 3. \`${prefix}setmenuimage url https://link-gambar.jpg\` → pakai URL`)
  }
  if (mode === 'asset') {
    const assetKey = args[1] || loadSetting('menuImageAsset', 'rara') || 'rara'
    saveSetting('menuImageMode', 'asset')
    saveSetting('menuImageAsset', assetKey)
    return m.reply(`✅ Berhasil set menu image!\nMode: *asset*\nAsset: *${assetKey}*\n\nCATATAN: key asset hanya tersimpan sebagai setelan; file asset lokal wabot tidak diubah.`)
  }
  const url = args.slice(1).join(' ').trim()
  if (!url || !url.startsWith('http')) return m.reply(`❌ URL tidak valid\nContoh: \`${prefix}setmenuimage url https://example.com/banner.jpg\``)
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const ct = res.headers.get('content-type') || ''
    if (ct && !ct.startsWith('image/')) throw new Error('bukan gambar (' + ct + ')')
    saveSetting('menuImageMode', 'url')
    saveSetting('menuImageUrl', url)
    return m.reply(`✅ Berhasil set menu image!\nMode: *url*\nURL: ${url}\nGambar akan di-cache otomatis`)
  } catch (e) {
    return m.reply(`❌ Gagal fetch URL: ${e.message}`)
  }
}

// ── setmenuvideo ──
async function cmdSetmenuvideo(m, ctx, prefix) {
  const args = argList(m, ctx)
  const first = (args[0] || '').toLowerCase()
  if (!first) {
    const menuUrl = loadSetting('menuVideoUrl', '')
    const allmenuUrl = loadSetting('allmenuVideoUrl', '')
    return m.reply(`Video menu saat ini:\nMenu: ${menuUrl || '(lokal)'}\nAllMenu: ${allmenuUrl || '(lokal)'}\n\nCara pakai:\n${prefix}setmenuvideo <url> - Set URL video menu\n${prefix}setmenuvideo allmenu <url> - Set URL allmenu\n${prefix}setmenuvideo local - Kembali ke video lokal`)
  }
  if (first === 'local') {
    saveSetting('menuVideoUrl', '')
    return m.reply(`✅ Menu video diubah ke *LOCAL*`)
  }
  if (first === 'allmenu') {
    const url = args[1] || ''
    if (!/^https?:\/\//i.test(url)) return m.reply(`URL tidak valid. Contoh: ${prefix}setmenuvideo allmenu https://example.com/intro.mp4`)
    saveSetting('allmenuVideoUrl', url)
    return m.reply(`✅ AllMenu video diubah ke URL:\n${url}`)
  }
  const url = args[0]
  if (!/^https?:\/\//i.test(url)) return m.reply(`URL tidak valid. Contoh: ${prefix}setmenuvideo https://example.com/intro.mp4`)
  saveSetting('menuVideoUrl', url)
  return m.reply(`✅ Menu video diubah ke URL:\n${url}\n\nGunakan ${prefix}setmenuvideo allmenu <url> untuk set allmenu juga`)
}

// ── setpayment ──
function paymentData() {
  const d = loadSetting('tokoPayment', null)
  if (d && typeof d === 'object') {
    if (!d.cash) d.cash = { enabled: false, info: '' }
    if (!Array.isArray(d.methods)) d.methods = []
    if (!Array.isArray(d.banks)) d.banks = []
    if (d.qrisUrl === undefined) d.qrisUrl = ''
    return d
  }
  const fresh = { cash: { enabled: false, info: '' }, qrisUrl: '', methods: [], banks: [] }
  saveSetting('tokoPayment', fresh); return fresh
}
async function cmdSetpayment(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  if (action === 'cash') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on' || sub === 'off') {
      const data = paymentData()
      data.cash.enabled = sub === 'on'; saveSetting('tokoPayment', data)
      return m.reply(`✅ Pembayaran cash: ${sub === 'on' ? 'ON' : 'OFF'}`)
    }
    if (sub === 'info' || sub === 'set') {
      const info = args.slice(2).join(' ').trim()
      if (!info) {
        const data = paymentData()
        return m.reply(`Info cash saat ini: ${data.cash?.info || '(belum diatur)'}\n\nFormat: ${prefix}setpayment cash info <teks>\nContoh: ${prefix}setpayment cash info COD area Jakarta, hubungi 08xxx`)
      }
      const data = paymentData()
      data.cash.info = info; data.cash.enabled = true; saveSetting('tokoPayment', data)
      return m.reply(`Info cash disimpan: ${info}`)
    }
    return m.reply(`Format cash:\n\n1. ${prefix}setpayment cash on — Aktifkan cash\n2. ${prefix}setpayment cash off — Matikan cash\n3. ${prefix}setpayment cash info <teks> — Atur info cash (auto ON)\n\nContoh: ${prefix}setpayment cash info COD area Jakarta saja`)
  }
  if (action === 'qris') {
    const isImage = m.isImage || (m.quoted && (m.quoted.type === 'imageMessage' || m.quoted.isImage))
    if (!isImage) {
      const url = args[1]
      if (url) {
        const data = paymentData()
        data.qrisUrl = url; saveSetting('tokoPayment', data)
        return m.reply(`QRIS diatur via URL: ${url}`)
      }
      return m.reply(`Cara set QRIS:\n\n1. Kirim/reply gambar QRIS dengan caption ${prefix}setpayment qris\n2. Atau ${prefix}setpayment qris <url gambar>\n\nQRIS saat ini: ${paymentData().qrisUrl ? 'Sudah diatur' : 'Belum diatur'}`)
    }
    try {
      let buffer = null
      if (m.quoted && typeof m.quoted.download === 'function') buffer = await m.quoted.download()
      else if (typeof m.download === 'function') buffer = await m.download()
      if (!buffer) return m.reply(`Gagal download gambar QRIS`)
      const url = await uploadToCatbox(Buffer.from(buffer), 'qris.jpg')
      if (!url) return m.reply(`❌ Gagal mengunggah gambar QRIS. Coba lagi nanti.`)
      const data = paymentData()
      data.qrisUrl = url; saveSetting('tokoPayment', data)
      return m.reply(`QRIS diatur via gambar (Catbox): ${url}`)
    } catch { return m.reply(`❌ Gagal mengunggah gambar QRIS. Coba lagi nanti.`) }
  }
  if (action === 'add' || action === 'tambah' || action === 'ewallet') {
    const rest = args.slice(1).join(' ').trim()
    const parts = rest.split('|').map(s => s.trim())
    if (parts.length < 2) return m.reply(`Format: ${prefix}setpayment add <nama>|<nomor>|<a/n>\n\nContoh: ${prefix}setpayment add DANA|081234567890|Nama Kamu`)
    const [name, number, holder] = parts
    const data = paymentData()
    const existing = data.methods.findIndex(x => x.name.toLowerCase() === name.toLowerCase())
    if (existing !== -1) data.methods[existing] = { name, number, holder: holder || '' }
    else data.methods.push({ name, number, holder: holder || '' })
    saveSetting('tokoPayment', data)
    return m.reply(`E-wallet disimpan\n\n${name}: ${number}${holder ? ` (${holder})` : ''}`)
  }
  if (action === 'del' || action === 'hapus') {
    const name = args.slice(1).join(' ').trim()
    if (!name) return m.reply(`Format: ${prefix}setpayment del <nama e-wallet>`)
    const data = paymentData()
    const before = data.methods.length
    data.methods = data.methods.filter(x => x.name.toLowerCase() !== name.toLowerCase())
    if (data.methods.length === before) return m.reply(`E-wallet tidak ditemukan: ${name}`)
    saveSetting('tokoPayment', data)
    return m.reply(`E-wallet dihapus: ${name}`)
  }
  if (action === 'bank' || action === 'rekening' || action === 'rek') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'add' || sub === 'tambah') {
      const rest = args.slice(2).join(' ').trim()
      const parts = rest.split('|').map(s => s.trim())
      if (parts.length < 2) return m.reply(`Format: ${prefix}setpayment bank add <nama>|<nomor rekening>|<a/n>\n\nContoh: ${prefix}setpayment bank add BCA|1234567890|Nama Kamu`)
      const [name, number, holder] = parts
      const data = paymentData()
      const existing = data.banks.findIndex(x => x.name.toLowerCase() === name.toLowerCase())
      if (existing !== -1) data.banks[existing] = { name, number, holder: holder || '' }
      else data.banks.push({ name, number, holder: holder || '' })
      saveSetting('tokoPayment', data)
      return m.reply(`Rekening bank disimpan\n\n${name}: ${number}${holder ? ` (${holder})` : ''}`)
    }
    if (sub === 'del' || sub === 'hapus') {
      const name = args.slice(2).join(' ').trim()
      if (!name) return m.reply(`Format: ${prefix}setpayment bank del <nama bank>`)
      const data = paymentData()
      const before = data.banks.length
      data.banks = data.banks.filter(x => x.name.toLowerCase() !== name.toLowerCase())
      if (data.banks.length === before) return m.reply(`Bank tidak ditemukan: ${name}`)
      saveSetting('tokoPayment', data)
      return m.reply(`Bank dihapus: ${name}`)
    }
    return m.reply(`Format bank:\n\n${prefix}setpayment bank add <nama>|<nomor>|<a/n>\n${prefix}setpayment bank del <nama bank>`)
  }
  if (action === 'list' || action === 'status' || action === 'cek' || !action) {
    const data = paymentData()
    let txt = `💳 *Metode Pembayaran Toko*\n\n`
    txt += `Cash: ${data.cash.enabled ? 'ON' : 'OFF'}\n`
    if (data.cash.info) txt += `  ${data.cash.info}\n`
    txt += `QRIS: ${data.qrisUrl ? 'Sudah diatur' : 'Belum diatur'}\n`
    if (data.qrisUrl) txt += `  ${data.qrisUrl}\n`
    txt += `\nE-Wallet (${data.methods.length}):\n`
    if (data.methods.length) for (const mw of data.methods) txt += `  ${mw.name}: ${mw.number}${mw.holder ? ` (a/n ${mw.holder})` : ''}\n`
    else txt += `  (kosong)\n`
    txt += `\nBank (${data.banks.length}):\n`
    if (data.banks.length) for (const bk of data.banks) txt += `  ${bk.name}: ${bk.number}${bk.holder ? ` (a/n ${bk.holder})` : ''}\n`
    else txt += `  (kosong)\n`
    txt += `\nAtur: ${prefix}setpayment cash|qris|add|del|bank`
    return m.reply(txt)
  }
  return m.reply(`Perintah tidak dikenal.\n\n${prefix}setpayment cash on/off/info <teks>\n${prefix}setpayment qris [url gambar]\n${prefix}setpayment add <nama>|<nomor>|<a/n>\n${prefix}setpayment del <nama>\n${prefix}setpayment bank add/del ...\n${prefix}setpayment list`)
}

// ── setsupport ──
function supportCfg() {
  const s = loadSetting('supportCfg', null)
  if (s && typeof s === 'object') return s
  const fresh = { groupLink: '', groupName: 'Grup Resmi', saluranLink: '', saluranName: 'Saluran Resmi', saluranId: '' }
  saveSetting('supportCfg', fresh); return fresh
}
async function cmdSetsupport(m, ctx, prefix) {
  const args = argList(m, ctx)
  const key = (args[0] || '').toLowerCase()
  const value = args.slice(1).join(' ').trim()
  if (!key) {
    const s = supportCfg()
    return m.reply(`Setelan grup & saluran resmi bot saat ini:\n\n• Group: ${s.groupName}\n  Link: ${s.groupLink || '(belum di-set)'}\n\n• Saluran: ${s.saluranName}\n  Link: ${s.saluranLink || '(belum di-set)'}\n  ID: ${s.saluranId || '(belum di-set)'}\n\n📌 *Cara Pakai:*\n${prefix}setsupport group <link grup>\n${prefix}setsupport groupname <nama grup>\n${prefix}setsupport saluran <link saluran>\n${prefix}setsupport saluranname <nama saluran>\n${prefix}setsupport id <id newsletter>\n${prefix}setsupport reset\n\n💡 *Contoh:*\n${prefix}setsupport group https://chat.whatsapp.com/AbCdEf`)
  }
  if (key === 'reset') {
    saveSetting('supportCfg', { groupLink: '', groupName: 'Grup Resmi', saluranLink: '', saluranName: 'Saluran Resmi', saluranId: '' })
    return m.reply(`Status: *berhasil*\nSemua setelan support direset ke default.`)
  }
  if (!value) return m.reply(`Nilai untuk *${key}* kosong\n\n📌 Ketik: ${prefix}setsupport ${key} <nilai>`)
  if (key === 'group' && !/^https:\/\/chat\.whatsapp\.com\/[\w.-]+$/i.test(value)) {
    return m.reply(`Status: *gagal*\nLink grup harus diawali https://chat.whatsapp.com/\n\n📌 Ketik: ${prefix}setsupport group https://chat.whatsapp.com/AbCdEf`)
  }
  if (key === 'saluran' && !/^https:\/\/whatsapp\.com\/channel\/[\w.-]+$/i.test(value)) {
    return m.reply(`Status: *gagal*\nLink saluran harus diawali https://whatsapp.com/channel/\n\n📌 Ketik: ${prefix}setsupport saluran https://whatsapp.com/channel/AbCdEf`)
  }
  const map = {
    group: { field: 'groupLink', label: 'Link grup resmi' },
    groupname: { field: 'groupName', label: 'Nama grup resmi' },
    saluran: { field: 'saluranLink', label: 'Link saluran resmi' },
    saluranname: { field: 'saluranName', label: 'Nama saluran resmi' },
    id: { field: 'saluranId', label: 'ID newsletter saluran' }
  }
  const target = map[key]
  if (!target) return m.reply(`Key *${key}* tidak dikenal\n\n📌 *Key yang tersedia:* group, groupname, saluran, saluranname, id, reset`)
  const s = supportCfg()
  s[target.field] = value
  saveSetting('supportCfg', s)
  return m.reply(`Status: *berhasil*\n${target.label}: *${value}*`)
}

// ── ganti-namaowner ──
async function cmdGantiNamaowner(m, ctx, prefix) {
  const args = argList(m, ctx)
  const nameMap = loadSetting('ownerNames', {})
  let mainOwnerNum = ''
  let mainName = 'Owner'
  try {
    const o = globalThis.owner
    if (Array.isArray(o) && o.length) mainOwnerNum = String(o[0])
  } catch {}
  if (!args[0]) {
    let list = `👤 *Owner Name List*\n\n👑 Main: *${mainName}* (${mainOwnerNum || '-'})\n`
    const entries = Object.entries(nameMap)
    if (entries.length > 0) entries.forEach(([num, name]) => { list += `👤 ${num}: *${name}*\n` })
    else list += `\nBelum ada nama custom untuk owner tambahan`
    list += `\n\n*Penggunaan:*\n\`${prefix}ganti-namaowner <nomor> <nama>\`\n\`${prefix}ganti-namaowner main <nama>\` — lihat catatan di bawah`
    list += `\n\nCATATAN: nama owner utama tersimpan di config.js dan TIDAK diubah lewat chat. Perintah ini hanya mengelola nama tampil owner tambahan.`
    return m.reply(list)
  }
  if (args[0].toLowerCase() === 'main') {
    return m.reply(`👤 *Ganti Nama Owner Utama*\n\nNama owner utama tersimpan di config.js dan tidak bisa diubah lewat chat (demi keamanan daftar owner).\n\nNama saat ini: *${mainName}* (${mainOwnerNum || '-'})\n\nUntuk menggantinya, ubah langsung di config.js di server lalu restart bot.`)
  }
  const num = (args[0] || '').replace(/[^0-9]/g, '')
  const newName = args.slice(1).join(' ').trim()
  if (!num || num.length < 8) return m.reply(`❌ *Gagal*\n\nNomor tidak valid\n\n\`${prefix}ganti-namaowner <nomor> <nama baru>\``)
  if (!newName) {
    const cur = nameMap[num]
    return m.reply(`👤 *Nama Owner*\n\n${num}: *${cur || '(belum diatur)'}*\n\n\`${prefix}ganti-namaowner ${num} <nama baru>\``)
  }
  nameMap[num] = newName
  saveSetting('ownerNames', nameMap)
  return m.reply(`✅ *Berhasil*\n\nNama owner ${num} diganti ke: *${newName}*`)
}

// ── clone ──
async function cmdClone(m, ctx, prefix) {
  const sock = getSock(ctx)
  if (!m.isGroup && !(m.chat && String(m.chat).endsWith('@g.us'))) {
    return m.reply(`Perintah ini hanya untuk grup.`)
  }
  if (!sock || typeof sock.profilePictureUrl !== 'function') return m.reply(`❌ Tidak bisa mengambil foto profil grup.`)
  let picture = null
  try { picture = await sock.profilePictureUrl(m.chat, 'image') } catch {}
  if (!picture) return m.reply(`Grup ini belum memiliki foto profil.`)
  let buffer = null
  try {
    const res = await fetch(picture, { signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    buffer = Buffer.from(await res.arrayBuffer())
  } catch { return m.reply(`❌ Gagal mengunduh foto profil grup.`) }
  if (!buffer || buffer.length === 0) return m.reply(`❌ Gagal mengunduh foto profil grup.`)
  const ct = buffer[0] === 0x89 && buffer[1] === 0x50 ? 'image/png' : 'image/jpeg'
  try {
    await sock.sendMessage(m.chat, { image: buffer, caption: `Clone foto profil grup berhasil.\n\nEngine: WhatsApp CDN\nKonteks: Foto Profil Grup\nUkuran: ${(buffer.length / 1024).toFixed(1)} KB • ${ct}` }, { quoted: m })
  } catch { return m.reply(`❌ Gagal mengirim foto profil grup.`) }
  return m.reply(`Clone foto profil grup berhasil.\n\nGroup: *${m.chat}*\nStatus: *SUCCESS*`)
}

const COMMANDS = {
  setmenucat: cmdSetmenucat,
  setmenuimage: cmdSetmenuimage,
  setmenuvideo: cmdSetmenuvideo,
  setpayment: cmdSetpayment,
  setsupport: cmdSetsupport,
  'ganti-namaowner': cmdGantiNamaowner,
  clone: cmdClone
}

const config = {
  name: 'setmenucat',
  alias: ['setmenuimage', 'setmenuvideo', 'setpayment', 'setsupport', 'ganti-namaowner', 'clone', 'sge', 'seo', 'stpy', 'stsp', 'ger'],
  category: 'owner',
  description: 'Pengaturan tampilan & toko: varian menu, gambar/video menu, pembayaran, support, nama owner, clone PP grup',
  usage: '.setmenucat [v1|v2|v5|v6] | .setpayment <aksi> | .setsupport <key> <nilai> | .clone',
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
  if (m.isImage === undefined) m.isImage = __raraMt(m).includes('image') || /^image\//.test(__raraMm(m))
  if (m.quoted) {
    if (m.quoted.isImage === undefined) m.quoted.isImage = __raraMt(m.quoted).includes('image') || /^image\//.test(__raraMm(m.quoted))
  }
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ger': 'ganti-namaowner', 'seo': 'setmenuvideo', 'sge': 'setmenuimage', 'stpy': 'setpayment', 'stsp': 'setsupport' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const fn = COMMANDS[cmd]
  if (!fn) return m.reply(`Perintah tidak dikenal.`)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  return fn(m, ctx, prefix)
}

handler.command = ['setmenucat', 'setmenuimage', 'setmenuvideo', 'setpayment', 'setsupport', 'ganti-namaowner', 'clone', 'ger', 'seo', 'sge', 'stpy', 'stsp']
handler.help = ['setmenucat [v1|v2|v5|v6]', 'setmenuimage <asset|url>', 'setmenuvideo <url|allmenu|local>', 'setpayment <aksi>', 'setsupport <key> <nilai>', 'ganti-namaowner <nomor> <nama>', 'clone']
handler.tags = ['owner']

module.exports = handler