// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/cekmember.js — 2026-11-28.
// Perubahan: format modul sumber {name, command, run} -> kontrak target;
// metadata grup diambil dari groupMetadata yang disediakan handler.js
// (fallback conn.groupMetadata); penghitung admin menoleransi bentuk
// Baileys 7 (p.admin 'admin'/'superadmin') maupun boolean isAdmin.
let handler = async (m, { conn, groupMetadata }) => {
  let meta = groupMetadata
  if (!meta) meta = await conn.groupMetadata(m.chat)
  const ps = meta.participants || []
  const sa = ps.filter((p) => p.admin === 'superadmin' || p.isSuperAdmin).length
  const ad = ps.filter((p) => p.admin === 'admin' || p.isAdmin).length
  const cc = {}
  for (const p of ps) {
    const id = p.jid || p.id || ''
    const n = String(id).split('@')[0]
    const k = n.startsWith('62') ? '🇮🇩 Indonesia (+62)'
      : n.startsWith('1') ? '🇺🇸 AS/Kanada (+1)'
      : n.startsWith('60') ? '🇲🇾 Malaysia (+60)'
      : n.startsWith('65') ? '🇸🇬 Singapura (+65)'
      : n.startsWith('91') ? '🇮🇳 India (+91)'
      : /@lid/.test(id) ? '🔒 ID tersembunyi' : '🌍 Lainnya'
    cc[k] = (cc[k] || 0) + 1
  }
  m.reply(
    '📈 *KOMPOSISI GRUP*\n\n' +
      `▬ *Nama:* ${meta.subject || '-'}\n` +
      `▬ *Total anggota:* ${ps.length}\n` +
      `▬ *Owner grup:* ${sa}\n` +
      `▬ *Admin:* ${ad}\n` +
      `▬ *Member biasa:* ${ps.length - sa - ad}\n` +
      `▬ *Dibuat:* ${meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }) : '-'}\n\n` +
      '*Asal nomor*\n' +
      Object.entries(cc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `➥ ${k}: ${v}`).join('\n')
  )
}
handler.help = ['cekmember', 'statgrup', 'komposisi']
handler.tags = ['group']
handler.command = /^(cekmember|statgrup|komposisi|cekm|sta|ko)$/i
handler.group = true

module.exports = handler
