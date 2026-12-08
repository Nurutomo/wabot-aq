// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - conn.newsletterMetadata (tak ada di LegacyClient) -> (conn.sock||conn).newsletterMetadata.
// - m.react -> m.react?.().
const handler = async (m, { conn, text, command, isOwner }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cep': 'cekidgrup', 'ckdg': 'cekidgc' };
  command = _ALIASMAP[command] || command;
  try {
    await m.react?.('🆔')

    if (/^(cekidgc|cekidgrup)$/i.test(command)) {
      if (!isOwner) return m.reply('❌ Khusus owner.')
      if (!m.isGroup) return m.reply('❌ Fitur ini hanya bisa dipakai di grup.')

      let id = m.chat

      return await conn.sendMessage(m.chat, { text: `✨ *ID Grup:*\n${id}` }, { quoted: m })
    }

    if (/^idch$/i.test(command)) {
      if (!text) {
        return m.reply('❌ Masukkan link channel WhatsApp.')
      }

      if (!text.includes('https://whatsapp.com/channel/')) {
        return m.reply('❌ Link channel tidak valid.')
      }

      let result = text.split('https://whatsapp.com/channel/')[1].split('?')[0].trim()

      let res = null
      try {
        const nl = conn.sock || conn
        if (typeof nl.newsletterMetadata === 'function') res = await nl.newsletterMetadata('invite', result)
      } catch { res = null }

      let id = res?.id || result + '@newsletter'

      return await conn.sendMessage(m.chat, { text: `✨ *ID Channel:*\n${id}` }, { quoted: m })
    }

  } catch (e) {
    console.log(e)
    m.reply('❌ Terjadi kesalahan.')
  }
}

handler.help = ['cekidgc', 'cekidgrup', 'idch']
handler.tags = ['tools']
handler.command = /^(cekidgc|cekidgrup|idch|ckdg|cep)$/i
handler.limit = false

module.exports = handler