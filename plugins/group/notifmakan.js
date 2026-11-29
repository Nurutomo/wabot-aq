'use strict'
/**
 * Pengingat waktu makan otomatis (per pengirim, per chat).
 * Diadaptasi dari xorizn-bot (ISC) src/engine/zenith/plugins/group/notifmakan.js
 * — Stage 9 Batch C (G064), 2026-11-29.
 *
 * Perubahan dari sumber: sama seperti notiftidur.js — scheduler xorizn
 * (paket `cron` + `zenith-database`) diganti `lib/notif-jadwal.js`
 * (ticker setInterval, store lowdb `global.db.data.notifMakan`);
 * `m.args`/`m.prefix` diganti ctx target; `getMealLabel` dipertahankan
 * (dipindah ke lib/notif-jadwal.js).
 * PERHATIAN: seperti sumber, saat waktunya tiba pesan dikirim dengan
 * me-mention SEMUA peserta grup.
 */
const { setNotifMakan, toggleNotif, getNotif, parseJadwal, getMealLabel, ensureTicker } = require('../../lib/notif-jadwal')
ensureTicker()

let handler = async (m, { args, usedPrefix }) => {
  const sub = (args[0] || '').toLowerCase()
  const chatJid = m.chat
  const sender = m.sender
  const existing = getNotif('makan', sender, chatJid)

  if (!sub || !['on', 'off', 'edit'].includes(sub)) {
    const status = existing ? (existing.enabled ? '✅ Aktif' : '❌ Nonaktif') : '⚪ Belum diatur'
    let info = '🍽️ *PENGINGAT MAKAN*\n\n'
    info += `📌 *Status:* ${status}\n`
    if (existing) {
      info += `⏰ *Jadwal:* ${existing.jadwal.map(j => `*${j}* WIB`).join(', ')}\n`
      if (existing.menu) info += `🍴 *Menu:* _${existing.menu}_\n`
    }
    info += '\n*📋 Cara Pakai:*\n'
    info += `> \`${usedPrefix}notifmakan on 07.00,12.00,19.00\`\n`
    info += `> \`${usedPrefix}notifmakan on 07.00,12.00 Nasi Goreng\`\n`
    info += `> \`${usedPrefix}notifmakan edit 08.00,13.00\`\n`
    info += `> \`${usedPrefix}notifmakan off\`\n`
    info += '\n> 💡 _Jam bisa pakai titik atau titik dua (07.00 / 07:00)_\n'
    info += '> 💡 _Bisa multiple jam, pisahkan pakai koma_'
    return m.reply(info)
  }

  if (sub === 'off') {
    if (!existing) return m.reply('❌ *Belum ada pengingat makan* yang aktif di chat ini')
    toggleNotif('makan', sender, chatJid, false)
    return m.reply(`✅ *Pengingat makan dinonaktifkan* 🔕\n\n> Ketik \`${usedPrefix}notifmakan on\` untuk mengaktifkan kembali`)
  }

  if (sub === 'on') {
    if (existing && existing.enabled && args.length === 1) {
      return m.reply(`⚠️ *Pengingat makan sudah aktif!*\n\n⏰ Jadwal: ${existing.jadwal.map(j => `*${j}*`).join(', ')} WIB\n\n> Gunakan \`${usedPrefix}notifmakan edit\` untuk mengubah jadwal`)
    }
    if (existing && args.length === 1) {
      toggleNotif('makan', sender, chatJid, true)
      return m.reply(`✅ *Pengingat makan diaktifkan kembali!* 🔔\n\n⏰ Jadwal: ${existing.jadwal.map(j => `*${j}*`).join(', ')} WIB`)
    }
    const timeInput = args[1]
    if (!timeInput) return m.reply(`❌ *Masukkan jadwal makan!*\n\n> Contoh: \`${usedPrefix}notifmakan on 07.00,12.00,19.00\``)
    const jadwal = parseJadwal(timeInput)
    if (jadwal.length === 0) return m.reply('❌ *Format jam salah!*\n\n> Gunakan format *HH.MM* atau *HH:MM*\n> Contoh: `07.00,12.30,19.00`')
    const menu = args.slice(2).join(' ').trim()
    setNotifMakan(sender, chatJid, jadwal, menu)
    let reply = '✅ *Pengingat makan aktif!* 🔔\n\n'
    reply += '⏰ *Jadwal:*\n'
    for (const j of jadwal) {
      const label = getMealLabel(j)
      reply += `> 🕐 *${j}* WIB _(${label})_\n`
    }
    if (menu) reply += `\n🍴 *Menu:* _${menu}_`
    reply += '\n\n> 💡 _Notifikasi akan dikirim ke chat ini setiap hari_'
    return m.reply(reply)
  }

  if (sub === 'edit') {
    if (!existing) return m.reply(`❌ *Belum ada pengingat makan!*\n\n> Aktifkan dulu: \`${usedPrefix}notifmakan on 07.00,12.00,19.00\``)
    const timeInput = args[1]
    if (!timeInput) return m.reply(`❌ *Masukkan jadwal baru!*\n\n> Contoh: \`${usedPrefix}notifmakan edit 08.00,13.00,20.00\``)
    const jadwal = parseJadwal(timeInput)
    if (jadwal.length === 0) return m.reply('❌ *Format jam salah!*\n\n> Gunakan format *HH.MM* atau *HH:MM*\n> Contoh: `08.00,12.30,19.00`')
    const menu = args.slice(2).join(' ').trim() || existing.menu || ''
    setNotifMakan(sender, chatJid, jadwal, menu)
    let reply = '✅ *Jadwal makan diperbarui!* ✏️\n\n'
    reply += '⏰ *Jadwal baru:*\n'
    for (const j of jadwal) {
      const label = getMealLabel(j)
      reply += `> 🕐 *${j}* WIB _(${label})_\n`
    }
    if (menu) reply += `\n🍴 *Menu:* _${menu}_`
    return m.reply(reply)
  }
}
handler.help = ['notifmakan <on/off/edit>', 'jadwalmakan', 'makanreminder']
handler.tags = ['group']
handler.command = /^(notifmakan|jadwalmakan|makanreminder|noti|jad|mk)$/i
handler.cooldown = 5000

module.exports = handler
