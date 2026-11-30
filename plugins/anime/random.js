// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 14 Batch D 2026-11-29] random — RYO-YAMADA-MD plugins/anime/random.js; alias 'naruto' DIPANGKAS (bentrok plugins/tools/animeinfo.js); AIRich sumber tak ada di target -> conn.sendFile; m.react -> helper raw sock; raw.githubusercontent.com/KazukoGans/database live (miku.json terverifikasi).
const fetch = require('node-fetch')
const base = 'https://raw.githubusercontent.com/KazukoGans/database/main/anime/'

let handler = async (m, { conn, command }) => {
  const sock = conn.sock || conn
  const react = async (emoji) => {
    try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  await react('✨')

  try {
    let res = await fetch(`${base}${command}.json`)
    let json = await res.json()

    if (!json.length) throw 'Tidak ditemukan'

    let img = json[Math.floor(Math.random() * json.length)]

    await conn.sendFile(m.chat, img, command + '.jpg', `✿ Character : ${command}`, m)

    await react('✅')

  } catch (e) {
    console.error(e)
    await react('❌')
    m.reply('Gagal mengambil anime')
  }
}

handler.help = [
  'akira', 'akiyama', 'anna', 'asuna', 'ayuzawa', 'boruto', 'chitanda', 'chitoge',
  'deidara', 'doraemon', 'emilia', 'erza', 'gremory', 'hestia', 'hinata', 'inori',
  'itachi', 'isuzu', 'itori', 'kaga', 'kagura', 'kakasih', 'kaori', 'kaneki', 'kosaki',
  'kotori', 'kuriyama', 'kuroha', 'kurumi', 'madara', 'mikasa', 'miku', 'minato',
'natsukawa', 'neko2', 'nekohime', 'nezuko', 'nishimiya', 'onepiece',
  'pokemon', 'rem', 'rize', 'sagiri', 'sakura', 'sasuke', 'shina', 'shinka', 'shizuka',
  'shota', 'tomori', 'toukachan', 'tsunade', 'yatogami', 'yuki'
];
handler.command = [
  'akira', 'akiyama', 'anna', 'asuna', 'ayuzawa', 'boruto', 'chitanda', 'chitoge',
  'deidara', 'doraemon', 'emilia', 'erza', 'gremory', 'hestia', 'hinata', 'inori',
  'itachi', 'isuzu', 'itori', 'kaga', 'kagura', 'kakasih', 'kaori', 'kaneki', 'kosaki',
  'kotori', 'kuriyama', 'kuroha', 'kurumi', 'madara', 'mikasa', 'miku', 'minato',
'natsukawa', 'neko2', 'nekohime', 'nezuko', 'nishimiya', 'onepiece',
  'pokemon', 'rem', 'rize', 'sagiri', 'sakura', 'sasuke', 'shina', 'shinka', 'shizuka',
  'shota', 'tomori', 'toukachan', 'tsunade', 'yatogami', 'yuki'
, 'aki', 'ayu', 'chit', 'chtg', 'dei', 'dor', 'gre', 'kaka', 'kuri', 'nats', 'nek', 'nis', 'onep', 'pok', 'shiz', 'touk', 'tsun', 'yat'];

handler.tags = ['anime']
handler.limit = true

module.exports = handler