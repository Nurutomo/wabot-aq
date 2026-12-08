/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md.
   Perbaikan dari sumber: guard text kosong (no(undefined) dulu crash),
   guard m.quoted undefined, pasangan undefined dinormalkan ke '', branding
   'ArieTube bot' dihapus, contextInfo.mentionedJid -> options.mentions
   (yang diteruskan LegacyClient), referensi .ikhlasin (tidak ada di target) dihapus. */
let handler = async (m, { conn, text }) => {
  function no(number) {
    return number.replace(/\s/g, '').replace(/([@+-])/g, '')
  }

  text = text ? no(text) : ''

  let number = ''
  if (text) {
    if (isNaN(text)) {
      number = text.split('@')[1] || ''
    } else {
      number = text
    }
  }

  if (number.length > 15 || (number.length < 9 && number.length > 0)) return conn.reply(m.chat, `*Tag target !*`, m)

  let user, orang
  if (!text && !m.quoted) {
    user = m.sender
    orang = 'Kamu'
  } else if (m.quoted && m.quoted.sender) {
    user = m.quoted.sender
    orang = 'Orang yang kamu tag'
  } else if (m.mentionedJid && m.mentionedJid[0]) {
    user = m.mentionedJid[0]
    orang = 'Orang yang kamu tag'
  } else if (text) {
    user = number + '@s.whatsapp.net'
    orang = 'Orang yang kamu tag'
  } else {
    user = m.sender
    orang = 'Kamu'
  }

  let rec = global.db.data.users[user]
  if (typeof rec == 'undefined') {
    return m.reply('*Orang yang anda tag tidak terdaftar di Bot.*')
  }

  let pasangan = rec.pasangan || ''
  if (pasangan && typeof global.db.data.users[pasangan] == 'undefined') {
    return m.reply('*Pacar/gebetan target tidak terdaftar di bot.*')
  }

  if (pasangan == '') {
    conn.reply(m.chat, `*${orang} tidak memiliki pasangan dan tidak sedang menembak siapapun*\n\n*Ketik .tembak @user untuk menembak seseorang*`, m)
  } else if (global.db.data.users[pasangan].pasangan != user) {
    conn.reply(m.chat, `*${orang} sedang digantung oleh @${pasangan.split('@')[0]} karena sedang tidak diterima atau ditolak*`, m, {
      mentions: [pasangan]
    })
  } else {
    conn.reply(m.chat, `*${orang} sedang menjalani hubungan dengan @${pasangan.split('@')[0]} 🥳🥳*`, m, {
      mentions: [pasangan]
    })
  }
}
handler.help = ['cekpacar2']
handler.tags = ['fun']
// [Audit bentrok 2026-12-04] 'cekpacar'/'ckpc' milik plugins/fun/cekpacar.js (xorizn, DB xorizn).
// Versi ini memakai global.db.data.users, jadi dipisah namanya agar status pasangan tidak campur.
handler.command = /^(cekpacar2)$|^ckpc2$/i
handler.limit = true
handler.group = true
handler.fail = null
module.exports = handler
