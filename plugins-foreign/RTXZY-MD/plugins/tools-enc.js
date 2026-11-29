// Adapter ESM RTXZY-MD plugins/tools-enc.js (MIT). Perintah: enc.
// Obfuscate teks kode via javascript-obfuscator (terpasang).
// Disalin verbatim — conn.reply (LegacyClient) sudah cocok.
import JavaScriptObfuscator from 'javascript-obfuscator'

let handler = async (m, { conn, text }) => {
if (!text) throw `[!] Masukan textnya`
let res = JavaScriptObfuscator.obfuscate(text)
conn.reply(m.chat, res.getObfuscatedCode(), m)
}
handler.help = ['enc']
handler.tags = ['tools']
handler.command = /^enc$/i

export default handler
