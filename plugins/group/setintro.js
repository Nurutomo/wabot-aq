// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
let handler = async (m, { text, command }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'deli': 'delintro', 'seti': 'setintro' };
  command = _ALIASMAP[command] || command;
  if (!m.isGroup) throw 'Fitur ini hanya untuk grup!'

  let chat = global.db.data.chats[m.chat] || (global.db.data.chats[m.chat] = {})

  if (command === 'setintro') {
    if (!text) throw `Contoh penggunaan:
.setintro Selamat datang di grup ini

\`\`\`
╭─〔 CARD INTRO 〕
│ • Name        :
│ • Gender      :
│ • Umur        :
│ • Asal        :
│ • Anime Fav   :
│ • Husbu/Waifu :
╰───────────────♡
\`\`\``

    chat.intro = text
    return m.reply('✅ Intro grup berhasil disimpan')
  }

  if (command === 'intro') {
    if (!chat.intro) throw 'Intro belum diset'
    return m.reply(chat.intro)
  }

  if (command === 'delintro') {
    if (!chat.intro) throw 'Intro belum ada'
    delete chat.intro
    return m.reply('🗑️ Intro berhasil dihapus')
  }
}

handler.help = ['setintro', 'intro', 'delintro']
handler.tags = ['group']
handler.command = /^(setintro|intro|delintro)$|^seti$|^deli$/i
handler.admin = true
handler.group = true

module.exports = handler