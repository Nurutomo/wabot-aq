// Migrated from plugins-foreign/rara-rewrite/rara-otherA-crowdfund.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-crowdfund.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-crowdfund.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aicrowdfund.js): crowdfund grup — buat
// penggalangan (admin), donor (catat janji donasi, BUKAN uang asli), info,
// close, hapus. Ditulis ulang dari nol dengan penyimpanan in-memory per grup.
// Tidak ada transaksi uang sungguhan di sini — hanya pencatatan janji.
const COMMANDS = ['aicrowdfund', 'crowdfund']

const config = {
  name: 'aicrowdfund',
  alias: ['crowdfund', 'crw', 'cro'],
  category: 'smart',
  description: 'Crowdfund grup — penggalangan transparan (pencatatan janji donasi)',
  usage: 'crowdfund buat <judul> <target> | crowdfund donor <nominal> | crowdfund info | crowdfund close | crowdfund hapus'
}

const funds = new Map() // gid -> fund
const isAdminLike = (m) => !!(m.isAdmin || m.isOwner || m.isROwner)
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')

function progressBar(current, target) {
  const pct = Math.min(100, Math.floor((current / target) * 100))
  const filled = Math.floor(pct / 10)
  return '▰'.repeat(filled) + '▱'.repeat(10 - filled) + ' ' + pct + '%'
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const gid = m.chat
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const isGroup = !!m.isGroup || String(gid || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Crowdfund hanya bisa dipakai di grup.')
    return
  }
  if (sub === 'buat' || sub === 'create') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const target = parseInt(args[args.length - 1], 10)
    const title = args.slice(1, -1).join(' ').trim()
    if (!title || !target || target < 1000) {
      await m.reply(`Format: ${p}crowdfund buat <judul> <target>\n💡 Contoh: ${p}crowdfund buat Beli gift ultah 50000`)
      return
    }
    const data = { title, target, collected: 0, contributors: {}, deadline: Date.now() + 7 * 86400000, createdBy: m.sender, createdAt: Date.now(), status: 'active' }
    funds.set(gid, data)
    await m.reply(
      `💰 *CROWDFUND DIBUAT*\n\n` +
      `Judul: ${title}\n` +
      `Target: ${fmtRp(target)}\n` +
      `Deadline: ${new Date(data.deadline).toLocaleDateString('id-ID')}\n\n` +
      `Ketik ${p}crowdfund donor <nominal> untuk kontribusi\n` +
      `_Donasi di sini berupa pencatatan janji — transfer uang asli tetap di luar bot._`
    )
    return
  }
  if (sub === 'donor' || sub === 'isi' || sub === 'contribute') {
    const f = funds.get(gid)
    if (!f) { await m.reply(`Belum ada crowdfund aktif. Buat dulu: ${p}crowdfund buat <judul> <target>`); return }
    if (f.status !== 'active') { await m.reply('Crowdfund ini sudah ditutup.'); return }
    const amount = parseInt(args[1], 10)
    if (!amount || amount < 1000) {
      await m.reply(`Format: ${p}crowdfund donor <nominal>\nMinimal Rp1.000. Contoh: ${p}crowdfund donor 10000`)
      return
    }
    f.contributors[m.sender] = (f.contributors[m.sender] || 0) + amount
    f.collected += amount
    await m.reply(
      `✅ *DONASI TERCATAT*\n\n` +
      `Donatur: ${m.pushName || m.sender.split('@')[0]}\n` +
      `Nominal: ${fmtRp(amount)}\n` +
      `Terkumpul: ${fmtRp(f.collected)} / ${fmtRp(f.target)}\n` +
      `${progressBar(f.collected, f.target)}\n\n` +
      `_Ini pencatatan janji donasi — selesaikan transfernya di luar bot ya._`
    )
    return
  }
  if (sub === 'info' || sub === 'cek' || !sub) {
    const f = funds.get(gid)
    if (!f) { await m.reply(`Belum ada crowdfund.\nBuat: ${p}crowdfund buat <judul> <target>`); return }
    const top = Object.entries(f.contributors).sort((a, b) => b[1] - a[1]).slice(0, 5)
    const lines = [
      `💰 *CROWDFUND — ${f.title}*`, '',
      `Target: ${fmtRp(f.target)}`,
      `Terkumpul: ${fmtRp(f.collected)}`,
      `${progressBar(f.collected, f.target)}`,
      `Status: ${f.status === 'active' ? 'Aktif' : 'Ditutup'}`,
      `Deadline: ${new Date(f.deadline).toLocaleDateString('id-ID')}`,
      `Donatur: ${Object.keys(f.contributors).length} orang`
    ]
    if (top.length) {
      lines.push('', '🏆 *Top donatur:*')
      top.forEach(([jid, amt], i) => lines.push(`${i + 1}. ${jid.split('@')[0]} — ${fmtRp(amt)}`))
    }
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'close' || sub === 'tutup') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const f = funds.get(gid)
    if (!f) { await m.reply('Belum ada crowdfund.'); return }
    f.status = 'closed'
    await m.reply(`🔒 *CROWDFUND DITUTUP*\n\n${f.title}\nTerkumpul akhir: ${fmtRp(f.collected)} / ${fmtRp(f.target)} (${Math.min(100, Math.floor((f.collected / f.target) * 100))}%)`)
    return
  }
  if (sub === 'hapus' || sub === 'delete') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    if (!funds.has(gid)) { await m.reply('Belum ada crowdfund.'); return }
    funds.delete(gid)
    await m.reply('🗑️ Crowdfund dihapus.')
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal.\nKetik ${p}crowdfund info untuk status.`)
}

handler.command = [...COMMANDS, "cro", "crw"]
handler.help = ['crowdfund buat <judul> <target>', 'crowdfund donor <nominal>', 'crowdfund info']
handler.tags = ['smart']

module.exports = handler