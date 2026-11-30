// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aiexpense.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aiexpense.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aiexpense.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aiexpense.js): Catat pengeluaran dengan bahasa natural: "<deskripsi> <jumlah>" (15rb/2jt/50000), list (20 terakhir + total), clear.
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
  name: 'aiexpense',
  alias: ['aiexpense', 'xpn'],
  category: 'smart',
  description: 'Catat pengeluaran harian',
  usage: '.aiexpense <deskripsi> <jumlah>'
}

function parseAmount(text) {
  const t = String(text).toLowerCase().replace(/\./g, '')
  let mm = t.match(/(\d+(?:,\d+)?)\s*(jt|juta)/)
  if (mm) return Math.round(parseFloat(mm[1].replace(',', '.')) * 1000000)
  mm = t.match(/(\d+(?:,\d+)?)\s*(rb|ribu|k)/)
  if (mm) return Math.round(parseFloat(mm[1].replace(',', '.')) * 1000)
  mm = t.match(/(\d[\d,]*)/)
  if (mm) return parseInt(mm[1].replace(/,/g, ''), 10)
  return 0
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const input = esc(ctx.text ?? '')
  const s = store()
  if (!s.aiexpense) s.aiexpense = {}
  if (!s.aiexpense[m.sender]) s.aiexpense[m.sender] = []
  const list = s.aiexpense[m.sender]
  if (!input) {
    return m.reply('💰 *Catat Pengeluaran*\n\nCara pakai: ' + p + 'aiexpense <deskripsi> <jumlah>\nContoh: ' + p + 'aiexpense beli kopi 15rb\n\nLihat: ' + p + 'aiexpense list\nReset: ' + p + 'aiexpense clear')
  }
  if (input.toLowerCase() === 'list') {
    if (!list.length) return m.reply('💰 Belum ada pengeluaran tercatat.')
    let total = 0
    let text = '💰 *Pengeluaran*\n\n'
    list.slice(-20).forEach((e, i) => { text += (i + 1) + '. ' + e.desc + ' — *' + fmtRp(e.amount) + '*\n'; total += e.amount })
    text += '\n*Total: ' + fmtRp(total) + '*'
    return m.reply(text)
  }
  if (input.toLowerCase() === 'clear') {
    s.aiexpense[m.sender] = []
    saveDb()
    return m.reply('💰 Pengeluaran direset.')
  }
  const amount = parseAmount(input)
  if (!amount) return m.reply('❌ Jumlah tidak terbaca. Contoh: ' + p + 'aiexpense beli kopi 15rb')
  const desc = input.replace(/\d[\d.,]*\s*(rb|ribu|k|jt|juta)?/gi, '').trim() || 'Pengeluaran'
  list.push({ desc, amount, date: Date.now() })
  saveDb()
  return m.reply('💰 *Pengeluaran dicatat*\n\nItem: ' + desc + '\nNominal: *' + fmtRp(amount) + '*')
}

handler.command = ['aiexpense', 'xpn']
handler.help = ['.aiexpense <deskripsi> <jumlah>']
handler.tags = ['smart']
module.exports = handler