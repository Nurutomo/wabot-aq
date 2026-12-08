// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
let handler = async(m, { conn, text }) => {
    if (!text) return conn.reply(m.chat, 'Masukan Namamu', m)
    let age = umur[Math.floor(Math.random() * umur.length)]
    m.reply(`Nama Kamu: ${text}\nUmur ${age}`)
}
handler.help = ['tebakumur'].map(v => v + ' <name>')
handler.tags = ['fun']
handler.command = /^(tebakumur)$|^tebr$/i
module.exports = handler
const umur = [
'12 Tahun, Masih Bocil',
'11 Tahun, Bocilll',
'10 Tahun, Aduh Masih Gaboleh Main Hp Dek',
'16 Tahun, Remaja Lah Ya',
'19 Tahun, Remajaa',
'20 Tahun, Udah Nikah?',
'21 Tahun, Udah Ketemu Calon Nih?',
'14 Tahun',
'15 Tahun',
'17 Tahun',
'18 Tahun, Udah Balig Nih'
]