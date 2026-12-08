// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 15 Batch D 2026-11-29] fakeff — RYO-YAMADA-MD plugins/maker/fakeff.js (GPL-3.0-or-later).
// Adaptasi dari sumber:
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - './tmp' relatif -> path.join(process.cwd(), 'tmp') (cwd bot = /root/wabot).
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'conn.sendMessage' gaya mentah.
// - 'fake-ff' 1.0.2 + '@napi-rs/canvas' terverifikasi terinstall di VPS.
const generateFF = require('fake-ff')
const fs = require('fs')
const path = require('path')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  let [username, lobbyInput] = text ? text.split('|') : []

  if (!username && !text) {
    throw `*— FAKE FF LOBBY —*\n\n` +
          `Format : *${usedPrefix + command} <nama|lobby>*\n` +
          `Contoh : *${usedPrefix + command} mark | 3*\n` +
          `Info : Pilihan lobby tersedia dari 1 - 30`
  }

  const name = username?.trim() || m.pushName || 'Ditzzx'
  const selectedLobby = lobbyInput ? parseInt(lobbyInput.trim()) : Math.floor(Math.random() * 30) + 1

  await react('🕒')

  try {
    const res = await generateFF({
      username: name,
      lobby: selectedLobby
    })

    if (!res || !res.result) {
      throw new Error('Gagal me-render Fake FF Lobby.')
    }

    const originalPath = path.resolve(res.result)

    if (!fs.existsSync(originalPath)) {
      throw new Error('File hasil render tidak ditemukan.')
    }

    const tmpDir = path.join(process.cwd(), 'tmp')
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true })

    const fileName = path.basename(originalPath)
    const tmpPath = path.join(tmpDir, fileName)

    fs.renameSync(originalPath, tmpPath)

    const fakeFfDir = path.dirname(originalPath)
    if (fs.existsSync(fakeFfDir) && fs.readdirSync(fakeFfDir).length === 0) {
      fs.rmdirSync(fakeFfDir)
    }

    const buffer = fs.readFileSync(tmpPath)

    try {
      fs.unlinkSync(tmpPath)
    } catch (e) {}

    const caption =
      `*\`Fake FF Lobby\`*\n\n` +
      `✿ Username : ${name}\n` +
      `✿ Lobby ID : #${selectedLobby}`

    await conn.sendFile(m.chat, buffer, 'fakeff.png', caption, m)

    await react('✅')
  } catch (e) {
    await react('❌')
    await m.reply(`❌ Error: ${e.message || e}`)
  }
}

handler.help = ['fakeff']
handler.tags = ['maker']
handler.command = /^(fakeff|fflobby)$|^ff$/i

module.exports = handler