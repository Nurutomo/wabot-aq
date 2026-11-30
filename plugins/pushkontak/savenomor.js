// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/pushkontak/savenomor.js -> plugins/pushkontak/savenomor.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// Adaptasi Stage 11 Batch B (2026-11-29) dari richbot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: plugins/pushkontak/savenomor.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - hapus `import { ElysiaRuntime }` (bridge richbot, tidak dipakai handler
//   dan tidak ada di target);
// - alias `sv` DICOPOT: bentrok dengan plugins-foreign/RYO-YAMADA-MD/
//   plugins/rpg/survival.js; alias `save` DICOPOT: bentrok dengan
//   plugins/tools/contact.js (/^save$/). Sisa: savenomor, simpannomor;
// - `reply`/`example` dari ctx TIDAK ADA di dispatcher target -> pakai
//   m.reply (lib/wa/normalize.js);
// - sock.addOrEditContact / sock.sendMessage (gaya mentah) tidak ada di
//   LegacyClient -> pakai socket Baileys mentah (sock.sock || sock),
//   pola Stage 9. Baileys 7 tidak punya addOrEditContact, jadi jalur
//   utama adalah kirim kartu kontak (vCard) sebagai gantinya.
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "savenomor",
    alias: ["simpannomor", "svn", "smp"],
    category: "pushkontak",
    description: "Fitur pushkontak savenomor",
    usage: ".savenomor",
    example: ".savenomor",
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { sock, text }) {
      const raw = (sock && sock.sock) || sock
      const input = String(text || '').trim()
      let target = ''
      let nama = ''

      if (m.isGroup) {
          if (m.quoted?.sender) {
              target = m.quoted.sender
              nama = input
          } else if (m.mentionedJid?.length) {
              target = m.mentionedJid[0]
              nama = input.includes('|') ? input.split('|').slice(1).join('|').trim() : input.replace(/@\d+/g, '').trim()
          } else if (input.includes('|')) {
              const [num, ...rest] = input.split('|')
              const digits = num.replace(/\D/g, '')
              if (digits) target = `${digits}@s.whatsapp.net`
              nama = rest.join('|').trim()
          } else {
              return m.reply('Contoh:\n.nama  (reply pesan target)\n   atau  @tag|nama\n   atau  628xxx|nama')
          }
      } else {
          target = m.chat
          nama = input
      }

      if (!nama) return m.reply('❌ Masukkan nama kontak.')
      if (!target) return m.reply('❌ Tidak dapat menentukan nomor target.')

      const nomor = String(target).split('@')[0].split(':')[0]

      if (typeof raw.addOrEditContact === 'function') {
          await raw.addOrEditContact(target, { fullName: nama, lidJid: target, saveOnPrimaryAddressbook: true })
          return m.reply(`*▢ KONTAK DISIMPAN*\n• Nomor : ${nomor}\n• Nama : ${nama}`)
      }

      await raw.sendMessage(m.chat, {
          contacts: {
              displayName: nama,
              contacts: [{ displayName: nama, vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${nama}\nTEL;type=CELL;type=VOICE;waid=${nomor}:+${nomor}\nEND:VCARD` }]
          }
      }, { quoted: m })
      return m.reply('ℹ️ Versi Baileys ini belum mendukung simpan kontak langsung, jadi kartu kontak dikirim sebagai gantinya.')
  }
module.exports = wrapRichbot(pluginConfig, handler)