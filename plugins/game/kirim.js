// Adaptasi Stage 8 Batch A dari ShiraoriBOT-V3 plugins/transfer.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// .kirim — kirim uang (money target, field yang sama dengan .tf/.transfer),
// + subcommand: kirim (menu), kirim saldo, kirim riwayat, kirim top.
// Perubahan dari sumber:
// - require ../lib/resolveTarget + ../lib/jidUtils (butuh shiraori-baileys +
//   lidMap, tidak ada di target) DIBUANG; resolveTargetUser + getDbUser di-inline
//   minimal mengikuti konvensi target (DB key = JID penuh, fallback nomor).
// - TIDAK ada sistem transfer kedua: memakai user.money yang sama dengan
//   plugins/game/transfer.js (.tf) dan plugins/rpg/transfer.js (.transfer).
//   Bedanya dari keduanya: ada menu, riwayat 10 transfer terakhir
//   (user.riwayatTransfer), top 5 saldo, dan notifikasi DM ke penerima.
// - Tambahan kecil: setiap transfer juga dicatat ke user.transaksi (format
//   yang sama dengan lib/ekonomi.js) agar terbaca .mutasi.
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'

const MINIMAL_TRANSFER = 100
const MAKSIMAL_TRANSFER = 90000000000000

function numOf(jid) { return String(jid || '').split('@')[0].split(':')[0] }

function getDbUser(jid) {
  const users = global.db.data.users || {}
  if (users[jid]) return users[jid]
  const num = numOf(jid)
  if (users[num]) return users[num]
  if (users[num + '@s.whatsapp.net']) return users[num + '@s.whatsapp.net']
  for (const key of Object.keys(users)) {
    if (numOf(key) === num) return users[key]
  }
  return null
}

function getUser(jid) { return getDbUser(jid) }

function sameUser(a, b) { return numOf(a) === numOf(b) }

function tambahRiwayat(user, data) {
  if (!user.riwayatTransfer) user.riwayatTransfer = []
  user.riwayatTransfer.unshift(data)
  if (user.riwayatTransfer.length > 10) user.riwayatTransfer.pop()
}

function logTx(user, teks) {
  if (!user) return
  if (!Array.isArray(user.transaksi)) user.transaksi = []
  user.transaksi.unshift({ teks, waktu: Date.now() })
  user.transaksi = user.transaksi.slice(0, 20)
}

function formatMoney(angka) {
  return Number(angka || 0).toLocaleString('id-ID')
}

function isMenuArg(arg = '') {
  return ['saldo', 'riwayat', 'top'].includes(String(arg).toLowerCase())
}

// Urutan target: mention -> reply -> nomor di args (seperti game/transfer.js).
// source: 'text' bila target dari argumen teks (nominal ada di args[1]),
// selain itu nominal ada di args[0].
function resolveTargetUser(m, args) {
  if (m.mentionedJid && m.mentionedJid[0]) {
    return { jid: m.mentionedJid[0], key: numOf(m.mentionedJid[0]), source: 'mention' }
  }
  if (m.quoted && m.quoted.sender) {
    return { jid: m.quoted.sender, key: numOf(m.quoted.sender), source: 'reply' }
  }
  for (const a of args || []) {
    const n = String(a).replace(/[^0-9]/g, '')
    if (n.length >= 8 && n.length <= 15) {
      return { jid: n + '@s.whatsapp.net', key: n, source: 'text' }
    }
  }
  return null
}

function parseNominal(target, args) {
  const index = target && target.source === 'text' ? 1 : 0
  const raw = args[index + 1] !== undefined ? args[index + 1] : args[index]
  return parseInt(raw, 10)
}

async function prosesTransfer({ m, conn, args, usedPrefix, user, sender, now }) {
  const target = resolveTargetUser(m, args)
  if (!target || isMenuArg(args[0])) return false

  const senderKey = numOf(sender)
  const targetUser = getDbUser(target.jid)
  const targetJid = target.jid
  const nominal = parseNominal(target, args)

  if (!nominal || Number.isNaN(nominal)) {
    return m.reply(
      `❌ *Nominal tidak valid!*\n\n` +
      `Contoh:\n` +
      `• ${usedPrefix}kirim @628xxx 50000\n` +
      `• ${usedPrefix}kirim 6281xxxx 50000\n` +
      `• reply pesan user lalu ketik ${usedPrefix}kirim 50000`
    )
  }

  if (nominal < MINIMAL_TRANSFER) return m.reply(`❌ Minimal transfer *${formatMoney(MINIMAL_TRANSFER)}*`)
  if (nominal > MAKSIMAL_TRANSFER) return m.reply(`❌ Maksimal transfer *${formatMoney(MAKSIMAL_TRANSFER)}*`)
  if (sameUser(target.key, senderKey)) return m.reply('❌ Tidak bisa transfer ke diri sendiri!')
  if (!targetUser) return m.reply('❌ User penerima tidak ditemukan / belum daftar.')

  const saldoPengirim = Number(user.money || 0)
  if (saldoPengirim < nominal) {
    return m.reply(
      `❌ *Saldo tidak cukup! Tarik dari bank terlebih dahulu dengan .wd*\n\n` +
      `💰 Uang kamu : ${formatMoney(saldoPengirim)}\n` +
      `💸 Transfer   : ${formatMoney(nominal)}`
    )
  }

  const saldoPenerima = Number(targetUser.money || 0)
  user.money = saldoPengirim - nominal
  targetUser.money = saldoPenerima + nominal

  const namaPengirim = user.name || senderKey
  const namaPenerima = targetUser.name || target.key

  tambahRiwayat(user, { tipe: 'keluar', nominal, nama: namaPenerima, waktu: now })
  tambahRiwayat(targetUser, { tipe: 'masuk', nominal, nama: namaPengirim, waktu: now })
  logTx(user, `Kirim -Rp${formatMoney(nominal)} ke ${target.key}`)
  logTx(targetUser, `Terima +Rp${formatMoney(nominal)} dari ${senderKey}`)

  await global.db.write()

  await m.reply(
    `✅ *KIRIM UANG BERHASIL!*\n\n` +
    `📤 Pengirim   : ${namaPengirim}\n` +
    `📥 Penerima   : ${namaPenerima}\n` +
    `💸 Nominal    : ${formatMoney(nominal)}\n` +
    `💰 Sisa Saldo : ${formatMoney(user.money)}\n` +
    `🕐 Waktu      : ${now}`
  )

  await conn.sendMessage(targetJid, {
    text:
      `🎉 *KAMU MENERIMA UANG!*\n\n` +
      `📥 Dari       : ${namaPengirim}\n` +
      `💰 Nominal    : ${formatMoney(nominal)}\n` +
      `💵 Saldo Baru : ${formatMoney(targetUser.money)}\n` +
      `🕐 Waktu      : ${now}`
  }).catch(() => {})

  return true
}

let handler = async (m, { conn, args, usedPrefix }) => {
  const sender = m.sender
  const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })

  const user = getUser(sender)
  if (!user) return m.reply('❌ Data user tidak ditemukan! Daftar dulu.')

  const money = formatMoney(user.money)

  if (!args[0]) {
    return m.reply(
      `┌─────────────────────┐\n` +
      `│   💸 *KIRIM UANG*   │\n` +
      `└─────────────────────┘\n\n` +
      `👤 *User*   : ${user.name || m.name || sender.replace('@s.whatsapp.net', '')}\n` +
      `💰 *Saldo*  : ${money} rupiah di dompet\n\n` +
      `📋 *MENU TERSEDIA:*\n` +
      `┌────────────────────\n` +
      `│ ➡️  *${usedPrefix}kirim @tag nominal*\n` +
      `│     Bisa juga reply atau pakai nomor 628xxx\n` +
      `│\n` +
      `│ 💰  *${usedPrefix}dompet*\n` +
      `│     Cek uang kamu\n` +
      `│\n` +
      `│ 📋  *${usedPrefix}kirim riwayat*\n` +
      `│     10 transaksi terakhir\n` +
      `│\n` +
      `│ 🏆  *${usedPrefix}kirim top*\n` +
      `│     Top 5 saldo terbanyak\n` +
      `└────────────────────\n\n` +
      `_© ${global.namabot || 'WABot'}_`
    )
  }

  if (args[0] === 'saldo') {
    return m.reply(
      `💰 *CEK SALDO*\n\n` +
      `👤 User  : ${user.name || m.name || sender.replace('@s.whatsapp.net', '')}\n` +
      `💵 Saldo : ${money} rupiah di dompet\n` +
      `🕐 Waktu : ${now}`
    )
  }

  if (args[0] === 'riwayat') {
    const riwayat = user.riwayatTransfer || []
    if (riwayat.length === 0) return m.reply('📋 Belum ada riwayat transaksi.')

    let teks = `📋 *RIWAYAT TRANSAKSI*\n` +
      `👤 ${user.name || sender.replace('@s.whatsapp.net', '')}\n` +
      `${'—'.repeat(25)}\n\n`

    riwayat.forEach((r, i) => {
      teks +=
        `*${i + 1}.* ${r.tipe === 'masuk' ? '📥' : '📤'} *${r.tipe.toUpperCase()}*\n` +
        `   💵 ${formatMoney(r.nominal)}\n` +
        `   👤 ${r.tipe === 'masuk' ? 'Dari' : 'Ke'}: ${r.nama}\n` +
        `   🕐 ${r.waktu}\n\n`
    })

    return m.reply(teks.trim())
  }

  if (args[0] === 'top') {
    const users = global.db.data.users || {}
    const entries = Object.entries(users)
      .filter(([, u]) => u && typeof u.money === 'number')
      .sort((a, b) => b[1].money - a[1].money)
      .slice(0, 5)

    if (entries.length === 0) return m.reply('🏆 Belum ada data saldo.')

    let teks = `🏆 *TOP 5 SALDO TERBAYAK*\n${'—'.repeat(25)}\n\n`
    const medal = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣']

    entries.forEach(([jid, u], i) => {
      const nama = u.name || jid.replace('@s.whatsapp.net', '')
      teks += `${medal[i]} *${nama}*\n   💰 ${formatMoney(u.money)}\n\n`
    })

    return m.reply(teks.trim())
  }

  const done = await prosesTransfer({ m, conn, args, usedPrefix, user, sender, now })
  if (done) return

  m.reply(`❌ Perintah tidak dikenali.\nKetik *${usedPrefix}kirim* untuk melihat menu.`)
}

handler.tags = ['ekonomi']
handler.help = ['kirim <@tag/reply/nomor> <nominal>', 'kirim riwayat', 'kirim top']
handler.command = ['kirim']
handler.register = true

module.exports = handler
