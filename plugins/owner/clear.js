let handler = async (m, { conn, command, args }) => {
  const _ALIASMAP = { 'cl': 'clearchat', 'dltc': 'deletechat', 'mut': 'mutechat' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let chats
  const all = typeof conn.chats.all === 'function' ? conn.chats.all() : []
  if (/group|gc/i.test(args[0] || '')) chats = all.filter(v => v.jid.endsWith('g.us') && !v.pin).map(v => v.jid)
  else if (/chat|private/i.test(args[0] || '')) chats = all.filter(v => v.jid.endsWith('.net') && !v.pin).map(v => v.jid)
  else if (/all/i.test(args[0] || '')) chats = all.filter(v => v.jid && !v.pin).map(v => v.jid)
  else chats = [m.chat]
  let isDelete = /^(delete)/i.test(command)
  let isClear = /^(clear)/i.test(command)
  const raw = conn.sock || conn
  if (typeof raw.chatModify !== 'function') return m.reply('Fitur ini butuh klien Baileys 7 (chatModify tidak tersedia).')
  let gagal = 0
  for (let id of chats) {
    try {
      if (isDelete) await raw.chatModify({ delete: true }, id)
      else if (isClear) await raw.chatModify({ clear: { messages: [] } }, id)
      else await raw.chatModify({ mute: Date.now() + 31536000000 }, id)
    } catch (_) { gagal++ }
  }
  conn.reply(m.chat, chats.length + ` chat ${args[0] ? args[0] : ''} telah dib` + ((isDelete || isClear) ? 'ersihkan' : 'isukan selamanya') + (gagal ? ` (${gagal} gagal)` : ''), m)
}
handler.help = [
  'clearchat', 
  'clearchat chat', 
  'clearchat group', 
  'clearchat all', 
  'deletechat', 
  'deletechat chat', 
  'deletechat group', 
  'deletechat all', 
  'mutechat', 
  'mutechat chat',
  'mutechat group', 
  'mutechat all'
]
handler.tags = ['owner']
handler.command = /^(clear|delete|mute)chat$|^cl$|^dltc$|^mut$/i
handler.owner = true

module.exports = handler
