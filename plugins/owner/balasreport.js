// Stage 5 Batch C #117 — balas report/request dari owner (adaptasi ShiraoriBOT-V3 balasreport.js, MIT)
// Perubahan dari sumber:
// - Regex nomor disesuaikan ke format report target (plugins/tools/report.js):
//   "*「 REPORT 」*\nNomor : wa.me/628xxx\nPesan : ..." — sumber mengharapkan
//   "📱 *Nomor*: 628xxx" dan "📩 REQUEST"/"🚨 REPORT" yang tidak dipakai target.
// - Kirim log ke grup LOG_GROUP sumber (ID grup asing 120363407596132234@g.us)
//   DIBUANG — grup itu bukan milik target, isinya balasan owner akan bocor.
// - jidToNum sumber (helper global Shiraori, tidak ada di target) diganti parsing lokal.
// - Lookup user memakai kunci JID lengkap target, bukan nomor saja.
// - Gate: handler.rowner (sumber handler.owner).
let handler = async (m, { conn, text, usedPrefix, command }) => {
    if (!m.quoted) throw (
        `❓ *Cara pakai:*\n\n` +
        `1. Buka pesan *REPORT* atau *REQUEST* dari bot\n` +
        `2. *Reply* pesan tersebut\n` +
        `3. Ketik: *${usedPrefix + command} <pesan balasan>*\n\n` +
        `Contoh:\n` +
        `_${usedPrefix + command} Halo, laporan kamu sudah kami terima dan sedang diproses!_`
    )

    if (!text) throw `❌ Tulis pesan balasannya!\nContoh: *${usedPrefix + command} Sudah diperbaiki, coba restart bot kamu.*`

    const quotedText = m.quoted.text || m.quoted.caption || ''
    // Format target (plugins/tools/report.js): "Nomor : wa.me/628xxx"
    const nomorMatch = quotedText.match(/Nomor\s*:\s*wa\.me\/([0-9]+)/)
    if (!nomorMatch) throw (
        `❌ Gagal membaca nomor pengirim dari pesan yang di-reply!\n\n` +
        `Pastikan kamu me-reply pesan *REPORT* atau *REQUEST* yang dikirim bot, bukan pesan lain.`
    )

    const targetNum = nomorMatch[1]
    const targetJid = targetNum + '@s.whatsapp.net'
    const targetUser = (global.db.data.users || {})[targetJid]
    const targetName = (targetUser && targetUser.name) || targetNum

    const isRequest = /REQUEST/.test(quotedText)
    const typeLabel = isRequest ? '📩 REQUEST' : '🚨 REPORT'
    const typeCmd = isRequest ? 'request' : 'report'

    const pesanMatch = quotedText.match(/Pesan\s*:\s*([\s\S]+)/)
    const pesanAsli = pesanMatch ? pesanMatch[1].trim() : '_(tidak diketahui)_'

    const ownerNum = String(m.sender || '').split('@')[0]
    const ownerData = (global.db.data.users || {})[m.sender]
    const ownerName = (ownerData && ownerData.name) || 'Owner'
    const time = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })

    const pesanKeUser =
        `╭─「 📬 *BALASAN ${typeLabel}* 」\n` +
        `│\n` +
        `│  👑 *Dari:* Owner (${ownerName})\n` +
        `│  🕐 *Waktu:* ${time}\n` +
        `│\n` +
        `│  ── *${typeLabel} kamu:* ──\n` +
        `│  ${pesanAsli.split('\n').join('\n│  ')}\n` +
        `│\n` +
        `│  ── *Balasan:* ──\n` +
        `│  ${text.split('\n').join('\n│  ')}\n` +
        `│\n` +
        `╰─────────────────`

    try {
        await conn.sendMessage(targetJid, { text: pesanKeUser })
    } catch (e) {
        console.log('[BALASREPORT] Gagal kirim ke user:', e.message)
        throw `❌ Gagal mengirim balasan ke *${targetName}* (${targetNum})!\nPastikan nomor masih aktif.`
    }

    m.reply(
        `╭─「 ✅ *BALASAN TERKIRIM* 」\n` +
        `│\n` +
        `│  📬 *Tipe:* ${typeLabel}\n` +
        `│  👤 *Kepada:* ${targetName} (${targetNum})\n` +
        `│  💬 *Pesan:* ${text.length > 60 ? text.slice(0, 60) + '...' : text}\n` +
        `│\n` +
        `╰─────────────────`.trim()
    )
}

handler.help = ['balasreport <pesan>', 'balasrequest <pesan>']
handler.tags = ['owner']
handler.command = /^(balasreport|balasrequest|bls|blsr)$/i
handler.rowner = true

module.exports = handler
