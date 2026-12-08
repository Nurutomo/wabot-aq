// Migrated from plugins-foreign/rara-rewrite/rara-otherB-bucketlist.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-bucketlist.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-bucketlist.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/bucketlist.js): Bucket list per pengguna per chat: add <target>, done <id>, undone <id>, list, clear; tiap item punya id berurutan.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// 

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'bucketlist',
  alias: ['bucketlist', 'buck'],
  category: 'smart',
  description: 'Bucket list: catat target hidup',
  usage: '.bucketlist <add|done|list|clear>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'list').toLowerCase()
  const s = store()
  if (!s.bucketlist) s.bucketlist = {}
  const key = m.chat + '|' + m.sender
  if (!s.bucketlist[key]) s.bucketlist[key] = { items: [], counter: 0 }
  const mine = s.bucketlist[key]
  if (sub === 'add' || sub === 'tambah') {
    const item = args.slice(1).join(' ').trim()
    if (!item) return m.reply('❌ Format: ' + p + 'bucketlist add <target>\nContoh: ' + p + 'bucketlist add Naik gunung Semeru')
    mine.counter++
    mine.items.push({ id: mine.counter, text: item, done: false })
    saveDb()
    return m.reply('🪣 *Target ditambah*\n\n' + item + '\nID: #' + mine.counter + '\nTotal target: ' + mine.items.length)
  }
  if (sub === 'done' || sub === 'selesai' || sub === 'capai') {
    const id = parseInt(args[1] || '0', 10)
    const it = mine.items.find((x) => x.id === id)
    if (!it) return m.reply('❌ Target #' + id + ' tidak ditemukan.')
    it.done = true
    saveDb()
    return m.reply('✅ Tercapai: *' + it.text + '* 🎉')
  }
  if (sub === 'undone' || sub === 'batal') {
    const id = parseInt(args[1] || '0', 10)
    const it = mine.items.find((x) => x.id === id)
    if (!it) return m.reply('❌ Target #' + id + ' tidak ditemukan.')
    it.done = false
    saveDb()
    return m.reply('↩️ Target #' + id + ' dikembalikan ke belum tercapai.')
  }
  if (sub === 'clear' || sub === 'reset' || sub === 'hapus') {
    s.bucketlist[key] = { items: [], counter: 0 }
    saveDb()
    return m.reply('🪣 Bucket list dikosongkan.')
  }
  if (!mine.items.length) return m.reply('🪣 *Bucket List*\n\nBelum ada target.\nTambah: ' + p + 'bucketlist add <target>')
  const doneN = mine.items.filter((x) => x.done).length
  let text = '🪣 *Bucket List* (' + doneN + '/' + mine.items.length + ' tercapai)\n\n'
  mine.items.forEach((it) => { text += (it.done ? '✅' : '⬜') + ' #' + it.id + ' ' + it.text + '\n' })
  text += '\nTandai tercapai: ' + p + 'bucketlist done <id>'
  return m.reply(text)
}

handler.command = ['bucketlist', 'buck']
handler.help = ['.bucketlist <add|done|list|clear>']
handler.tags = ['smart']
module.exports = handler