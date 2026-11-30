// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-edu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-edu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-edu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: paraphrase (education/paraphrase.js) — parafrase lokal
// dengan substitusi sinonim; sitasi (education/citation.js) — format sitasi
// APA/MLA/IEEE/Chicago dari URL/judul; tipsharian — tips acak per kategori;
// resepid (food/indonesianrecipes.js) — cari/acak resep Indonesia per kategori
// atau ID (data resep ditulis sendiri dari pengetahuan umum, BUKAN salinan
// file data Rara); tutorku (education/mytutor.js) & skripsiku
// (education/skripsiku.js) — tutor & bantuan skripsi via AI teks.
// AI memakai endpoint publik tanpa key (apiii-xrina.my.id/ai/blackbox-ai,
// pola yang sama dipakai rewrite Wave 1 batch other-B, terverifikasi live
// dari VPS 2026-11-29) — bukan key Rara.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const AI_URL = 'https://apiii-xrina.my.id/ai/blackbox-ai'
async function askAI(prompt) {
  const q = String(prompt || '').trim()
  if (!q) throw new Error('prompt kosong')
  let lastErr = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 45000)
      let res
      try { res = await fetch(AI_URL + '?text=' + encodeURIComponent(q.slice(0, 4000)), { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal }) } finally { clearTimeout(timer) }
      const body = await res.text()
      let data = null
      try { data = JSON.parse(body) } catch {}
      const ans = (data && (data?.data?.response || data?.result || data?.answer || data?.data)) || ''
      if (typeof ans === 'string' && ans.trim()) return ans.trim()
      if (res.status === 403 || res.status === 429 || res.status >= 500) { lastErr = new Error('AI sibuk (HTTP ' + res.status + ')'); await sleep(1500 * (attempt + 1)); continue }
      throw new Error('AI tidak mengembalikan jawaban')
    } catch (e) {
      lastErr = e
      if (attempt < 2) await sleep(1200 * (attempt + 1))
    }
  }
  throw lastErr || new Error('AI gagal')
}

const config = {
  name: 'paraphrase',
  alias: ['paraphrase', 'sitasi', 'tipsharian', 'resepid', 'tutorku', 'skripsiku', 'para', 'tips', 'rspd', 'ttrk', 'skr'],
  category: 'other',
  description: 'Parafrase, sitasi, tips harian, resep ID, tutor & skripsi',
  usage: '.paraphrase <teks> | .sitasi <style> <url/judul> | .tipsharian [kategori] | .resepid <nama>|acak|kategori <nama>|<id> | .tutorku <matkul> <pertanyaan> | .skripsiku <judul|outline|review|referensi> <input>'
}

// --- Paraphrase: peta sinonim Indonesia (ditulis sendiri) ---
const SYN = {
  sangat: ['amat', 'sungguh', 'benar-benar'], bagus: ['baik', 'bagus sekali', 'menarik'], besar: ['luas', 'raksasa', 'jumbo'],
  kecil: ['mungil', 'mini', 'ringkas'], cepat: ['kilat', 'gesit', 'sigap'], lambat: ['pelan', 'perlahan', 'santai'],
  penting: ['krusial', 'vital', 'esensial'], baik: ['bagus', 'positif', 'bermanfaat'], buruk: ['jelek', 'negatif', 'tidak baik'],
  membuat: ['menciptakan', 'menghasilkan', 'membangun'], menggunakan: ['memakai', 'memanfaatkan', 'menggunakan'],
  melihat: ['memandang', 'mengamati', 'menyaksikan'], mengatakan: ['menyatakan', 'mengungkapkan', 'menuturkan'],
  orang: ['individu', 'seseorang'], rumah: ['hunian', 'tempat tinggal'], makanan: ['hidangan', 'kuliner'],
  belajar: ['menuntut ilmu', 'mempelajari'], bekerja: ['berkarya', 'berprofesi'], mulai: ['memulai', 'mengawali'],
  selesai: ['tuntas', 'rampung', 'berakhir'], sulit: ['sukar', 'rumit', 'pelik'], mudah: ['gampang', 'sederhana', 'praktis'],
  baru: ['teranyar', 'mutakhir'], lama: ['dahulu', 'kuno', 'lawas'], indah: ['cantik', 'elok', 'menawan'],
  senang: ['gembira', 'bahagia', 'suka cita'], sedih: ['murung', 'duka', 'pilu'], kuat: ['tangguh', 'kokoh', 'perkasa'],
  pintar: ['cerdas', 'pandai', 'jenius'], banyak: ['berlimpah', 'melimpah', 'sejumlah besar'], sedikit: ['minim', 'secuil', 'terbatas']
}
const TIPS = {
  produktif: ['Kerjakan tugas tersulit di 2 jam pertama setelah bangun.', 'Pecah tugas besar jadi potongan 25 menit (teknik Pomodoro).', 'Tulis 3 prioritas utama sebelum membuka ponsel pagi hari.'],
  sehat: ['Minum segelas air putih begitu bangun tidur.', 'Jalan kaki 30 menit sehari sudah cukup menjaga kebugaran.', 'Kurangi gula tambahan, ganti camilan dengan buah.'],
  keuangan: ['Sisihkan 10% penghasilan begitu gajian, sebelum dibelanjakan.', 'Catat pengeluaran harian selama seminggu untuk melihat kebocoran.', 'Punya dana darurat 3x pengeluaran bulanan itu target awal yang realistis.'],
  belajar: ['Ulangi materi 24 jam setelah pertama dipelajari agar menempel.', 'Jelaskan kembali dengan kata sendiri — kalau bisa menjelaskan, berarti paham.', 'Belajar 30 menit tiap hari lebih efektif daripada 5 jam semalam.'],
  motivasi: ['Kemajuan kecil tiap hari tetap kemajuan. Jangan remehkan 1%.', 'Bandingkan dirimu dengan dirimu kemarin, bukan dengan orang lain.', 'Mulai saja dulu 5 menit — momentum biasanya menyusul.']
}
const KATEGORI_LIST = Object.keys(TIPS)
const RECIPES = [
  { id: 1, name: 'Nasi Goreng', cat: 'utama', bahan: 'Nasi putih dingin 2 piring, telur 1 butir, bawang merah 3, bawang putih 2, cabai 2, kecap manis 2 sdm, garam, minyak', langkah: 'Tumis bawang & cabai, masukkan telur orak-arik, masukkan nasi, tambah kecap & garam, aduk sampai rata & harum.' },
  { id: 2, name: 'Rendang Daging', cat: 'utama', bahan: 'Daging sapi 500g, santan 1L, bumbu rendang (lengkuas, serai, daun jeruk, cabai, bawang), garam', langkah: 'Tumis bumbu sampai harum, masukkan daging & santan, masak api kecil 2-3 jam sampai kuah mengering & berminyak.' },
  { id: 3, name: 'Soto Ayam', cat: 'sup', bahan: 'Ayam 500g, kunyit, jahe, serai, daun jeruk, soun, tauge, telur rebus, bawang goreng', langkah: 'Rebus ayam dengan bumbu halus, suwir ayam, sajikan kuah panas dengan soun, tauge, telur & bawang goreng.' },
  { id: 4, name: 'Gado-Gado', cat: 'sayur', bahan: 'Sayuran rebus (kangkung, tauge, kentang, wortel), telur rebus, tahu, tempe, lontong, saus kacang', langkah: 'Tata sayuran & lontong di piring, siram saus kacang, taburi bawang goreng & kerupuk.' },
  { id: 5, name: 'Ayam Goreng Kalasan', cat: 'utama', bahan: 'Ayam 1 ekor potong, bawang putih, ketumbar, kunyit, air kelapa, garam, gula merah', langkah: 'Ungkep ayam dengan bumbu & air kelapa sampai meresap, lalu goreng sampai keemasan.' },
  { id: 6, name: 'Sayur Asem', cat: 'sup', bahan: 'Kacang panjang, jagung, labu siam, melinjo, asam jawa, bawang merah, cabai, terasi', langkah: 'Rebus semua bahan dengan bumbu, masak sampai sayur empuk, sajikan hangat.' },
  { id: 7, name: 'Es Cendol', cat: 'minuman', bahan: 'Cendol hijau, santan, gula merah cair, es batu', langkah: 'Tata cendol di gelas, tuang santan & gula merah, tambah es batu.' },
  { id: 8, name: 'Klepon', cat: 'camilan', bahan: 'Tepung ketan 250g, gula merah sisir, kelapa parut, air hangat, pewarna pandan', langkah: 'Uleni tepung dengan air pandan, isi gula merah, bentuk bulat, rebus sampai mengapung, gulingkan di kelapa parut.' },
  { id: 9, name: 'Martabak Manis', cat: 'camilan', bahan: 'Tepung terigu 250g, gula, ragi, telur, susu, mentega, meses/keju/kacang', langkah: 'Adoni & diamkan 1 jam, panggang di wajan teflon, oles mentega, taburi topping, lipat.' },
  { id: 10, name: 'Bakso Sapi', cat: 'sup', bahan: 'Daging sapi giling 500g, tepung tapioka, bawang putih, es batu, garam, merica', langkah: 'Giling daging dengan es & bumbu, bentuk bulatan, rebus dalam air mendidih sampai mengapung.' },
  { id: 11, name: 'Pecel Lele', cat: 'utama', bahan: 'Lele 4 ekor, sambal terasi, kemangi, timun, nasi hangat', langkah: 'Goreng lele sampai garing, sajikan dengan sambal, lalapan & nasi.' },
  { id: 12, name: 'Opor Ayam', cat: 'utama', bahan: 'Ayam 1 ekor, santan, kunyit, ketumbar, bawang, serai, daun salam', langkah: 'Tumis bumbu, masukkan ayam & santan, masak api kecil sampai ayam empuk & kuah mengental.' }
]
const CATEGORIES = [...new Set(RECIPES.map((r) => r.cat))]
function formatRecipe(r) {
  return '🍲 *Resep: ' + r.name + '* (ID ' + r.id + ' • ' + r.cat + ')\n\n*Bahan:*\n' + r.bahan + '\n\n*Langkah:*\n' + r.langkah
}
const SUBJECTS = {
  matematika: 'Matematika', fisika: 'Fisika', kimia: 'Kimia', biologi: 'Biologi', bahasa: 'Bahasa',
  inggris: 'Bahasa Inggris', indonesia: 'Bahasa Indonesia', sejarah: 'Sejarah', ekonomi: 'Ekonomi',
  informatika: 'Informatika', hukum: 'Hukum', akuntansi: 'Akuntansi', manajemen: 'Manajemen'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'para': 'paraphrase', 'rspd': 'resepid', 'skr': 'skripsiku', 'tips': 'tipsharian', 'ttrk': 'tutorku' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')

  if (cmd === 'paraphrase') {
    if (text.length < 20) return m.reply('✍️ *Paraphrase*\n\nTeks terlalu pendek! Minimal 20 karakter.')
    if (text.length > 3000) return m.reply('✍️ *Paraphrase*\n\nTeks terlalu panjang! Maksimal 3000 karakter.')
    const out = text.split(/(\s+)/).map((tok) => {
      const low = tok.toLowerCase().replace(/[^a-z]/g, '')
      const list = SYN[low]
      if (!list || Math.random() > 0.6) return tok
      const rep = list[Math.floor(Math.random() * list.length)]
      const cap = /^[A-Z]/.test(tok)
      return (cap ? rep[0].toUpperCase() + rep.slice(1) : rep) + tok.slice(low.length)
    }).join('')
    return m.reply('✍️ *Paraphrase*\n\n' + out + '\n\n_Parafrase lokal (substitusi sinonim)._')
  }

  if (cmd === 'sitasi') {
    const parts = text.split(/\s+/)
    const style = (parts[0] || 'apa').toLowerCase()
    const input = parts.slice(1).join(' ')
    if (!input) return m.reply('📚 *Sitasi*\n\nFormat: ' + p + 'sitasi <apa|mla|ieee|chicago> <url/judul>\n\nContoh: ' + p + 'sitasi apa https://example.com/artikel')
    if (!['apa', 'mla', 'ieee', 'chicago'].includes(style)) return m.reply('📚 Style tidak dikenal: ' + style + '\n\nStyle: apa, mla, ieee, chicago')
    let title = input; let author = ''; let year = new Date().getFullYear(); let url = ''
    if (/^https?:\/\//i.test(input)) {
      url = input
      try {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 10000)
        const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal }).finally(() => clearTimeout(timer))
        const html = await res.text()
        const mt = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html) || /<title>([^<]+)<\/title>/i.exec(html)
        if (mt) title = mt[1].trim()
        const ma = /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i.exec(html)
        if (ma) author = ma[1].trim()
      } catch {}
    }
    const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    let cite = ''
    if (style === 'apa') cite = (author ? author + ' ' : '') + '(' + year + '). ' + title + '.' + (url ? ' ' + url : '') + ' [diakses ' + today + '].'
    else if (style === 'mla') cite = (author ? author + '. ' : '') + '"' + title + '." ' + (url || 'Tanpa URL') + ', ' + year + '.'
    else if (style === 'ieee') cite = (author ? author + ', ' : '') + '"' + title + '," ' + (url || 'Tanpa URL') + ', ' + year + '.'
    else cite = (author ? author + '. ' : '') + '"' + title + '." Diakses ' + today + '. ' + (url || '')
    return m.reply('📚 *Sitasi (' + style.toUpperCase() + ')*\n\n' + cite)
  }

  if (cmd === 'tipsharian') {
    const kat = text.toLowerCase()
    if (!kat) {
      const randomKat = KATEGORI_LIST[Math.floor(Math.random() * KATEGORI_LIST.length)]
      const tip = TIPS[randomKat][Math.floor(Math.random() * TIPS[randomKat].length)]
      return m.reply('💡 *Tips Harian — ' + randomKat + '*\n\n' + tip + '\n\nKategori: ' + KATEGORI_LIST.join(', '))
    }
    if (!TIPS[kat]) return m.reply('💡 *Tips Harian*\n\nKategori tidak ditemukan: ' + kat + '\nTersedia: ' + KATEGORI_LIST.join(', '))
    const tip = TIPS[kat][Math.floor(Math.random() * TIPS[kat].length)]
    return m.reply('💡 *Tips: ' + kat + '*\n\n' + tip)
  }

  if (cmd === 'resepid') {
    if (!text) return m.reply('🍲 *Resep Indonesia*\n\n' + p + 'resepid <nama> — cari resep\n' + p + 'resepid acak — resep random\n' + p + 'resepid kategori <nama> — resep per kategori\n' + p + 'resepid <id> — resep by ID (1-' + RECIPES.length + ')\n\nKategori: ' + CATEGORIES.join(', '))
    const low = text.toLowerCase()
    if (low === 'acak' || low === 'random') {
      const recipe = RECIPES[Math.floor(Math.random() * RECIPES.length)]
      return m.reply(formatRecipe(recipe))
    }
    if (low.startsWith('kategori')) {
      const q = esc(text.slice(8)).toLowerCase()
      if (!q) return m.reply('🍲 Kategori tersedia: ' + CATEGORIES.join(', '))
      const pool = RECIPES.filter((r) => r.cat === q)
      if (!pool.length) return m.reply('🍲 Kategori "' + q + '" tidak ditemukan.\n\nTersedia: ' + CATEGORIES.join(', '))
      return m.reply('🍲 *Kategori: ' + q + '*\n\n' + pool.map((r) => r.id + '. ' + r.name).join('\n') + '\n\nLihat resep: ' + p + 'resepid <id>')
    }
    if (/^\d+$/.test(text)) {
      const recipe = RECIPES.find((r) => r.id === parseInt(text, 10))
      if (!recipe) return m.reply('🍲 Resep ID ' + text + ' tidak ditemukan.\n\nTotal resep: ' + RECIPES.length + '\nRange ID: 1-' + RECIPES.length)
      return m.reply(formatRecipe(recipe))
    }
    const results = RECIPES.filter((r) => r.name.toLowerCase().includes(low))
    if (!results.length) return m.reply('🍲 Resep "' + text + '" tidak ditemukan.\n\nCoba: `' + p + 'resepid acak` untuk resep random, atau `' + p + 'resepid kategori` untuk lihat kategori.')
    return m.reply(formatRecipe(results[0]))
  }

  if (cmd === 'tutorku') {
    const parts = text.split(/\s+/)
    const subjectKey = (parts[0] || '').toLowerCase()
    const question = parts.slice(1).join(' ')
    const subject = SUBJECTS[subjectKey]
    if (!subject) return m.reply('🎓 *Tutorku*\n\nFormat: ' + p + 'tutorku <mata kuliah> <pertanyaan>\n\nMata kuliah: ' + Object.keys(SUBJECTS).join(', '))
    if (!question) return m.reply('🎓 *Tutorku - ' + subject + '*\n\nTulis pertanyaanmu.\n\nContoh: ' + p + 'tutorku matematika apa itu turunan?')
    try {
      const result = await askAI('Kamu adalah tutor ' + subject + ' yang sabar dan jelas. Jawab pertanyaan berikut dalam Bahasa Indonesia dengan penjelasan langkah demi langkah dan contoh bila perlu. Pertanyaan: ' + question)
      return m.reply('🎓 *Tutorku - ' + subject + '*\n\n' + result)
    } catch (e) { return m.reply('❌ Gagal nih: ' + String(e?.message || e).slice(0, 120)) }
  }

  if (cmd === 'skripsiku') {
    const parts = text.split(/\s+/)
    const sub = (parts[0] || '').toLowerCase()
    const input = parts.slice(1).join(' ')
    const HELP = '📝 *Skripsiku*\n\n' + p + 'skripsiku judul <topik> — ide judul\n' + p + 'skripsiku outline <judul> — kerangka bab\n' + p + 'skripsiku review <teks> — review tulisan\n' + p + 'skripsiku referensi <topik> — ide referensi'
    if (!['judul', 'outline', 'review', 'referensi'].includes(sub)) return m.reply(HELP)
    if (!input) return m.reply('📝 Beri input dulu.\n\nContoh: ' + p + 'skripsiku ' + sub + ' ...')
    const prompts = {
      judul: 'Buatkan 5 ide judul skripsi yang spesifik dan menarik tentang topik berikut, lengkap dengan alasan singkat tiap judul. Topik: ' + input,
      outline: 'Buatkan outline/kerangka bab skripsi (BAB I-V) untuk judul berikut, dengan poin-poin isi tiap bab. Judul: ' + input,
      review: 'Review tulisan akademik berikut: beri masukan tentang struktur, kejelasan, dan hal yang bisa diperbaiki. Tulis dalam Bahasa Indonesia. Teks: ' + input,
      referensi: 'Sebutkan jenis-jenis referensi (buku, jurnal, sumber) yang relevan untuk topik berikut dan kata kunci pencariannya. Topik: ' + input
    }
    const labels = { judul: 'Ide Judul', outline: 'Outline', review: 'Review', referensi: 'Referensi' }
    try {
      const result = await askAI(prompts[sub])
      return m.reply('📝 *Skripsiku - ' + labels[sub] + '*\n\n' + input.slice(0, 200) + '\n\n' + result)
    } catch (e) { return m.reply('❌ Gagal generate nih: ' + String(e?.message || e).slice(0, 120)) }
  }

  return m.reply('📚 *Edu*\n\n' + p + 'paraphrase <teks>\n' + p + 'sitasi <style> <url/judul>\n' + p + 'tipsharian [kategori]\n' + p + 'resepid <nama>|acak|kategori|<id>\n' + p + 'tutorku <matkul> <pertanyaan>\n' + p + 'skripsiku <judul|outline|review|referensi> <input>')
}

handler.command = ['paraphrase', 'sitasi', 'tipsharian', 'resepid', 'tutorku', 'skripsiku', 'para', 'rspd', 'skr', 'tips', 'ttrk']
handler.help = ['paraphrase <teks>', 'sitasi <style> <url/judul>', 'tipsharian [kategori]', 'resepid <nama>|acak|kategori|<id>', 'tutorku <matkul> <pertanyaan>', 'skripsiku <sub> <input>']
handler.tags = ['other']
module.exports = handler