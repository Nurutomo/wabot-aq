// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-life.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-life.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-life.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: daftarotomatis (daftar + verifikasi anti-bot), expensetrack
// (catat pengeluaran), langganan (tracker langganan), lostfound (papan barang
// hilang/temuan), moodtrack (jurnal mood), mylimit (cek sisa limit bot),
// languagemenubot (preferensi bahasa bot per chat).
// Catatan: API captcha eksternal sumber (api.no-api.com / textcaptcha) mati dari
// VPS — verifikasi memakai tantangan hitung lokal. Penyimpanan di
// global.db.data.raraOtherFun dengan fallback memori.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.life = db.data.raraOtherFun.life || {}
      return db.data.raraOtherFun.life
    }
  } catch {}
  MEM.life = MEM.life || {}
  return MEM.life
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
function parseMoney(s) {
  const t = String(s || '').trim().toLowerCase()
  const mult = t.endsWith('rb') || t.endsWith('k') ? 1000 : t.endsWith('jt') ? 1000000 : 1
  const num = parseFloat(t.replace(/[^0-9.]/g, ''))
  return isNaN(num) ? null : Math.round(num * mult)
}
function todayKey() {
  const d = new Date(Date.now() + 7 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
function dateID(ts) {
  const d = new Date(ts)
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
}
const MOODS = { senang: '😊', sedih: '😢', marah: '😠', tenang: '😌', lelah: '😴', semangat: '🔥', cemas: '😟', biasa: '😐' }

const COMMANDS = ['daftarotomatis', 'expensetrack', 'langganan', 'lostfound', 'moodtrack', 'mylimit', 'languagemenubot']
const config = { name: 'daftarotomatis', alias: [...COMMANDS.slice(1), 'expe', 'lan', 'los', 'mdt', 'myl', 'lang'], category: 'utility', description: 'Daftar otomatis, pengeluaran, langganan, lost-found, mood, limit & bahasa', usage: 'daftarotomatis · expensetrack · langganan · lostfound · moodtrack · mylimit · languagemenubot' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'expe': 'expensetrack', 'lan': 'langganan', 'lang': 'languagemenubot', 'los': 'lostfound', 'mdt': 'moodtrack', 'myl': 'mylimit' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()
  const low = text.toLowerCase()

  if (cmd === 'daftarotomatis') {
    const key = 'captcha:' + m.sender
    const users = (() => { try { return global.db?.data?.users || {} } catch { return {} } })()
    const me = users[m.sender]
    if (me?.registered) { await m.reply(`✅ Kamu sudah terdaftar sebagai *${me.name || m.pushName || 'User'}*.\n\nTidak perlu daftar lagi.`); return }
    if (!st[key]) {
      const a = 2 + Math.floor(Math.random() * 9)
      const b = 2 + Math.floor(Math.random() * 9)
      st[key] = { a, b, ans: a + b }
      await m.reply(`📝 *DAFTAR OTOMATIS*\n\nVerifikasi dulu — jawab soal ini:\n\n*${a} + ${b} = ?*\n\nBalas: ${p}daftarotomatis <jawaban> <nama>|<umur>\nContoh: ${p}daftarotomatis ${a + b} Budi|20`)
      return
    }
    const parts = text.split(/\s+/)
    const jawab = parseInt(parts[0], 10)
    if (isNaN(jawab)) { await m.reply(`📝 Jawab dulu soalnya: ${st[key].a} + ${st[key].b} = ?\n\nFormat: ${p}daftarotomatis <jawaban> <nama>|<umur>`); return }
    if (jawab !== st[key].ans) { delete st[key]; await m.reply('❌ Jawaban salah. Ketik lagi ' + p + 'daftarotomatis untuk soal baru.'); return }
    const rest = parts.slice(1).join(' ')
    const [nama, umur] = rest.split('|').map((s) => s?.trim())
    if (!nama || !umur || isNaN(parseInt(umur, 10))) { await m.reply(`✅ Jawaban benar! Sekarang lengkapi:\n\n${p}daftarotomatis ${jawab} <nama>|<umur>\nContoh: ${p}daftarotomatis ${jawab} Budi|20`); return }
    delete st[key]
    try {
      if (global.db?.data) {
        global.db.data.users = global.db.data.users || {}
        global.db.data.users[m.sender] = { ...(global.db.data.users[m.sender] || {}), name: nama, age: parseInt(umur, 10), registered: true, regTime: Date.now() }
      }
    } catch {}
    await m.reply(`🎉 *PENDAFTARAN BERHASIL*\n\nNama: ${nama}\nUmur: ${umur} tahun\n\nSelamat datang! Sekarang kamu bisa memakai fitur bot yang butuh pendaftaran.`)
    return
  }

  if (cmd === 'expensetrack') {
    const key = 'exp:' + m.sender
    if (low.startsWith('tambah ')) {
      const rest = text.slice(7).trim()
      const [amtS, ...descParts] = rest.split(/\s+/)
      const amt = parseMoney(amtS)
      const desc = descParts.join(' ') || 'Pengeluaran'
      if (amt === null || amt <= 0) { await m.reply(`Cara: ${p}expensetrack tambah <jumlah> <keterangan>\nContoh: ${p}expensetrack tambah 15rb makan siang\nContoh: ${p}expensetrack tambah 50000 bensin`); return }
      st[key] = st[key] || []
      st[key].push({ amt, desc, date: todayKey() })
      const total = st[key].reduce((s, x) => s + x.amt, 0)
      await m.reply(`✅ Dicatat: ${desc} — ${fmtRp(amt)}\nTotal pengeluaranmu: ${fmtRp(total)} (${st[key].length} catatan)`)
      return
    }
    if (low === 'total' || low === 'list' || low === 'riwayat' || !text) {
      const list = st[key] || []
      if (!list.length) { await m.reply(`💸 *EXPENSE TRACK*\n\nBelum ada catatan.\n\n${p}expensetrack tambah <jumlah> <keterangan>\nContoh: ${p}expensetrack tambah 15rb makan siang`); return }
      const total = list.reduce((s, x) => s + x.amt, 0)
      const lines = list.slice(-10).map((x, i) => `${i + 1}. ${x.desc} — ${fmtRp(x.amt)} (${x.date})`).join('\n')
      await m.reply(`💸 *EXPENSE TRACK* — Total ${fmtRp(total)}\n\n${lines}`)
      return
    }
    if (low === 'reset') { st[key] = []; await m.reply('🗑️ Semua catatan pengeluaranmu dihapus.'); return }
    await m.reply(`💸 *EXPENSE TRACK*\n\n${p}expensetrack tambah <jumlah> <keterangan>\n${p}expensetrack list — lihat catatan\n${p}expensetrack reset — hapus semua`)
    return
  }

  if (cmd === 'langganan') {
    const key = 'sub:' + m.sender
    if (low.startsWith('add ') || low.startsWith('tambah ')) {
      const rest = text.replace(/^(add|tambah)\s+/i, '').trim()
      const [nama, hargaS, tgl] = rest.split('|').map((s) => s?.trim())
      const harga = parseMoney(hargaS || '')
      if (!nama || harga === null || !tgl || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
        await m.reply(`Cara: ${p}langganan add <nama>|<harga>|<tanggal jatuh tempo YYYY-MM-DD>\nContoh: ${p}langganan add Netflix|54000|2026-12-15`)
        return
      }
      st[key] = st[key] || []
      st[key].push({ nama, harga, tgl })
      await m.reply(`✅ Langganan ${nama} ditambahkan: ${fmtRp(harga)}/bulan, jatuh tempo ${tgl}.`)
      return
    }
    if (low.startsWith('hapus ') || low.startsWith('remove ')) {
      const nama = text.replace(/^(hapus|remove)\s+/i, '').trim().toLowerCase()
      st[key] = (st[key] || []).filter((s) => s.nama.toLowerCase() !== nama)
      await m.reply(`🗑️ Langganan ${nama} dihapus (bila ada).`)
      return
    }
    if (low === 'total') {
      const list = st[key] || []
      const total = list.reduce((s, x) => s + x.harga, 0)
      await m.reply(`💳 *LANGGANAN — TOTAL*\n\n${list.length} langganan aktif.\nTotal per bulan: *${fmtRp(total)}*\nTotal per tahun: *${fmtRp(total * 12)}*`)
      return
    }
    const list = st[key] || []
    if (!list.length) {
      await m.reply(`💳 *LANGGANAN*\n\nBelum ada langganan tercatat.\n\n${p}langganan add <nama>|<harga>|<YYYY-MM-DD>\n${p}langganan total — hitung total bulanan\n${p}langganan hapus <nama>`)
      return
    }
    const now = new Date(todayKey() + 'T00:00:00Z')
    const lines = list.map((s, i) => {
      const diff = Math.round((new Date(s.tgl + 'T00:00:00Z') - now) / 86400000)
      const tag = diff < 0 ? `⚠️ lewat ${-diff} hari` : diff === 0 ? '⏰ hari ini!' : diff <= 3 ? `⏰ ${diff} hari lagi` : `${diff} hari lagi`
      return `${i + 1}. ${s.nama} — ${fmtRp(s.harga)} · tempo ${s.tgl} (${tag})`
    }).join('\n')
    await m.reply(`💳 *LANGGANAN* (${list.length})\n\n${lines}\n\n_Total: ${p}langganan total_`)
    return
  }

  if (cmd === 'lostfound') {
    const key = 'lf:' + m.chat
    if (low.startsWith('hilang ') || low.startsWith('temuan ') || low.startsWith('lapor ')) {
      const kind = low.startsWith('temuan') ? 'TEMUAN' : 'HILANG'
      const item = text.replace(/^(hilang|temuan|lapor)\s+/i, '').trim()
      if (!item) { await m.reply(`Cara: ${p}lostfound hilang <barang>\nContoh: ${p}lostfound hilang dompet cokelat di kantin\nAtau: ${p}lostfound temuan <barang>`); return }
      st[key] = st[key] || []
      st[key].push({ kind, item, by: m.pushName || m.sender.split('@')[0], date: todayKey(), claimed: false })
      await m.reply(`📌 Dilaporkan sebagai *${kind}*: ${item}\n\nLihat papan: ${p}lostfound list`)
      return
    }
    if (low.startsWith('klaim ')) {
      const n = parseInt(text.slice(6).trim(), 10)
      const list = st[key] || []
      const it = list[n - 1]
      if (!it) { await m.reply('❌ Nomor tidak ditemukan.'); return }
      it.claimed = true
      await m.reply(`✅ Laporan #${n} (${it.item}) ditandai sudah diklaim/diambil.`)
      return
    }
    const list = (st[key] || []).filter((x) => !x.claimed)
    if (!list.length) {
      await m.reply(`🔍 *LOST & FOUND*\n\nPapan masih kosong.\n\n${p}lostfound hilang <barang> — laporkan kehilangan\n${p}lostfound temuan <barang> — laporkan temuan\n${p}lostfound klaim <nomor> — tandai sudah diambil`)
      return
    }
    await m.reply(`🔍 *LOST & FOUND* (${list.length} aktif)\n\n${list.map((x, i) => `${i + 1}. [${x.kind}] ${x.item}\n   oleh ${x.by} · ${x.date}`).join('\n\n')}\n\n_Klaim: ${p}lostfound klaim <nomor>_`)
    return
  }

  if (cmd === 'moodtrack') {
    const key = 'mood:' + m.sender
    if (low.startsWith('log ') || MOODS[low]) {
      const mood = MOODS[low] ? low : low.slice(4).trim().split(/\s+/)[0]
      const note = low.startsWith('log ') ? text.slice(4).trim().split(/\s+/).slice(1).join(' ') : ''
      if (!MOODS[mood]) { await m.reply(`Mood yang dikenal: ${Object.keys(MOODS).join(', ')}.\nContoh: ${p}moodtrack senang`); return }
      st[key] = st[key] || []
      st[key].push({ mood, note, date: todayKey() })
      await m.reply(`${MOODS[mood]} Mood hari ini dicatat: *${mood}*${note ? ` — ${note}` : ''}\n\nLihat statistik: ${p}moodtrack stats`)
      return
    }
    if (low === 'stats' || low === 'statistik' || !text) {
      const list = st[key] || []
      if (!list.length) {
        await m.reply(`📊 *MOOD TRACK*\n\nBelum ada catatan mood.\n\nCatat: ${p}moodtrack <mood> [catatan]\nMood: ${Object.keys(MOODS).join(', ')}\nContoh: ${p}moodtrack senang hari ini lancar`)
        return
      }
      const counts = {}
      for (const x of list) counts[x.mood] = (counts[x.mood] || 0) + 1
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])
      const last7 = list.slice(-7).map((x) => `${MOODS[x.mood]} ${x.mood} (${x.date.slice(5)})`).join('\n')
      await m.reply(`📊 *MOOD TRACK* (${list.length} catatan)\n\nPaling sering:\n${top.map(([k, v]) => `${MOODS[k]} ${k}: ${v}x`).join('\n')}\n\n7 terakhir:\n${last7}`)
      return
    }
    await m.reply(`📊 *MOOD TRACK*\n\n${p}moodtrack <mood> [catatan]\n${p}moodtrack stats\nMood: ${Object.keys(MOODS).join(', ')}`)
    return
  }

  if (cmd === 'mylimit') {
    let u = null
    try { u = global.db?.data?.users?.[m.sender] || null } catch {}
    const isOwner = !!(ctx.isOwner || ctx.isROwner)
    const limit = u?.limit
    const used = u?.limitUsed ?? u?.usedLimit
    const resetInfo = 'Reset harian mengikuti jam reset bot (biasanya tengah malam).'
    if (isOwner) {
      await m.reply(`🎫 *MY LIMIT*\n\nStatus: *Owner (Unlimited)* ♾️\nNama: ${u?.name || m.pushName || '-'}\n\nOwner tidak dibatasi limit harian.`)
      return
    }
    if (typeof limit === 'number') {
      const sisa = typeof used === 'number' ? Math.max(0, limit - used) : limit
      await m.reply(`🎫 *MY LIMIT*\n\nNama: ${u?.name || m.pushName || '-'}\nLimit harian: ${limit}\nTerpakai: ${typeof used === 'number' ? used : 'tidak tercatat'}\nSisa: *${sisa}*\n\n${resetInfo}`)
      return
    }
    await m.reply(`🎫 *MY LIMIT*\n\nNama: ${u?.name || m.pushName || '-'}\n\nLimit harian tidak tercatat di database bot untuk nomor ini (mungkin kamu belum terdaftar atau bot ini tidak memakai sistem limit).\nDaftar dulu: ${p}daftarotomatis\n\n${resetInfo}`)
    return
  }

  if (cmd === 'languagemenubot') {
    const key = 'lang:' + m.chat
    const lang = (text.split(/\s+/)[0] || '').toLowerCase()
    if (lang === 'id' || lang === 'indonesia') { st[key] = 'id'; await m.reply('🌐 Bahasa bot untuk chat ini diset ke *Bahasa Indonesia*.'); return }
    if (lang === 'en' || lang === 'english') { st[key] = 'en'; await m.reply('🌐 Bot language for this chat set to *English*.'); return }
    const cur = st[key] || 'id'
    await m.reply(`🌐 *LANGUAGE MENU BOT*\n\nBahasa saat ini: *${cur === 'en' ? 'English' : 'Bahasa Indonesia'}*\n\nGanti dengan:\n${p}languagemenubot id — Bahasa Indonesia\n${p}languagemenubot en — English\n\n_Preferensi ini tersimpan per chat dan dipakai plugin yang mendukungnya._`)
    return
  }

  await m.reply(`🧰 *LIFE & UTILITY*\n\n${p}daftarotomatis — daftar + verifikasi\n${p}expensetrack — catat pengeluaran\n${p}langganan — tracker langganan\n${p}lostfound — papan barang hilang/temuan\n${p}moodtrack — jurnal mood\n${p}mylimit — cek sisa limit\n${p}languagemenubot — bahasa bot (id/en)`)
}

handler.command = [...COMMANDS, "expe", "lan", "lang", "los", "mdt", "myl"]
handler.help = ['daftarotomatis', 'expensetrack', 'langganan', 'lostfound', 'moodtrack', 'mylimit', 'languagemenubot']
handler.tags = ['utility']

module.exports = handler