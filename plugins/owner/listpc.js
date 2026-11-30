// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).

let handler = async (m, {
    conn,
    usedPrefix,
    text,
    command,
    args
}) => {
    // [Stage 11 Batch E] conn.chats adalah ChatStore (Map) target: pakai .all();
    // entri hanya punya jid/metadata/presences — nama diambil lewat getName.
    // getProfilePicture (bukan profilePictureUrl) adalah API LegacyClient.
    let all = []
    try { all = (conn.chats && typeof conn.chats.all === 'function') ? conn.chats.all() : [] } catch {}
    let pc = all.filter(v => v && v.jid && !String(v.jid).endsWith('g.us'))
    let list = pc.map((chat, index) => `*${index + 1}.* Name: ${conn.getName(chat.jid)}\nwa.me/${chat.jid.split('@')[0]}\n`).join('\n')

    if (!args[0]) {
        m.reply(`📡 Private Chats List:\n\n${list}`)
        return
    }

    let i = parseInt(args[0]) - 1
    if (!pc[i]) {
        return m.reply('Invalid index!')
    }

    let pp = null
    try { pp = await conn.getProfilePicture(pc[i].jid) } catch {}
    let str = `*Information about ${conn.getName(pc[i].jid)}*\n\n`
    str += `*Name:* ${conn.getName(pc[i].jid) || 'Tidak diketahui'}\n`
    str += `*ID:* @${pc[i].jid.replace('@s.whatsapp.net', '')}\n`
    str += `*Presences:* ${pc[i].presences ? 'aktif' : 'Tidak diketahui'}\n`

    if (pp) {
        await conn.sendFile(m.chat, pp, 'profile.jpg', str, m, { mentions: [pc[i].jid] })
    } else {
        m.reply(str + '\n(Foto profil tidak tersedia)')
    }
}

handler.help = ['listpc']
handler.tags = ['owner']
handler.command = ['listpc']
handler.rowner = true // [Stage 11 Batch E] sumber tanpa gate; daftar chat pribadi hanya untuk owner

module.exports = handler