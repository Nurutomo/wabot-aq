'use strict'
/**
 * Pengingat waktu tidur otomatis (per pengirim, per chat).
 * Diadaptasi dari xorizn-bot (ISC) src/engine/zenith/plugins/group/notiftidur.js
 * — Stage 9 Batch C (G059), 2026-11-29.
 *
 * Perubahan dari sumber: `zenith-notif-scheduler.js` (butuh paket `cron`
 * + `zenith-database` + `zenith-logger`, ketiganya tidak ada di target)
 * diganti `lib/notif-jadwal.js` (ticker setInterval 30 detik, store lowdb
 * `global.db.data.notifTidur`); `m.args`/`m.prefix` diganti ctx target
 * (`args`, `usedPrefix`); `m.reply` bentuk target.
 * PERHATIAN: seperti sumber, saat waktunya tiba pesan dikirim dengan
 * me-mention SEMUA peserta grup.
 */
const { setNotifTidur, toggleNotif, getNotif, parseJadwal, ensureTicker } = require('../../lib/notif-jadwal')
ensureTicker()

let handler = async (m, { args, usedPrefix }) => {
  const sub = (args[0] || '').toLowerCase()
  const chatJid = m.chat
  const sender = m.sender
  const existing = getNotif('tidur', sender, chatJid)

  if (!sub || !['on', 'off', 'edit'].includes(sub)) {
    const status = existing ? (existing.enabled ? '✅ Aktif' : '❌ Nonaktif') : '⚪ Belum diatur'
    let info = '🌙 *PENGINGAT TIDUR*\n\n'
    info += `📌 *Status:* ${status}\n`
    if (existing) info += `⏰ *Jadwal:* ${existing.jadwal.map(j => `*${j}* WIB`).join(', ')}\n`
    info += '\n*📋 Cara Pakai:*\n'
    info += `> \`${usedPrefix}notiftidur on 22.00\`\n`
    info += `> \`${usedPrefix}notiftidur on 22.00,23.30\`\n`
    info += `> \`${usedPrefix}notiftidur edit 23.00\`\n`
    info += `> \`${usedPrefix}notiftidur off\`\n`
    info += '\n> 💡 _Jam bisa pakai titik atau titik dua (22.00 / 22:00)_\n'
    info += '> 💡 _Bisa multiple jam, pisahkan pakai koma_'
    return m.reply(info)
  }

  if (sub === 'off') {
    if (!existing) return m.reply('❌ *Belum ada pengingat tidur* yang aktif di chat ini')
    toggleNotif('tidur', sender, chatJid, false)
    return m.reply(`✅ *Pengingat tidur dinonaktifkan* 🔕\n\n> Ketik \`${usedPrefix}notiftidur on\` untuk mengaktifkan kembali`)
  }

  if (sub === 'on') {
    if (existing && existing.enabled && args.length === 1) {
      return m.reply(`⚠️ *Pengingat tidur sudah aktif!*\n\n⏰ Jadwal: ${existing.jadwal.map(j => `*${j}*`).join(', ')} WIB\n\n> Gunakan \`${usedPrefix}notiftidur edit\` untuk mengubah jadwal`)
    }
    if (existing && args.length === 1) {
      toggleNotif('tidur', sender, chatJid, true)
      return m.reply(`✅ *Pengingat tidur diaktifkan kembali!* 🔔\n\n⏰ Jadwal: ${existing.jadwal.map(j => `*${j}*`).join(', ')} WIB`)
    }
    const timeInput = args[1]
    if (!timeInput) return m.reply(`❌ *Masukkan jadwal tidur!*\n\n> Contoh: \`${usedPrefix}notiftidur on 22.00\``)
    const jadwal = parseJadwal(timeInput)
    if (jadwal.length === 0) return m.reply('❌ *Format jam salah!*\n\n> Gunakan format *HH.MM* atau *HH:MM*\n> Contoh: `22.00` atau `23.30`')
    setNotifTidur(sender, chatJid, jadwal)
    let reply = '✅ *Pengingat tidur aktif!* 🔔\n\n'
    reply += '⏰ *Jadwal:*\n'
    for (const j of jadwal) reply += `> 🕐 *${j}* WIB\n`
    reply += '\n> 💡 _Notifikasi akan dikirim ke chat ini setiap hari_'
    return m.reply(reply)
  }

  if (sub === 'edit') {
    if (!existing) return m.reply(`❌ *Belum ada pengingat tidur!*\n\n> Aktifkan dulu: \`${usedPrefix}notiftidur on 22.00\``)
    const timeInput = args[1]
    if (!timeInput) return m.reply(`❌ *Masukkan jadwal baru!*\n\n> Contoh: \`${usedPrefix}notiftidur edit 23.00\``)
    const jadwal = parseJadwal(timeInput)
    if (jadwal.length === 0) return m.reply('❌ *Format jam salah!*\n\n> Gunakan format *HH.MM* atau *HH:MM*\n> Contoh: `23.00` atau `22.30`')
    setNotifTidur(sender, chatJid, jadwal)
    let reply = '✅ *Jadwal tidur diperbarui!* ✏️\n\n'
    reply += '⏰ *Jadwal baru:*\n'
    for (const j of jadwal) reply += `> 🕐 *${j}* WIB\n`
    return m.reply(reply)
  }
}
handler.help = ['notiftidur <on/off/edit>', 'jadwaltidur', 'tidurreminder', 'sleepreminder']
handler.tags = ['group']
handler.command = /^(notiftidur|jadwaltidur|tidurreminder|sleepreminder|nt|jadw|tid|sle)$/i
handler.cooldown = 5000

module.exports = handler
