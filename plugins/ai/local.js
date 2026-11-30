// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-local.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-local.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-local.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/aihelp.js, plugins/main/allmenucategory.js,
// plugins/main/shopping.js): tiga perkakas lokal tanpa API — aihelp mencari
// command AI berdasarkan keyword; allmenucategory menampilkan command per
// kategori; belanja menampilkan katalog toko, memesan produk, dan mengecek
// pesanan. Referensi membaca registry plugin bot dan lib toko proprietary Rara
// (rara-store.js: produk, order, pembayaran QRIS); rewrite ini memakai dataset
// lokal yang ditulis sendiri + toko in-memory (katalog dikelola owner lewat
// chat, pesanan berstatus pending sampai dikonfirmasi owner — tanpa pembayaran
// otomatis).
// Backend: tidak ada (lokal, tanpa API).
// State: toko in-memory (globalThis.__raraAiA2_shop) — katalog & pesanan HILANG
// saat bot restart. Tanpa pengumpulan kredensial.
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

// Katalog command AI hasil rewrite Fase 7 batch ini (lengkap) — dipakai aihelp.
const AI_CMDS = [
  { cmd: 'ai-blog', desc: 'Tulis artikel/blog post dengan AI' },
  { cmd: 'ai-email', desc: 'Tulis email/surat resmi dengan AI' },
  { cmd: 'ai-essay', desc: 'Tulis esai/artikel dengan AI' },
  { cmd: 'ai-social', desc: 'Buat caption/post media sosial dengan AI' },
  { cmd: 'ai-story', desc: 'Tulis cerita pendek dengan AI' },
  { cmd: 'aiseo', desc: 'Tulis konten SEO-friendly dengan AI' },
  { cmd: 'aiidea', desc: 'Ide/brainstorming dengan AI' },
  { cmd: 'ai-prompt', desc: 'Buat atau optimalkan prompt AI' },
  { cmd: 'ai-explainer', desc: 'Jelaskan topik apa pun dengan AI' },
  { cmd: 'ai-detector', desc: 'Deteksi apakah teks berpotensi ditulis AI' },
  { cmd: 'ai-code', desc: 'Generate/perbaiki kode dengan AI' },
  { cmd: 'ai-copilot', desc: 'Copilot: lanjutkan, refactor, atau jelaskan kode' },
  { cmd: 'ai-review', desc: 'Review kode dengan AI' },
  { cmd: 'aimath', desc: 'Selesaikan soal matematika dengan AI' },
  { cmd: 'ai-translate', desc: 'Terjemahkan teks dengan AI' },
  { cmd: 'ai-web', desc: 'Cari dan ringkas info dari web dengan AI' },
  { cmd: 'aibrowse', desc: 'Telusuri topik & buat ringkasan riset singkat' },
  { cmd: 'yuprav2', desc: 'Ngobrol dengan AI Yupra' },
  { cmd: 'yupraaiv2', desc: 'Ngobrol dengan AI Yupra (alias)' },
  { cmd: 'aivelynv2', desc: 'Ngobrol dengan AI Aivelyn' },
  { cmd: 'aliceaiv2', desc: 'Ngobrol dengan AI Alice (+gambar & caption TikTok)' },
  { cmd: 'allamv2', desc: 'Ngobrol dengan AI Allam' },
  { cmd: 'aoyov2', desc: 'Ngobrol dengan AI Aoyo' },
  { cmd: 'bardaiv2', desc: 'Ngobrol dengan AI Bard' },
  { cmd: 'blackboxv2', desc: 'Ngobrol dengan AI Blackbox (khusus kode)' },
  { cmd: 'cegptv2', desc: 'Ngobrol dengan AI C-GPT (logis)' },
  { cmd: 'chataiv2', desc: 'Ngobrol dengan ChatAI' },
  { cmd: 'chatbotaiv2', desc: 'Ngobrol dengan ChatBot AI' },
  { cmd: 'chatewherev2', desc: 'Ngobrol dengan ChatEveryWhere AI' },
  { cmd: 'conciseaiv2', desc: 'AI yang menjawab singkat & padat' },
  { cmd: 'deepaixemoz', desc: 'Ngobrol dengan DeepAI (mendalam)' },
  { cmd: 'deepseekv2', desc: 'Ngobrol dengan DeepSeek (dengan penalaran)' },
  { cmd: 'deepseekv4flash', desc: 'Ngobrol dengan DeepSeek V4 Flash (ingat sesi)' },
  { cmd: 'zelimg', desc: 'Generator gambar AI banyak gaya (alias: zimg)' },
  { cmd: 'zimg', desc: 'Generator gambar AI banyak gaya (alias zelimg)' },
  { cmd: 'ai-image', desc: 'Generate gambar dari teks' },
  { cmd: 'aiavatar', desc: 'Buat avatar/foto profil AI' },
  { cmd: 'anime2real', desc: 'Ubah foto anime jadi fotorealistik' },
  { cmd: 'ai-ocr', desc: 'Ekstrak teks dari gambar' },
  { cmd: 'aianalyze', desc: 'Analisis gambar/file dengan AI' },
  { cmd: 'aicaption', desc: 'Caption Instagram dari foto dengan AI' },
  { cmd: 'aiagentwawancara', desc: 'Latihan wawancara kerja bareng AI HRD' },
  { cmd: 'aiset', desc: 'Pengaturan AI bot (owner)' },
  { cmd: 'aihelp', desc: 'Cari command AI berdasarkan keyword' },
  { cmd: 'allmenucategory', desc: 'Tampilkan command dalam kategori tertentu' },
  { cmd: 'belanja', desc: 'Lihat katalog dan pesan produk dari toko' }
]

// Kategori menu — daftar kategori utama + sorotan perintah tiap kategori.
// Kategori 'ai' lengkap (katalog di atas); kategori lain berisi sorotan perintah
// umum bot, bukan daftar lengkap — ketik .menu untuk daftar lengkap bot.
const CATS = {
  ai: { desc: 'Kecerdasan buatan: chat, tulis, kode, gambar, vision', cmds: AI_CMDS.map((c) => c.cmd) },
  main: { desc: 'Perintah utama bot', cmds: ['menu', 'ping', 'speed', 'owner', 'donasi', 'runtime'] },
  downloader: { desc: 'Unduh video/audio dari berbagai platform', cmds: ['play', 'ytmp3', 'ytmp4', 'tiktok', 'instagram', 'facebook', 'spotify'] },
  sticker: { desc: 'Stiker & ubah media', cmds: ['sticker', 'stiker', 'toimg', 'tovideo', 'smeme', 'attp', 'ttp'] },
  game: { desc: 'Game & hiburan', cmds: ['tebakgambar', 'tebakkata', 'family100', 'suit', 'slot', 'tictactoe'] },
  group: { desc: 'Kelola grup', cmds: ['hidetag', 'kick', 'add', 'promote', 'demote', 'group', 'linkgroup', 'setname'] },
  tools: { desc: 'Perkakas serbaguna', cmds: ['translate', 'tts', 'qr', 'readmore', 'shortlink', 'calc', 'removebg'] },
  search: { desc: 'Cari informasi', cmds: ['google', 'pinterest', 'image', 'wikipedia', 'lirik', 'cuaca'] },
  fun: { desc: 'Seru-seruan', cmds: ['gombal', 'pantun', 'joke', 'meme', 'truth', 'dare'] },
  owner: { desc: 'Khusus owner', cmds: ['broadcast', 'leave', 'restart', 'update', 'block', 'unblock'] }
}

function shop() {
  if (!globalThis.__raraAiA2_shop) globalThis.__raraAiA2_shop = { products: new Map(), orders: [], seq: 1 }
  return globalThis.__raraAiA2_shop
}

const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const stockText = (s) => s === -1 ? 'Unlimited' : String(s)
const statusText = (s) => ({ pending: 'Menunggu konfirmasi', confirmed: 'Diterima - menunggu pembayaran', rejected: 'Ditolak', shipped: 'Dikirim', done: 'Selesai' }[s] || s)

const config = {
  name: 'ai-local',
  alias: ['aihelp', 'allmenucategory', 'belanja', 'all', 'bln'],
  category: 'ai',
  description: 'Perkakas lokal tanpa API: cari command AI (aihelp), menu per kategori (allmenucategory), toko (belanja)',
  usage: '.aihelp <keyword> | .allmenucategory [kategori] | .belanja [katalog|pesan|cek] | .belanja tambah (owner)'
}

async function handler(m, { text, command, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'all': 'allmenucategory', 'bln': 'belanja' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)

  if (cmd === 'aihelp') {
    if (!q) {
      return m.reply('🤖 *AI Help — Cari Command AI*\n\n`' + prefix + 'aihelp <keyword>`\nContoh: `' + prefix + 'aihelp gambar`\n`' + prefix + 'aihelp kode`\n`' + prefix + 'aihelp tulis`\n\nTotal command AI batch ini: ' + AI_CMDS.length + ' perintah.\nKetik `' + prefix + 'aihelp semua` untuk daftar lengkap.')
    }
    const kw = q.toLowerCase()
    const hits = kw === 'semua' || kw === 'all' || kw === 'list'
      ? AI_CMDS
      : AI_CMDS.filter((c) => c.cmd.includes(kw) || c.desc.toLowerCase().includes(kw))
    if (!hits.length) return m.reply('🤖 *AI Help*\n\nTidak ada command AI yang cocok dengan kata kunci *' + q.slice(0, 60) + '*.\n\nCoba: gambar, kode, tulis, chat, translate, wawancara.')
    const lines = ['🤖 *AI Help — ' + hits.length + ' hasil untuk "' + q.slice(0, 40) + '"*', '']
    for (const h of hits) lines.push('• `' + prefix + h.cmd + '` — ' + h.desc)
    lines.push('', '_Total command AI batch ini: ' + AI_CMDS.length + '._')
    return m.reply(lines.join('\n'))
  }

  if (cmd === 'allmenucategory') {
    const cat = q.toLowerCase()
    if (!cat) {
      const lines = ['📚 *Semua Kategori Menu*', '']
      for (const [k, v] of Object.entries(CATS)) lines.push('• *' + k + '* — ' + v.desc + ' (' + v.cmds.length + ' perintah)')
      lines.push('', 'Lihat isi kategori:\n`' + prefix + 'allmenucategory ai`\n`' + prefix + 'allmenucategory downloader`')
      return m.reply(lines.join('\n'))
    }
    const c = CATS[cat]
    if (!c) {
      const keys = Object.keys(CATS).join(', ')
      return m.reply('📚 Kategori *' + q.slice(0, 40) + '* tidak ditemukan.\n\nKategori tersedia: ' + keys)
    }
    const lines = ['📚 *Kategori: ' + cat + '* — ' + c.desc, '']
    for (const c2 of c.cmds) lines.push('• `' + prefix + c2 + '`')
    if (cat !== 'ai') lines.push('', '_Sorotan perintah — ketik .menu untuk daftar lengkap bot._')
    return m.reply(lines.join('\n'))
  }

  if (cmd === 'belanja') {
    const s = shop()
    const args = q.split(/\s+/).filter(Boolean)
    const action = (args[0] || 'katalog').toLowerCase()

    if (action === 'katalog' || action === 'list' || action === 'all') {
      const products = [...s.products.values()]
      if (!products.length) {
        return m.reply('🛒 *Katalog Toko*\n\nToko belum punya produk.\n\n' + (m.isOwner ? 'Owner bisa menambah produk:\n`' + prefix + 'belanja tambah Nama Produk | 25000 | Kategori | 10`' : 'Silakan cek lagi nanti, atau hubungi owner.'))
      }
      const cats = [...new Set(products.map((p) => p.category))]
      const lines = ['🛒 *Katalog Toko*', '']
      for (const cat of cats) {
        lines.push('*' + cat + '* (' + products.filter((p) => p.category === cat).length + ' produk)')
        for (const p of products.filter((p) => p.category === cat)) lines.push('• `' + p.id + '` — ' + p.name + ' — ' + rupiah(p.price) + ' — stok: ' + stockText(p.stock))
      }
      lines.push('', 'Detail: `' + prefix + 'belanja detail <id>`', 'Pesan: `' + prefix + 'belanja pesan <id> [jumlah]`', 'Pesananmu: `' + prefix + 'belanja cek`')
      return m.reply(lines.join('\n'))
    }

    if (action === 'detail') {
      const p = s.products.get(args[1])
      if (!p) return m.reply('🛒 Produk tidak ditemukan: ' + (args[1] || '(kosong)') + '\n\nLihat katalog: `' + prefix + 'belanja katalog`')
      return m.reply('🛒 *Detail Produk*\n\n▪ ID: ' + p.id + '\n▪ Nama: ' + p.name + '\n▪ Harga: ' + rupiah(p.price) + '\n▪ Kategori: ' + p.category + '\n▪ Stok: ' + stockText(p.stock) + '\n\nPesan: `' + prefix + 'belanja pesan ' + p.id + ' [jumlah]`')
    }

    if (action === 'pesan' || action === 'order' || action === 'beli') {
      const p = s.products.get(args[1])
      if (!p) return m.reply('🛒 Format: `' + prefix + 'belanja pesan <id produk> [jumlah] [catatan]`\n\nLihat katalog dulu: `' + prefix + 'belanja katalog`')
      const qty = Math.max(1, parseInt(args[2]) || 1)
      const note = args.slice(3).join(' ').trim()
      if (p.stock !== -1 && p.stock < qty) return m.reply('🛒 Stok *' + p.name + '* tidak cukup (tersisa ' + p.stock + ').')
      if (p.stock !== -1) p.stock -= qty
      const id = 'ORD-' + String(s.seq++).padStart(4, '0')
      const order = { id, productId: p.id, productName: p.name, buyer: m.sender || m.chat, buyerName: m.pushName || '', qty, total: p.price * qty, status: 'pending', note, createdAt: Date.now() }
      s.orders.push(order)
      return m.reply('🛒 *Pesanan Baru*\n\n▪ ID: ' + id + '\n▪ Produk: ' + p.name + '\n▪ Jumlah: ' + qty + 'x\n▪ Total: ' + rupiah(order.total) + '\n▪ Status: ' + statusText(order.status) + '\n' + (note ? '▪ Catatan: ' + note + '\n' : '') + '\n_Hubungi owner untuk konfirmasi & pembayaran._')
    }

    if (action === 'cek' || action === 'pesanan') {
      if (args[1]) {
        const o = s.orders.find((x) => x.id.toLowerCase() === args[1].toLowerCase())
        if (!o) return m.reply('🛒 Pesanan tidak ditemukan: ' + args[1])
        if (!m.isOwner && o.buyer !== (m.sender || m.chat)) return m.reply('🛒 Pesanan itu bukan milikmu.')
        return m.reply('🛒 *Detail Pesanan*\n\n▪ ID: ' + o.id + '\n▪ Produk: ' + o.productName + ' (' + o.qty + 'x)\n▪ Total: ' + rupiah(o.total) + '\n▪ Status: ' + statusText(o.status) + '\n' + (o.note ? '▪ Catatan: ' + o.note + '\n' : '') + '▪ Tanggal: ' + new Date(o.createdAt).toLocaleString('id-ID'))
      }
      const mine = s.orders.filter((o) => o.buyer === (m.sender || m.chat))
      const list = m.isOwner ? s.orders : mine
      if (!list.length) return m.reply('🛒 Kamu belum punya pesanan. Ketik `' + prefix + 'belanja katalog` untuk lihat produk.')
      const lines = ['🛒 *' + (m.isOwner ? 'Semua Pesanan' : 'Pesananmu') + '*', '']
      for (const o of list.slice(-10)) lines.push('• ' + o.id + ' — ' + o.productName + ' (' + o.qty + 'x) = ' + rupiah(o.total) + ' — ' + statusText(o.status))
      lines.push('', 'Detail: `' + prefix + 'belanja cek <id pesanan>`')
      return m.reply(lines.join('\n'))
    }

    if (action === 'tambah' || action === 'add') {
      if (!m.isOwner) return m.reply('❌ Hanya owner yang bisa menambah produk.')
      const rest = q.slice(action.length).trim()
      const parts = rest.split('|').map((x) => x.trim())
      if (parts.length < 2 || !parts[0] || !/^\d+$/.test(parts[1])) {
        return m.reply('🛒 *Tambah Produk (owner)*\n\nFormat:\n`' + prefix + 'belanja tambah Nama Produk | harga | kategori | stok`\nContoh:\n`' + prefix + 'belanja tambah Kopi Gula Aren 1L | 25000 | Minuman | 10`\n\nStok `-1` = unlimited. Kategori & stok boleh dikosongkan.')
      }
      const id = 'PRD-' + String(s.products.size + 1).padStart(3, '0')
      s.products.set(id, { id, name: parts[0].slice(0, 80), price: parseInt(parts[1]), category: parts[2] || 'Umum', stock: parts[3] === undefined || parts[3] === '' ? -1 : parseInt(parts[3]) || 0 })
      return m.reply('🛒 Produk ditambahkan:\n\n▪ ID: ' + id + '\n▪ Nama: ' + parts[0] + '\n▪ Harga: ' + rupiah(parts[1]) + '\n▪ Kategori: ' + (parts[2] || 'Umum') + '\n▪ Stok: ' + stockText(parts[3] === undefined || parts[3] === '' ? -1 : parseInt(parts[3]) || 0) + '\n\n_Katalog & pesanan tersimpan di memori — hilang saat bot restart._')
    }

    if (action === 'hapus' || action === 'del' || action === 'delete') {
      if (!m.isOwner) return m.reply('❌ Hanya owner yang bisa menghapus produk.')
      if (!s.products.delete(args[1])) return m.reply('🛒 Produk tidak ditemukan: ' + (args[1] || '(kosong)'))
      return m.reply('🛒 Produk `' + args[1] + '` dihapus dari katalog.')
    }

    return m.reply('🛒 *Belanja*\n\n`' + prefix + 'belanja katalog` — lihat produk\n`' + prefix + 'belanja detail <id>` — detail produk\n`' + prefix + 'belanja pesan <id> [jumlah]` — pesan produk\n`' + prefix + 'belanja cek` — pesananmu\n' + (m.isOwner ? '`' + prefix + 'belanja tambah Nama | harga | kategori | stok` — tambah produk\n`' + prefix + 'belanja hapus <id>` — hapus produk' : ''))
  }
}

handler.command = ['aihelp', 'allmenucategory', 'belanja', 'all', 'bln']
handler.help = ['aihelp <keyword>', 'allmenucategory [kategori]', 'belanja katalog', 'belanja pesan <id> [jumlah]', 'belanja cek']
handler.tags = ['ai']

module.exports = handler