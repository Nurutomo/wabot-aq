// Stage 5 Batch C #109 — kirim pesan ke JID tertentu (adaptasi ShiraoriBOT-V3 pesanotomatis.js, MIT)
// Perubahan dari sumber:
// - Alias .broadcastowner DIBUANG: duplikat plugins/owner/broadcastgroups.js target.
// - Pesan interaktif (generateWAMessageFromContent + lib/baileys-compat sumber,
//   tidak ada di target) diganti kirim teks/media polos via conn.sendMessage.
// - Blok auto-reload fs.watchFile dibuang. Gate: handler.rowner (sumber owner).
// - Normalisasi JID: angka murni >=15 digit dianggap ID grup (@g.us), sisanya personal.
function normalizeJid(input) {
    if (!input) return null
    input = String(input).trim()
    if (input.includes('@')) return input
    const digits = input.replace(/[^0-9]/g, '')
    if (!digits) return null
    if (/^\d{15,}$/.test(digits)) return digits + '@g.us'
    return digits + '@s.whatsapp.net'
}

function normalizeGroupJidForLookup(jid) {
    if (!jid || typeof jid !== 'string') return null
    const atIdx = jid.indexOf('@')
    if (atIdx === -1) return null
    const local = jid.slice(0, atIdx).split(':')[0]
    const server = jid.slice(atIdx + 1).split(':')[0]
    if (server !== 'g.us') return null
    if (!local) return null
    return local + '@g.us'
}

async function botInGroup(conn, jid) {
    try {
        const normalizedTarget = normalizeGroupJidForLookup(jid)
        if (!normalizedTarget) return false
        const groups = await conn.groupFetchAllParticipating()
        if (!groups) return false
        for (const key of Object.keys(groups)) {
            if (normalizeGroupJidForLookup(key) === normalizedTarget) return true
        }
        return false
    } catch (e) {
        console.log('[PESANOTOMATIS] botInGroup error:', e.message)
        return false
    }
}

let handler = async (m, { conn, args, usedPrefix, command, text }) => {
    if (!args[0]) throw `❌ Format salah!\n\n*Cara pakai:*\n${usedPrefix}${command} <jid/nomor> <pesan>\n\n*Contoh:*\n${usedPrefix}${command} 120363xxxxxx@g.us Halo semua!\n${usedPrefix}${command} 6281234567890 Halo kak!\n\n💡 _Bisa juga reply media/pesan untuk diteruskan ke target_`

    const targetRaw = args[0]
    const targetJid = normalizeJid(targetRaw)
    if (!targetJid) throw `❌ JID tidak valid!\n\nContoh format:\n• \`120363xxxxxx@g.us\`  ← grup\n• \`6281234567890\`     ← personal\n• \`6281234567890@s.whatsapp.net\``

    const pesanTeks = args.slice(1).join(' ').trim()
    const quoted = m.quoted
    const adaTeks = pesanTeks.length > 0
    const adaQuoted = !!quoted
    if (!adaTeks && !adaQuoted) {
        throw `❌ Masukkan pesan atau reply sebuah pesan/media!\n\n*Contoh:*\n${usedPrefix}${command} ${targetRaw} Ini pesan yang mau dikirim\n\n_atau reply pesan/gambar/video dengan:_\n${usedPrefix}${command} ${targetRaw}`
    }

    if (targetJid.endsWith('@g.us')) {
        const inGroup = await botInGroup(conn, targetJid)
        if (!inGroup) throw `❌ Bot tidak ada di grup tersebut!\nJID: \`${targetJid}\`\n\nMasukkan bot ke grup dulu.`
    }

    if (adaQuoted) {
        try {
            if (adaTeks) {
                await conn.sendMessage(targetJid, { text: pesanTeks })
                await new Promise(r => setTimeout(r, 500))
            }
            const msgType = (quoted.mtype || Object.keys(quoted.message || {})[0] || 'conversation')
            if (['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage'].includes(msgType)) {
                const media = await quoted.download()
                const mime = (quoted.msg && quoted.msg.mimetype) || 'application/octet-stream'
                const caption = (quoted.msg && quoted.msg.caption) || ''
                const mediaSendMap = {
                    imageMessage: { image: media, caption },
                    videoMessage: { video: media, caption },
                    audioMessage: { audio: media, mimetype: mime, ptt: (quoted.msg && quoted.msg.ptt) || false },
                    documentMessage: { document: media, mimetype: mime, fileName: (quoted.msg && quoted.msg.fileName) || 'file' },
                    stickerMessage: { sticker: media },
                }
                await conn.sendMessage(targetJid, mediaSendMap[msgType] || { text: '[media]' })
            } else {
                const teksPesan = quoted.text || ''
                if (teksPesan) await conn.sendMessage(targetJid, { text: teksPesan })
                else throw new Error('Pesan yang di-reply tidak bisa dibaca sebagai teks/media.')
            }
            return conn.reply(m.chat,
                `✅ *Pesan berhasil diteruskan!*\n\n📤 Target  : \`${targetJid}\`\n📨 Jenis   : ${String(msgType).replace('Message', '')}${adaTeks ? '\n📝 + Teks  : ' + pesanTeks : ''}`, m)
        } catch (e) {
            console.error('[PESANOTOMATIS] Forward error:', e)
            throw `❌ Gagal meneruskan pesan!\nError: ${e.message}`
        }
    }

    try {
        await conn.sendMessage(targetJid, { text: pesanTeks })
        return conn.reply(m.chat,
            `✅ *Pesan berhasil dikirim!*\n\n📤 Target : \`${targetJid}\`\n📝 Pesan  : ${pesanTeks.length > 80 ? pesanTeks.slice(0, 80) + '...' : pesanTeks}`, m)
    } catch (e) {
        console.error('[PESANOTOMATIS] Send error:', e)
        throw `❌ Gagal mengirim pesan!\nError: ${e.message}\n\nPastikan JID benar dan bot tidak diblokir.`
    }
}

handler.help = ['pesanotomatis <jid> <pesan>', 'kirimke <jid> <pesan>']
handler.tags = ['owner']
handler.command = /^(pesanotomatis|kirimke|ps|kiri)$/i
handler.rowner = true

module.exports = handler
