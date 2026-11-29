// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/listwar.js
// + src/engine/aurora/src/lib/listWar.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: logika trigger + penyimpanan list ditulis ulang ke kontrak target;
// daftar list disimpan di global.db.data.chats[].groupLists dan saklar di
// chat.listWar ('on'/'off', default mati). Trigger jalan lewat handler.all di
// file ini (kata 'list' atau nama list tanpa prefix, cooldown 5 detik).
// CATATAN: command addlist/dellist belum ada di target (masuk Wave 2 dari sumber
// lain) — sampai ada, list tidak bisa diisi dan trigger 'list' menampilkan pesan
// daftar kosong. W2 harus memakai field chat.groupLists yang sama.
const MAX_LISTS = 50
const MAX_TRIGGER_LEN = 40
const cooldown = new Map()

function getChat(m) {
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  return chat
}
function isEnabled(chat) { return chat.listWar === 'on' }
function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim() }
function getLists(chat) {
  let lists = chat.groupLists
  return lists && typeof lists === 'object' && !Array.isArray(lists) ? lists : {}
}
function findMatches(lists, text) {
  let t = norm(text)
  if (!t || t.length > MAX_TRIGGER_LEN) return []
  if (lists[t]) return [lists[t]]
  let byFirstWord = Object.values(lists).filter(l => l.name.split(' ')[0] === t)
  if (byFirstWord.length) return byFirstWord
  if (t === 'war') return Object.values(lists)
  return []
}
const EMPTY_TEXT = 'Tidak Ada List Di Grup Ini, silakan ketik *addlist* untuk membuat baru\n\nHanya *admin* yang dapat menambah / menghapus list'
function renderList(lists) {
  let names = Object.keys(lists)
  let txt = '╭┈┈⬡「 📋 *DAFTAR LIST* 」\n'
  for (const n of names) txt += `┃ • ${n}\n`
  txt += '╰┈┈┈┈┈┈┈⬡\n\n> Ketik nama list (contoh: *' + names[0] + '*) untuk melihat isinya\n> Hanya admin yang dapat menambah / menghapus list'
  return txt
}
function onCooldown(chatJid, body) {
  let key = `${chatJid}|${norm(body)}`
  let last = cooldown.get(key) || 0
  if (Date.now() - last < 5000) return true
  cooldown.set(key, Date.now())
  return false
}

let handler = async (m, { args, usedPrefix }) => {
  let action = (args[0] || '').toLowerCase()
  let chat = getChat(m)
  if (!action) {
    let on = isEnabled(chat)
    return m.reply(`📋 *LIST TRIGGER*\n\n> Status: *${on ? '✅ Aktif' : '❌ Nonaktif'}*\n> Jumlah list: *${Object.keys(getLists(chat)).length}*\n\n> \`${usedPrefix}listwar on\` / \`${usedPrefix}listwar off\`\n> Kalau aktif, ketik nama list (contoh: *war*) atau *list* tanpa prefix, bot langsung membalas.`)
  }
  if (action === 'on') {
    chat.listWar = 'on'
    return m.reply('✅ *List trigger diaktifkan*\n\n> Ketik *list* untuk melihat daftar list grup ini.')
  }
  if (action === 'off') {
    chat.listWar = 'off'
    return m.reply(`❌ *List trigger dinonaktifkan*\n\n> List tetap tersimpan, dan command \`${usedPrefix}list\` masih bisa dipakai.`)
  }
  return m.reply(`❌ Gunakan \`${usedPrefix}listwar on\` atau \`${usedPrefix}listwar off\``)
}
handler.all = async function (m) {
  if (!m.isGroup || m.fromMe || !m.text) return
  let chat = global.db.data.chats[m.chat]
  if (!chat || !isEnabled(chat)) return
  let lists = getLists(chat)
  let hasLists = Object.keys(lists).length > 0
  let t = norm(m.text)
  if (t === 'list' && !lists[t]) {
    if (onCooldown(m.chat, m.text)) return
    await m.reply(hasLists ? renderList(lists) : EMPTY_TEXT)
    return
  }
  if (!hasLists) return
  let found = findMatches(lists, m.text)
  if (!found.length) return
  if (onCooldown(m.chat, m.text)) return
  await m.reply(found.map(l => l.content).join('\n\n'))
}
handler.help = ['listwar on/off']
handler.tags = ['group']
handler.command = /^(listwar|triggerlist|autolist|lstw|tri|aut)$/i
handler.group = true
handler.admin = true

module.exports = handler
