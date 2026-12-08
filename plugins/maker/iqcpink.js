// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 15 Batch D 2026-11-29] iqcpink — RYO-YAMADA-MD plugins/maker/iqcpink.js (GPL-3.0-or-later).
// Adaptasi dari sumber:
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - 'handler.command' array dipertahankan (loader target mendukung array).
// - '@zenaveline/scraper' terverifikasi mengekspor 'iqc-pinkmode' di VPS.
const scraper = require('@zenaveline/scraper')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  if (!text) {
    return m.reply(`Contoh:
${usedPrefix + command} Halo Hilman`)
  }

  await react('🕒')

  try {
    const time = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })

    const buffer = await scraper['iqc-pinkmode'](
      text,
      time,
      null
    )

    await conn.sendFile(
      m.chat,
      buffer,
      'iqcpink.png',
      '',
      m
    )

    await react('✅')
  } catch (e) {
    console.error(e)
    await react('❌')
    throw String(e?.message || e)
  }
}

handler.help = ['iqc3', 'iqcpink']
handler.tags = ['maker']
handler.command = ['iqc3', 'iqcpink', 'qcp']

module.exports = handler