// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-store.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-store.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-store.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/store/*.js): toko sederhana berbasis
// daftar produk + daftar info. addproduk (owner, private chat saja):
// nama|harga|tipe|stok|deskripsi|kategori, thumbnail dari media reply via
// upload Catbox (keyless); editproduk: <nomor> <field> <nilai> dengan field
// nama/harga/diskon/stok/tipe/kategori/deskripsi/detail/gambar/video;
// hapusproduk / hapuslist: hapus per nomor; kategori: lihat/tambah/hapus
// kategori (tambah/hapus owner only); lihatproduk: kirim gambar produk;
// list: daftar info toko + detail per nomor; listproduk: katalog produk
// (filter kategori). Produk digital: stok = jumlah data akun (stockItems);
// produk fisik: stok = jumlah pcs; -1 = unlimited.
// Penyimpanan: memori proses + cermin global.db settings (storeProducts,
// storeLists, storeCategories) bila tersedia. TIDAK menulis config.js.
// Perintah publik (listproduk/lihatproduk/kategori/list) tetap bisa dipakai
// non-owner; perintah ubah data dijaga owner di dalam handler.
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
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
function fmtRp(n) { const v = Number(n); return 'Rp ' + (Number.isFinite(v) ? v.toLocaleString('id-ID') : String(n ?? '-')) }
function products() { const p = loadSetting('storeProducts', []); return Array.isArray(p) ? p : [] }
function saveProducts(p) { saveSetting('storeProducts', p) }
function lists() { const l = loadSetting('storeLists', []); return Array.isArray(l) ? l : [] }
function saveLists(l) { saveSetting('storeLists', l) }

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

function quotedMedia(m) {
  const q = m.quoted
  if (q && (q.isMedia || q.mtype || q.isImage || q.isVideo)) {
    const mt = String(q.mtype || q.type || '')
    const isVideo = q.isVideo === true || mt.includes('video')
    const isImage = q.isImage === true || mt.includes('image')
    if (isImage || isVideo || typeof q.download === 'function') return { buf: null, isVideo, download: () => q.download() }
  }
  if (m.isMedia && (m.isImage || m.isVideo) && typeof m.download === 'function') {
    return { buf: null, isVideo: m.isVideo === true, download: () => m.download() }
  }
  return null
}

function stockLabel(p) {
  if (p.type === 'fisik') return p.stock === -1 ? '♾️ Unlimited' : `${p.stock} pcs`
  if (p.stock === -1) return '♾️ Unlimited'
  return `${(p.stockItems || []).length} akun`
}

async function cmdAddproduk(m, ctx, prefix) {
  if (m.isGroup) {
    return m.reply(`🚫 *akses ditolak*\n\nPenambahan produk hanya dapat dilakukan di *private chat*.\n\nSilakan chat bot secara langsung, lalu ketik:\n\`${prefix}addproduk <nama>|<harga>|<tipe>|<stok>|<deskripsi>|<kategori>\``)
  }
  const text = argText(m, ctx)
  const parts = text.split('|').map(p => p.trim())
  if (parts.length < 2) {
    return m.reply(`➕ *tambah produk baru*\n\n📋 Format:\n\`${prefix}addproduk <nama>|<harga>|<tipe>|<stok>|<deskripsi>|<kategori>\`\n\n📌 *parameter:*\n*nama* — Nama produk (min. 2 karakter)\n*harga* — Harga dalam Rupiah (min. 1.000)\n*tipe* — \`digital\` 🔑 atau \`fisik\` 📦 (opsional, default: digital)\n*stok* — Jumlah stok atau \`unlimited\` (opsional, default: 999)\n*deskripsi* — Deskripsi singkat (opsional)\n*kategori* — Kategori produk (opsional, default: umum)\n\n📝 *contoh:*\n\`${prefix}addproduk Spotify Premium|25000|digital|10|Akun Premium 1 Bulan\`\n\`${prefix}addproduk Baju Kaos|65000|fisik|8|Kaos Polos Cotton 30s\`\n\n🖼️ *tips:* kirim gambar/video terlebih dahulu, lalu reply media tersebut dengan command di atas untuk menambahkan thumbnail.`)
  }
  const name = parts[0]
  const price = parseInt(parts[1], 10)
  const typeStr = (parts[2] || 'digital').toLowerCase()
  const stockStr = parts[3] || ''
  const description = (parts[4] || '').replace(/;;/g, '\n')
  const kategori = (parts[5] || 'umum').toLowerCase().trim()
  if (!name || name.length < 2) return m.reply(`❌ *nama produk terlalu pendek.*\n\nMinimal 2 karakter diperlukan.`)
  if (isNaN(price) || price < 1000) return m.reply(`❌ *harga tidak valid.*\n\nHarga minimal *Rp 1.000*.`)
  const type = typeStr === 'fisik' || typeStr === 'physical' ? 'fisik' : 'digital'
  const stock = stockStr.toLowerCase() === 'unlimited' ? -1 : (parseInt(stockStr, 10) || 999)
  let imageUrl = null, videoUrl = null
  const media = quotedMedia(m)
  if (media) {
    try {
      const buffer = await media.download()
      if (buffer) {
        const url = await uploadToCatbox(Buffer.from(buffer), media.isVideo ? 'video.mp4' : 'image.jpg')
        if (url) { if (media.isVideo) videoUrl = url; else imageUrl = url }
      }
    } catch {}
  }
  const all = products()
  const np = { id: `P${Date.now()}`, name, price, originalPrice: null, type, stock, stockItems: [], description, kategori, detail: '', image: imageUrl, video: videoUrl, createdAt: new Date().toISOString() }
  all.push(np)
  saveProducts(all)
  const typeIcon = type === 'digital' ? '🔑' : '📦'
  const typeLabel = type === 'digital' ? 'Digital' : 'Fisik'
  let reply = `✅ *produk ditambahkan*\n\n🏷️ Nama: *${name}*\n💰 Harga: *${fmtRp(price)}*\n${typeIcon} Tipe: *${typeLabel}*\n📊 Stok: *${stock === -1 ? 'Unlimited ♾️' : stock}*\n`
  if (description) reply += `📝 Deskripsi: _${description}_\n`
  reply += `🏷️ Kategori: *${kategori}*\n`
  if (imageUrl) reply += `🖼️ Thumbnail: ✅ Gambar\n`
  if (videoUrl) reply += `🎬 Thumbnail: ✅ Video\n`
  reply += `\n📌 *langkah selanjutnya:*\n`
  if (type === 'digital') reply += `1️⃣ Tambahkan data akun/key dengan \`${prefix}addstok ${all.length}|<detail>\`\n`
  else reply += `1️⃣ Stok sudah diatur otomatis (${stock} pcs) 📦\n2️⃣ Tambah stok: \`${prefix}editproduk ${all.length} stok <jumlah>\`\n`
  reply += `3️⃣ Lihat produk: \`${prefix}listproduk\` 🛍️`
  return m.reply(reply)
}

async function cmdEditproduk(m, ctx, prefix) {
  const all = products()
  const text = argText(m, ctx)
  const match = text.match(/^(\d+)\s+(\S+)(?:\s+([\s\S]*))?$/)
  if (!match) {
    return m.reply(`✏️ *edit produk*\n\n📋 Format: \`${prefix}editproduk <nomor> <field> <nilai>\`\n\n📌 *field yang bisa diedit:*\n*nama* 🏷️ — Nama produk\n*harga* 💰 — Harga jual (angka)\n*diskon* 🏷️ — Harga asli/coret (angka, 0 untuk hapus)\n*stok* 📊 — Jumlah stok atau \`unlimited\`\n*tipe* 🔑📦 — \`digital\` atau \`fisik\`\n*deskripsi* 📝 — Deskripsi produk\n*kategori* 🏷️ — Kategori produk\n*detail* 🔒 — Info rahasia (dikirim setelah beli)\n*gambar* 🖼️ — Upload gambar baru (reply gambar)\n*video* 🎬 — Upload video baru (reply video)\n\n📝 *contoh:*\n\`${prefix}editproduk 1 harga 30000\`\n\`${prefix}editproduk 1 diskon 40000\`\n\`${prefix}editproduk 1 gambar\` (reply gambar 🖼️)`)
  }
  const idx = parseInt(match[1], 10) - 1
  const field = match[2].toLowerCase()
  const value = (match[3] || '').trim()
  if (idx < 0 || idx >= all.length) return m.reply(`❌ *nomor produk tidak valid.*\n\nRentang: 1-${all.length} 📋`)
  const p = all[idx]
  switch (field) {
    case 'nama':
      if (!value || value.length < 2) return m.reply(`❌ *nama terlalu pendek.* Minimal 2 karakter 🏷️`)
      p.name = value; break
    case 'harga': {
      const v = parseInt(value, 10)
      if (isNaN(v) || v < 1000) return m.reply(`❌ *harga tidak valid.* Minimal Rp 1.000 💰`)
      p.price = v; break
    }
    case 'diskon': {
      const v = parseInt(value, 10)
      if (isNaN(v) || v === 0) p.originalPrice = null
      else {
        if (v <= p.price) return m.reply(`❌ *harga diskon harus lebih besar dari harga jual.*\n\nHarga jual saat ini: ${fmtRp(p.price)} 💰`)
        p.originalPrice = v
      }
      break
    }
    case 'stok': {
      const v = value.toLowerCase() === 'unlimited' ? -1 : parseInt(value, 10)
      if (isNaN(v)) return m.reply(`❌ *Stok Tidak Valid.* Gunakan angka atau \`unlimited\` 📊`)
      p.stock = v; break
    }
    case 'tipe': {
      const nt = value.toLowerCase()
      if (nt !== 'digital' && nt !== 'fisik') return m.reply(`❌ *Tipe Tidak Valid.* Gunakan \`digital\` 🔑 atau \`fisik\` 📦`)
      if (nt === 'fisik' && p.type === 'digital' && (p.stockItems || []).length > 0) {
        return m.reply(`⚠️ *tidak bisa mengubah ke fisik*\n\nProduk ini memiliki *${p.stockItems.length}* data akun 🔑\nHapus semua stock items terlebih dahulu sebelum mengubah tipe ke Fisik.`)
      }
      p.type = nt
      if (nt === 'fisik' && !p.stock) p.stock = 0
      break
    }
    case 'kategori':
      if (!value || value.length < 2) return m.reply(`❌ *kategori tidak valid.* Minimal 2 karakter 🏷️`)
      p.kategori = value.toLowerCase().trim(); break
    case 'deskripsi': p.description = value.replace(/;;/g, '\n'); break
    case 'detail': p.detail = value.replace(/;;/g, '\n'); break
    case 'gambar': case 'video': {
      const wantVideo = field === 'video'
      const media = quotedMedia(m)
      if (!media || media.isVideo !== wantVideo) {
        return m.reply(wantVideo ? `🎬 *reply atau kirim video baru.*\n\nKirim video lalu reply dengan command ini.` : `🖼️ *reply atau kirim gambar baru.*\n\nKirim gambar lalu reply dengan command ini.`)
      }
      try {
        const buffer = await media.download()
        if (!buffer) throw new Error('empty')
        const url = await uploadToCatbox(Buffer.from(buffer), wantVideo ? 'video.mp4' : 'image.jpg')
        if (!url) return m.reply(`❌ *gagal mengunggah ${wantVideo ? 'video' : 'gambar'}.* Coba lagi nanti.`)
        if (wantVideo) p.video = url; else p.image = url
      } catch { return m.reply(`❌ *gagal mengunggah ${wantVideo ? 'video' : 'gambar'}.* Coba lagi nanti.`) }
      break
    }
    default:
      return m.reply(`❌ *field tidak dikenali.*\n\nGunakan: nama, harga, diskon, stok, tipe, deskripsi, detail, gambar, video 📋`)
  }
  saveProducts(all)
  const typeIcon = p.type === 'fisik' ? '📦' : '🔑'
  const typeLabel = p.type === 'fisik' ? 'Fisik' : 'Digital'
  let reply = `✅ *produk diperbarui*\n\n🏷️ Nama: *${p.name}*\n💰 Harga: *${fmtRp(p.price)}*`
  if (p.originalPrice) reply += ` ~~${fmtRp(p.originalPrice)}~~`
  reply += `\n${typeIcon} Tipe: *${typeLabel}*\n📊 Stok: *${p.stock === -1 ? '♾️ Unlimited' : p.stock}*\n`
  if (p.kategori) reply += `🏷️ Kategori: *${p.kategori}*\n`
  if (field === 'gambar') reply += `🖼️ Gambar: ✅\n`
  if (field === 'video') reply += `🎬 Video: ✅\n`
  reply += `\n👀 _Lihat perubahan: \`${prefix}listproduk\`_`
  return m.reply(reply)
}

async function cmdHapusproduk(m, ctx, prefix) {
  const all = products()
  if (all.length === 0) return m.reply(`📭 *belum ada produk.*\n\nTambahkan produk terlebih dahulu dengan \`${prefix}addproduk\` ➕`)
  const idx = parseInt(argText(m, ctx).trim(), 10) - 1
  if (isNaN(idx) || idx < 0 || idx >= all.length) {
    let txt = `🗑️ *pilih produk yang dihapus*\n\nKetik \`${prefix}hapusproduk <nomor>\`\n\n`
    all.forEach((p, i) => {
      const typeIcon = p.type === 'fisik' ? '📦' : '🔑'
      const sd = p.type === 'fisik' ? (p.stock === -1 ? '♾️' : `${p.stock} pcs`) : `${(p.stockItems || []).length} akun`
      txt += `${typeIcon} *${i + 1}.* ${p.name} — ${fmtRp(p.price)} (${sd})\n`
    })
    return m.reply(txt)
  }
  const deleted = all.splice(idx, 1)[0]
  saveProducts(all)
  const typeIcon = deleted.type === 'fisik' ? '📦' : '🔑'
  return m.reply(`🗑️ *produk dihapus*\n\n${typeIcon} Nama: *${deleted.name}*\n💰 Harga: *${fmtRp(deleted.price)}*\n📊 Stok terhapus: *${deleted.type === 'fisik' ? deleted.stock + ' pcs' : ((deleted.stockItems || []).length) + ' akun'}*\n\n⚠️ _Produk telah dihapus secara permanen dan tidak dapat dikembalikan._`)
}

async function cmdHapuslist(m, ctx, prefix) {
  const all = lists()
  if (all.length === 0) return m.reply(`*Belum Ada Informasi.*\n\nTambahkan informasi terlebih dahulu: \`${prefix}addlist\` ➕`)
  const idx = parseInt(argText(m, ctx).trim(), 10) - 1
  if (isNaN(idx) || idx < 0 || idx >= all.length) {
    let txt = `🗑️ *pilih informasi yang dihapus*\n\nKetik \`${prefix}hapuslist <nomor>\`\n\n`
    all.forEach((l, i) => {
      const mediaIcon = l.image ? '🖼️' : l.video ? '🎬' : '📝'
      txt += `${mediaIcon} *${i + 1}.* ${l.name}\n`
    })
    return m.reply(txt)
  }
  const deleted = all.splice(idx, 1)[0]
  saveLists(all)
  return m.reply(`🗑️ *informasi dihapus*\n\n🏷️ Nama: *${deleted.name}*\n\n⚠️ _Informasi telah dihapus secara permanen dan tidak dapat dikembalikan._`)
}

async function cmdKategori(m, ctx, prefix) {
  const all = products()
  const customCats = loadSetting('storeCategories', [])
  const args = argText(m, ctx).split(/\s+/).filter(Boolean)
  const action = (args[0] || '').toLowerCase()
  const isOwner = !ownerDenied(m, ctx)
  if (action === 'add' && isOwner) {
    const nama = (args[1] || '').toLowerCase()
    if (!nama || nama.length < 2) return m.reply(`Format: ${prefix}kategori add <nama>`)
    if (customCats.includes(nama)) return m.reply(`Kategori sudah ada: ${nama}`)
    customCats.push(nama); saveSetting('storeCategories', customCats)
    return m.reply(`Kategori ditambah: ${nama}`)
  }
  if (action === 'del' && isOwner) {
    const nama = (args[1] || '').toLowerCase()
    if (!nama) return m.reply(`Format: ${prefix}kategori del <nama>`)
    const i = customCats.indexOf(nama)
    if (i === -1) return m.reply(`Kategori tidak ditemukan: ${nama}`)
    customCats.splice(i, 1); saveSetting('storeCategories', customCats)
    return m.reply(`Kategori dihapus: ${nama}`)
  }
  if ((action === 'add' || action === 'del') && !isOwner) return m.reply(`❌ Khusus owner.`)
  if (!action || action === 'all' || action === 'semua') {
    const productCats = [...new Set(all.map(p => p.kategori || 'umum'))]
    const allCats = [...new Set([...customCats, ...productCats])]
    if (allCats.length === 0) return m.reply(`Belum ada kategori. Tambah produk dengan kategori atau ${prefix}kategori add <nama>`)
    let txt = `🏷️ *KATEGORI TOKO*\n\n`
    for (const cat of allCats) {
      const count = all.filter(p => (p.kategori || 'umum') === cat).length
      txt += `${cat} (${count} produk)\n`
    }
    txt += `\nLihat: ${prefix}kategori <nama>\nFilter: ${prefix}listproduk <nama>`
    if (isOwner) txt += `\n\nOwner: ${prefix}kategori add/del <nama>`
    return m.reply(txt)
  }
  const filterCat = action
  const filtered = all.filter(p => (p.kategori || 'umum') === filterCat)
  if (filtered.length === 0) {
    const allCats = [...new Set(all.map(p => p.kategori || 'umum'))]
    return m.reply(`Kategori tidak ditemukan: ${filterCat}\n\nTersedia: ${allCats.join(', ')}`)
  }
  let txt = `🏷️ *KATEGORI: ${filterCat.toUpperCase()}*\n\nKategori: ${filterCat}\nTotal: ${filtered.length} produk\n\n`
  filtered.forEach(p => {
    const realIdx = all.indexOf(p)
    const typeIcon = p.type === 'fisik' ? '📦' : '🔑'
    const isAvailable = p.type === 'fisik' ? (p.stock > 0 || p.stock === -1) : ((p.stockItems || []).length > 0 || p.stock === -1)
    txt += `${realIdx + 1}. ${typeIcon} ${p.name}\n  ${fmtRp(p.price)}${p.originalPrice ? ' ~~' + fmtRp(p.originalPrice) + '~~' : ''}${isAvailable ? '' : ' (Habis)'}\n`
    if (p.description) txt += `  ${p.description.substring(0, 50)}\n`
    txt += `\n`
  })
  txt += `Beli: ${prefix}beli <nomor>`
  return m.reply(txt)
}

async function cmdLihatproduk(m, ctx, prefix) {
  const all = products()
  const idx = parseInt(argText(m, ctx).trim(), 10) - 1
  if (isNaN(idx) || idx < 0 || idx >= all.length) return m.reply(`Format: ${prefix}lihatproduk <nomor>`)
  const p = all[idx]
  if (!p.image) return m.reply(`Produk ini tidak punya gambar.`)
  const sock = getSock(ctx)
  let txt = `🖼️ *GAMBAR PRODUK*\n\nNo: ${idx + 1}\nNama: ${p.name}\nHarga: ${fmtRp(p.price)}\n`
  if (p.originalPrice) txt += `Diskon: ~~${fmtRp(p.originalPrice)}~~\n`
  txt += `Tipe: ${p.type === 'fisik' ? 'Fisik' : 'Digital'}\n`
  if (p.kategori && p.kategori !== 'umum') txt += `Kategori: ${p.kategori}\n`
  if (p.description) txt += `Desc: ${p.description}\n`
  txt += `\nBeli: ${prefix}beli ${idx + 1}`
  try {
    if (!sock || typeof sock.sendMessage !== 'function') throw new Error('no sock')
    await sock.sendMessage(m.chat, { image: { url: p.image }, caption: txt }, { quoted: m })
  } catch { return m.reply(`Gagal load gambar. URL: ${p.image}`) }
}

async function cmdList(m, ctx, prefix) {
  const all = lists()
  if (all.length === 0) {
    return m.reply(`📋 *belum ada informasi toko*\n\nSaat ini belum ada informasi yang ditambahkan oleh admin 😔\n\nSilakan cek kembali nanti atau hubungi admin untuk informasi lebih lanjut.\n\n_Terima kasih atas ketertarikan Anda_ 🙏`)
  }
  const input = argText(m, ctx).trim()
  const idx = parseInt(input, 10) - 1
  const sock = getSock(ctx)
  if (!isNaN(idx) && idx >= 0 && idx < all.length) {
    const l = all[idx]
    const txt = `${l.content || l.name}`
    try {
      if (l.image && sock && typeof sock.sendMessage === 'function') { await sock.sendMessage(m.chat, { image: { url: l.image }, caption: txt }, { quoted: m }); return }
      if (l.video && sock && typeof sock.sendMessage === 'function') { await sock.sendMessage(m.chat, { video: { url: l.video }, caption: txt }, { quoted: m }); return }
    } catch {}
    return m.reply(txt)
  }
  let txt = `📋 *daftar informasi toko*\n\nBerikut informasi yang tersedia saat ini 📝\nKetik \`${prefix}list <nomor>\` untuk melihat detail.\n\n`
  all.forEach((l, i) => {
    const mediaIcon = l.image ? '🖼️' : l.video ? '🎬' : '📝'
    txt += `*${i + 1}.* ${mediaIcon} *${l.name}*\n`
  })
  txt += `\n💡 _Ketik \`${prefix}list <nomor>\` untuk membaca detail informasi_`
  return m.reply(txt)
}

async function cmdListproduk(m, ctx, prefix) {
  const all = products()
  if (all.length === 0) {
    return m.reply(`🏪 *produk belum tersedia*\n\nSaat ini belum ada produk yang ditambahkan oleh admin 😔\n\nSilakan cek kembali nanti atau hubungi admin untuk informasi lebih lanjut.\n\n_Terima kasih atas ketertarikan Anda_ 🙏`)
  }
  const filterKat = argText(m, ctx).trim().toLowerCase()
  let display = all
  let filterLabel = ''
  if (filterKat && filterKat !== 'all' && filterKat !== 'semua') {
    display = all.filter(p => (p.kategori || 'umum') === filterKat)
    if (display.length === 0) {
      const allCats = [...new Set(all.map(p => p.kategori || 'umum'))]
      return m.reply(`🏷️ *kategori tidak ditemukan*\n\nKategori tersedia: ${allCats.join(', ')}\n\nKetik \`${prefix}listproduk <kategori>\` untuk filter\nAtau \`${prefix}listproduk all\` untuk lihat semua`)
    }
    filterLabel = ` (Kategori: ${filterKat})`
  }
  const allCats = [...new Set(all.map(p => p.kategori || 'umum'))]
  let txt = `🛍️ *daftar produk${filterLabel}*\n\n`
  if ((!filterKat || filterKat === 'all' || filterKat === 'semua') && allCats.length > 1) {
    txt += `🏷️ Kategori: ${allCats.join(', ')}\nFilter: \`${prefix}listproduk <kategori>\`\n\n`
  }
  txt += `Untuk pembelian, ketik \`${prefix}beli <nomor>\`\n\n`
  display.forEach(p => {
    const realIdx = all.indexOf(p)
    const type = p.type || 'digital'
    const typeIcon = type === 'digital' ? '🔑' : '📦'
    const typeLabel = type === 'digital' ? 'Digital' : 'Fisik'
    const avail = type === 'fisik' ? (p.stock > 0 || p.stock === -1) : ((p.stockItems || []).length > 0 || p.stock === -1)
    txt += `${realIdx + 1}. ${typeIcon} *${p.name}* — ${fmtRp(p.price)}${p.originalPrice ? ' ~~' + fmtRp(p.originalPrice) + '~~' : ''}\n`
    txt += `   ${typeLabel} • Stok: ${stockLabel(p)}${avail ? '' : ' (Habis)'}\n`
    if (p.description) txt += `   ${p.description.substring(0, 80)}\n`
    txt += `\n`
  })
  return m.reply(txt.trim())
}

const COMMANDS = {
  addproduk: cmdAddproduk,
  editproduk: cmdEditproduk,
  hapusproduk: cmdHapusproduk,
  hapuslist: cmdHapuslist,
  kategori: cmdKategori,
  lihatproduk: cmdLihatproduk,
  list: cmdList,
  listproduk: cmdListproduk
}
const OWNER_ONLY = new Set(['addproduk', 'editproduk', 'hapusproduk', 'hapuslist'])

const config = {
  name: 'addproduk',
  alias: ['editproduk', 'hapusproduk', 'hapuslist', 'kategori', 'lihatproduk', 'list', 'listproduk', 'ddpr', 'dtp', 'hak', 'hpsl', 'kate', 'lih', 'lik'],
  category: 'store',
  description: 'Kelola toko: tambah/edit/hapus produk & info, katalog produk (owner untuk ubah data)',
  usage: '.addproduk <nama>|<harga>|<tipe>|<stok>|<deskripsi>|<kategori> | .listproduk [kategori] | .list [nomor]',
  isOwner: false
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
  if (m.isVideo === undefined) m.isVideo = __raraMt(m).includes('video') || /^video\//.test(__raraMm(m))
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ddpr': 'addproduk', 'dtp': 'editproduk', 'hak': 'hapusproduk', 'hpsl': 'hapuslist', 'kate': 'kategori', 'lih': 'lihatproduk', 'lik': 'listproduk' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const fn = COMMANDS[cmd]
  if (!fn) return m.reply(`Perintah tidak dikenal. Gunakan ${prefix}listproduk untuk katalog atau ${prefix}list untuk info toko.`)
  if (OWNER_ONLY.has(cmd) && ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  return fn(m, ctx, prefix)
}

handler.command = ['addproduk', 'editproduk', 'hapusproduk', 'hapuslist', 'kategori', 'lihatproduk', 'list', 'listproduk', 'ddpr', 'dtp', 'hak', 'hpsl', 'kate', 'lih', 'lik']
handler.help = ['addproduk <nama>|<harga>|<tipe>|<stok>|<deskripsi>|<kategori>', 'editproduk <nomor> <field> <nilai>', 'hapusproduk <nomor>', 'hapuslist <nomor>', 'kategori [add/del <nama>]', 'lihatproduk <nomor>', 'list [nomor]', 'listproduk [kategori]']
handler.tags = ['store']

module.exports = handler