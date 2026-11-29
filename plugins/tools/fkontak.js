// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/fkontak.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; vCard dipertahankan verbatim.
// Command dipertahankan: fkontak, fcontact, fvc.
let handler = async (m, { conn, text, usedPrefix }) => {
  const full = (m.text || '').trim()
  const spaceIdx = full.indexOf(' ')
  if (spaceIdx === -1) {
    return m.reply(`❓ *Cara pakai:*\n\n> \`${usedPrefix}fkontak <nomor>,<nama>\`\n\n*Contoh:*\n> \`${usedPrefix}fkontak 628123456789,Bot\``)
  }
  const argStr = full.slice(spaceIdx + 1).trim()
  const commaIdx = argStr.indexOf(',')
  if (commaIdx === -1) {
    return m.reply(`❌ Format salah!\n\nGunakan: \`${usedPrefix}fkontak <nomor>,<nama>\`\nContoh : \`${usedPrefix}fkontak 628123456789,Bot\``)
  }
  let nomor = argStr.slice(0, commaIdx).trim().replace(/[^0-9]/g, '')
  const nama = argStr.slice(commaIdx + 1).trim()
  if (!nomor || !nama) return m.reply('❌ *Ehh~* Nomor dan nama tidak boleh kosong~ 🥺')
  if (nomor.startsWith('0')) nomor = '62' + nomor.slice(1)
  const vcard =
    `BEGIN:VCARD\n` +
    `VERSION:3.0\n` +
    `FN:${nama}\n` +
    `ORG:;\n` +
    `TEL;type=CELL;type=VOICE;waid=${nomor}:+${nomor}\n` +
    `END:VCARD`
  try {
    await conn.sendMessage(m.chat, { contacts: { displayName: nama, contacts: [{ vcard }] } }, { quoted: m })
  } catch (error) {
    console.error('fkontak error:', error)
    await m.reply(`❌ Gagal buat kontak!\n\n> ${error.message}`)
  }
}
handler.help = ['fkontak <nomor>,<nama>']
handler.tags = ['tools']
handler.command = /^(fkontak|fcontact|fvc|fko|fco)$/i

module.exports = handler
