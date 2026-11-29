// Stage 5 Batch C #110 — debug LID (adaptasi ShiraoriBOT-V3 _lidDebug.js, MIT)
// Perubahan dari sumber: bentuk exports.before/exports.handler (bukan kontrak
// target) ditulis ulang ke kontrak plugin target (module.exports = handler
// + handler.command); gate rowner (sumber memakai exports.isOwner).
let handler = async (m, { conn, command }) => {
    const _ALIASMAP = { 'lid': 'lidebug', 'lidd': 'liddump', 'lidi': 'lidinfo' }; // Fase 3 FIX-L: alias pendek -> kata asli
    command = _ALIASMAP[String(command).toLowerCase()] || command;
    const cmd = String(command).toLowerCase()

    if (cmd === 'lidinfo') {
        const info = [
            `📌 *LID Info*`,
            ``,
            `sender: \`${m.sender}\``,
            `m.participant: \`${m.participant || '-'}\``,
            `m.key.participant: \`${(m.key && m.key.participant) || '-'}\``,
            `m.key.remoteJid: \`${(m.key && m.key.remoteJid) || '-'}\``,
            `m.key.fromMe: ${(m.key && m.key.fromMe)}`,
            `m.key.senderPn: \`${(m.key && m.key.senderPn) || '-'}\``,
            `m.key.remoteJidAlt: \`${(m.key && m.key.remoteJidAlt) || '-'}\``,
            `m.key.participantAlt: \`${(m.key && m.key.participantAlt) || '-'}\``,
            `m.isGroup: ${m.isGroup}`,
            `m.chat: \`${m.chat}\``,
        ].join('\n')
        return m.reply(info)
    }

    if (cmd === 'lidebug' || cmd === 'liddump') {
        if (!m.isGroup) return m.reply('⚠️ Harus dijalankan di dalam grup.')
        await m.reply('🔍 Fetching groupMetadata...')
        try {
            const meta = await conn.groupMetadata(m.chat)
            if (!meta || !meta.participants || !meta.participants.length) return m.reply('❌ Tidak ada participant.')
            const samples = meta.participants.slice(0, 3)
            let out = `📋 *groupMetadata Participants (${meta.participants.length} total)*\n\n`
            for (let i = 0; i < samples.length; i++) {
                const p = samples[i]
                out += `*[${i + 1}] Fields:* ${Object.keys(p).join(', ')}\n`
                out += `  id: \`${p.id}\`\n`
                out += `  lid: \`${p.lid}\`\n`
                out += `  senderPn: \`${p.senderPn || '-'}\`\n`
                out += `  phoneNumber: \`${p.phoneNumber || '-'}\`\n`
                out += `  pn: \`${p.pn || '-'}\`\n`
                out += `  admin: ${p.admin || 'null'}\n`
                for (const [k, v] of Object.entries(p)) {
                    if (!['id', 'lid', 'senderPn', 'phoneNumber', 'pn', 'admin'].includes(k)) {
                        out += `  ${k}: \`${typeof v === 'object' ? JSON.stringify(v) : v}\`\n`
                    }
                }
                out += '\n'
            }
            out += `*m.key fields:* ${Object.keys(m.key || {}).join(', ')}\n`
            out += `  senderPn: \`${(m.key && m.key.senderPn) || '-'}\`\n`
            await m.reply(out)
            console.log('[LID DEBUG DUMP]')
            console.log('m.key:', JSON.stringify(m.key, null, 2))
            console.log('participants[0]:', JSON.stringify(meta.participants[0], null, 2))
        } catch (e) {
            await m.reply(`❌ Error: ${e.message}`)
        }
    }
}

handler.help = ['lidebug', 'liddump', 'lidinfo']
handler.tags = ['owner']
handler.command = /^(lidebug|liddump|lidinfo|lid|lidd|lidi)$/i
handler.rowner = true

module.exports = handler
