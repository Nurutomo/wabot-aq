// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
let handler = async (m, { conn, args }) => {
  if (!args[0]) {
    return m.reply(
      `Contoh penggunaan:\n` +
      `.mangkane 1\n` +
      `.mangkane 54`
    )
  }

  const num = parseInt(args[0])

  if (isNaN(num) || num < 1 || num > 54) {
    return m.reply('Masukkan nomor dari 1 sampai 54.')
  }

  let audio

  if (num <= 24) {
    audio = `https://raw.githubusercontent.com/hyuura/Rest-Sound/main/HyuuraKane/mangkane${num}.mp3`
  } else {
    audio = `https://raw.githubusercontent.com/aisyah-rest/mangkane/main/Mangkanenya/mangkane${num}.mp3`
  }

  m.reply('✨ Mengirim audio...')

  await conn.sendMessage(
    m.chat,
    {
      audio: { url: audio },
      mimetype: 'audio/mpeg',
      fileName: `mangkane${num}.mp3`
    },
    { quoted: global.fkontak || m }
  )
}

handler.help = ['mangkane <1-54>']
handler.tags = ['sound']
handler.command = /^mangkane$|^man$/i
handler.limit = false

module.exports = handler