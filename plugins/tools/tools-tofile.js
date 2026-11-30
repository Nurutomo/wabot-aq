// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/tools/tools-tofile.js -> plugins/tools/tools-tofile.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Ditulis ulang in-memory: sumber menulis berkas ke data/tofile/ lalu mengirim dan
//   menghapusnya. Versi ini TIDAK menulis file apa pun ke disk (buffer langsung
//   dikirim sebagai dokumen) — menutup celah tulis-file-dari-chat.
const MIME_MAP = {
  js: "application/javascript",
  mjs: "application/javascript",
  cjs: "application/javascript",
  ts: "application/typescript",
  json: "application/json",
  yml: "text/yaml",
  yaml: "text/yaml",
  env: "text/plain",
  txt: "text/plain",
  md: "text/markdown",
  log: "text/plain",
  csv: "text/csv",
  html: "text/html",
  css: "text/css",
  xml: "application/xml",
  sql: "application/sql",
  db: "application/octet-stream",
  sqlite: "application/octet-stream",
  sqlite3: "application/octet-stream",
  bin: "application/octet-stream",
  dat: "application/octet-stream",
  pdf: "application/pdf"
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!m.quoted)
    return m.reply(
      `Contoh:\n${usedPrefix + command} namafile.js (reply teks / dokumen)\n\n` +
      `Format didukung:\n` +
      Object.keys(MIME_MAP).join(", ")
    )

  if (!text)
    return m.reply("❌ Nama file wajib diisi")

  const fileName = text.trim()
  const ext = fileName.split(".").pop().toLowerCase()

  const mime = MIME_MAP[ext]
  if (!mime)
    return m.reply(
      `❌ Ekstensi .${ext} tidak didukung\n\n` +
      `Gunakan salah satu:\n${Object.keys(MIME_MAP).join(", ")}`
    )

  try {
    let buffer
    if (m.quoted.text) {
      buffer = Buffer.from(m.quoted.text, 'utf-8')
    } else if (m.quoted.message?.documentMessage) {
      buffer = await m.quoted.download()
    } else {
      return m.reply("❌ Reply harus berupa teks atau dokumen")
    }
    if (!buffer?.length) return m.reply("❌ Isi kosong, tidak ada yang dikirim.")

    await conn.sendMessage(
      m.chat,
      {
        document: buffer,
        fileName,
        mimetype: mime,
        caption: "✅ Success convert *tofile!*"
      },
      { quoted: m }
    )
  } catch (e) {
    console.error(e)
    m.reply("⚠️ Gagal membuat file")
  }
}

handler.help = ["tofile <namafile.ext>"]
handler.tags = ["tools"]
handler.command = /^tofile$/i
handler.limit = true

module.exports = handler;
