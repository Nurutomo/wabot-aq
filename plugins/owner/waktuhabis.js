// Stage 5 Batch C #108 — masa aktif habis: kirim perpisahan lalu keluar grup
// (adaptasi ShiraoriBOT-V3 waktuhabisjs.js, MIT)
// Perubahan dari sumber: blok auto-reload fs.watchFile di akhir file dibuang
// (target memakai loader/reload sendiri); gate rowner dipertahankan.
'use strict'

const sleep = ms => new Promise(r => setTimeout(r, ms))

let handler = async (m, { conn, args, usedPrefix, command }) => {
    const jidGrup = args[0] && args[0].trim()

    if (!jidGrup) {
        return m.reply(
            `╭─「 ⏳ *WAKTU HABIS* 」\n` +
            `│\n` +
            `│  Cara pakai:\n` +
            `│  *${usedPrefix}${command} [jid grup]*\n` +
            `│\n` +
            `│  Contoh:\n` +
            `│  *${usedPrefix}${command} 1200000000-1609459200@g.us*\n` +
            `│\n` +
            `│  ⚠️ Bot akan:\n` +
            `│  1. Kirim pesan perpisahan ke grup\n` +
            `│  2. Kirim pesan ke kamu (owner)\n` +
            `│  3. Keluar dari grup otomatis\n` +
            `╰─────────────────────────────`.trim()
        )
    }

    if (!jidGrup.endsWith('@g.us')) {
        return m.reply(
            `❌ Format JID grup salah!\n\n` +
            `JID grup harus diakhiri dengan *@g.us*\n` +
            `Contoh: *1200000000-1609459200@g.us*`
        )
    }

    let groupMeta
    try {
        groupMeta = await conn.groupMetadata(jidGrup)
    } catch (e) {
        return m.reply(
            `❌ Grup tidak ditemukan atau bot tidak ada di grup!\n\n` +
            `JID: \`${jidGrup}\`\n` +
            `Error: ${e.message}`
        )
    }

    const namaGrup = (groupMeta && groupMeta.subject) || 'Grup'

    await m.reply(
        `╭─「 ⏳ *KONFIRMASI* 」\n` +
        `│\n` +
        `│  Grup   : *${namaGrup}*\n` +
        `│  JID    : \`${jidGrup}\`\n` +
        `│\n` +
        `│  Bot akan kirim pesan perpisahan\n` +
        `│  dan keluar dari grup ini.\n` +
        `│\n` +
        `│  ⏳ Proses dimulai dalam 3 detik...\n` +
        `╰─────────────────────────────`.trim()
    )

    await sleep(3000)

    const pesanGrup =
        `╭─「 ⏳ *MASA AKTIF HABIS* 」\n` +
        `│\n` +
        `│  Assalamualaikum semuanya 🙏\n` +
        `│\n` +
        `│  Masa aktif bot di grup ini\n` +
        `│  telah *habis* dan tidak diperpanjang.\n` +
        `│\n` +
        `│  Terima kasih telah menggunakan\n` +
        `│  layanan bot kami selama ini! 🤍\n` +
        `│\n` +
        `│  Bot akan keluar dari grup ini\n` +
        `│  dalam beberapa saat.\n` +
        `│\n` +
        `│  _Wassalamualaikum Wr. Wb._ 👋\n` +
        `╰─────────────────────────────`

    try {
        await conn.sendMessage(jidGrup, { text: pesanGrup })
    } catch (e) {
        return m.reply(`❌ Gagal kirim pesan ke grup!\nError: ${e.message}`)
    }

    await sleep(3000)

    try {
        await conn.groupLeave(jidGrup)
    } catch (e) {
        return m.reply(
            `⚠️ Pesan berhasil dikirim tapi gagal keluar dari grup!\n` +
            `Error: ${e.message}\n\n` +
            `Coba keluarkan bot secara manual dari grup.`
        )
    }

    await m.reply(
        `╭─「 ✅ *SELESAI* 」\n` +
        `│\n` +
        `│  ✅ Pesan perpisahan terkirim\n` +
        `│  ✅ Bot keluar dari grup\n` +
        `│\n` +
        `│  📋 *Detail:*\n` +
        `│  Grup  : *${namaGrup}*\n` +
        `│  JID   : \`${jidGrup}\`\n` +
        `│  Waktu : ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}\n` +
        `│\n` +
        `╰─────────────────────────────`.trim()
    )
}

handler.help = ['waktuhabis [jidgrup]']
handler.tags = ['owner']
handler.command = /^(waktuhabis|masahabis|botkeluar|wa|masa|bo)$/i
handler.rowner = true

module.exports = handler
