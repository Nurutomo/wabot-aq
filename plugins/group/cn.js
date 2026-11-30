'use strict'
/**
 * Custom CN generator: simpan satu template, lalu tempelkan ke nama.
 * Diadaptasi dari xorizn-bot (ISC) src/engine/lumen/plugins/group/cngroup.js
 * — Stage 9 Batch C (G106), 2026-11-29.
 *
 * Perubahan dari sumber (disederhanakan agar jalan di target):
 * - Store file `./database/cn.json` (path relatif terhadap cwd, di luar
 *   lowdb) diganti `global.db.data.cnTemplate` (string template).
 * - Tombol salin `nativeFlow` DIBUANG: bentuk `{text, footer, nativeFlow}`
 *   bukan API Baileys 7 standar; hasilnya dikirim sebagai teks biasa
 *   (pengguna tetap bisa menyalin manual). `global.wm` tidak dipakai.
 * - `m.reply` dan `conn.sendMessage` bentuk target; tanpa dependensi baru.
 * Validasi dipertahankan: nama huruf/angka/underscore/strip max 50 karakter,
 * template max 10.000 karakter, nama penyimpanan harus `template`.
 */
let handler = async (m, { text, usedPrefix, command }) => {
  const args = (text || '').trim()

  const getTemplate = () => (global.db.data && global.db.data.cnTemplate) || ''
  const setTemplate = (value) => { global.db.data.cnTemplate = value }

  if (!args || /^help$/i.test(args)) {
    return m.reply(
      '📋 *CUSTOM CN GENERATOR*\n\n' +
      '📝 Simpan template:\n' +
      `${usedPrefix + command} create template|𝐭𝐞𝐬𝐭𝐞𝐞𝐫\n\n` +
      '✨ Generate CN:\n' +
      `${usedPrefix + command} Udin\n\n` +
      '📄 Lihat template:\n' +
      `${usedPrefix + command} template\n\n` +
      '🗑️ Hapus template:\n' +
      `${usedPrefix + command} delete template`
    )
  }

  if (/^create\s+/i.test(args)) {
    const content = args.replace(/^create\s+/i, '')
    const separator = content.indexOf('|')
    if (separator < 1 || !content.slice(separator + 1).trim()) {
      return m.reply(
        '❌ *FORMAT SALAH*\n\n' +
        'Contoh:\n' +
        `${usedPrefix + command} create template|𝐭𝐞𝐬𝐭𝐞𝐞𝐫`
      )
    }
    const name = content.slice(0, separator).trim().toLowerCase()
    const value = content.slice(separator + 1).trim()
    if (name !== 'template') {
      return m.reply(
        '❌ Nama penyimpanan harus *template*.\n\n' +
        `Contoh:\n${usedPrefix + command} create template|𝐭𝐞𝐬𝐭𝐞𝐞𝐫`
      )
    }
    if (value.length > 10000) return m.reply('❌ Template maksimal 10.000 karakter.')
    setTemplate(value)
    return m.reply(
      '✅ *TEMPLATE CN BERHASIL DISIMPAN*\n\n' +
      `📋 Template:\n${value}\n\n` +
      'Sekarang kamu bisa menggunakan:\n' +
      `${usedPrefix + command} Udin\n\n` +
      `Hasil: udin${value}`
    )
  }

  if (/^(delete|del)\s+/i.test(args)) {
    const name = args.replace(/^(delete|del)\s+/i, '').trim()
    if (name.toLowerCase() !== 'template') return m.reply('❌ Yang bisa dihapus hanya template.')
    if (!getTemplate()) return m.reply('❌ Template belum tersimpan.')
    delete global.db.data.cnTemplate
    return m.reply('✅ Template CN berhasil dihapus.')
  }

  if (/^template$/i.test(args)) {
    if (!getTemplate()) {
      return m.reply(
        '❌ Template belum dibuat.\n\n' +
        'Gunakan:\n' +
        `${usedPrefix + command} create template|𝐭𝐞𝐬𝐭𝐞𝐞𝐫`
      )
    }
    return m.reply(`📋 *TEMPLATE CN*\n\n${getTemplate()}`)
  }

  const name = args.toLowerCase().replace(/\s+/g, '')
  if (!name) return m.reply('❌ Masukkan nama yang ingin dibuat CN.')
  if (!/^[\p{L}\p{N}_-]+$/u.test(name)) {
    return m.reply('❌ Nama hanya boleh berisi huruf, angka, underscore, atau tanda hubung.')
  }
  if (name.length > 50) return m.reply('❌ Nama maksimal 50 karakter.')
  if (!getTemplate()) {
    return m.reply(
      '❌ Template CN belum tersimpan.\n\n' +
      'Simpan dahulu:\n' +
      `${usedPrefix + command} create template|𝐭𝐞𝐬𝐭𝐞𝐞𝐫`
    )
  }
  const result = `${name}${getTemplate()}`
  return m.reply(
    '✨ *CN BERHASIL DIBUAT*\n\n' +
    `👤 Nama: ${name}\n` +
    `📋 Hasil CN:\n${result}`
  )
}
handler.help = ['cn', 'cn create template', 'cn template', 'cn delete template']
handler.tags = ['group']
handler.command = /^cn$/i
handler.cooldown = 5000

module.exports = handler
