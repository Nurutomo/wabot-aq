// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// conn.parseMention tak ada di LegacyClient + conn.reply 5-arg dibuang -> m.reply; includes(title) pada array objek diperbaiki ke .some(c => c.title === title). Pembaca .lihatcatatan ada di Batch C.
let handler = async(m, {conn, command, usedPrefix, text}) => {
  let fail = 'format salah, example: ' +usedPrefix+command+ ' Bot|1. Masak'
  global.db.data.users[m.sender].catatan = global.db.data.users[m.sender].catatan || []
  let catatan = global.db.data.users[m.sender].catatan
  let split = text.split('|')
  let title = split[0]
  let isi = split[1]
  if (catatan.some(c => c.title === title)) return m.reply('Judul tidak tersedia!\n\nAlasan: Sudah digunakan')
  if (!title || !isi) return m.reply(fail)
  let cttn = {
    'title': title,
    'isi': isi
  }
  global.db.data.users[m.sender].catatan.push(cttn)
  await m.reply(`Catatan berhasil dibuat!\nUntuk melihat catatan. Ketik: ${usedPrefix}lihatcatatan`)
}

handler.help = ['buatcatatan <title|isi>']
handler.tags = ['internet']
handler.command = /^buatcatatan$|^btc$/i

module.exports = handler
