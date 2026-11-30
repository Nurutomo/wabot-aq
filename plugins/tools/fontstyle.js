// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-fontstyle.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-fontstyle.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-fontstyle.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/fontstyle.js): konversi teks ke berbagai
// font aesthetic Unicode (.fontstyle <style> <teks> + list). Implementasi ini
// ditulis dari nol dengan tabel pemetaan Unicode sendiri.
// Alias 'font' DIHAPUS (bentrok dengan plugin yang sudah termuat).
const STYLES = {
  bold: '𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳',
  italic: '𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧',
  bolditalic: '𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛',
  mono: '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣',
  script: '𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏',
  fraktur: '𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷',
  double: '𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫',
  circled: 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ',
  squared: '🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🄄🅅🅆🅇🅈🅉',
  smallcaps: 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'
}
const config = {
  name: 'fontstyle',
  alias: ['fontstyle', 'fon'],
  category: 'tools',
  description: 'Konversi teks ke berbagai font aesthetic Unicode',
  usage: '.fontstyle <style> <teks> | .fontstyle list'
}
function convert(text, glyphs) {
  return [...text].map((c) => {
    if (c >= 'a' && c <= 'z') return [...glyphs][c.charCodeAt(0) - 97] || c
    return c
  }).join('')
}
async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    if (!arg || arg.toLowerCase() === 'list') {
      await m.reply('Style tersedia:\n' + Object.keys(STYLES).join(', ') + '\n\nContoh: .fontstyle bold halo dunia')
      return
    }
    const [style, ...rest] = arg.split(/\s+/)
    const glyphs = STYLES[style.toLowerCase()]
    if (!glyphs) { await m.reply(`Style "${style}" tidak ada. Lihat: .fontstyle list`); return }
    const teks = rest.join(' ')
    if (!teks) { await m.reply(`Contoh: .fontstyle ${style.toLowerCase()} <teks>`); return }
    await m.reply(convert(teks, glyphs))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}
handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['fontstyle <style> <teks>', 'fontstyle list']
handler.tags = ['tools']
module.exports = handler