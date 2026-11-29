// [Stage 13 Batch B 2026-11-29] q — xorizn-bot nimbus owner/q.js; owner-only (config isOwner); output JSON dibatasi 4000 karakter; import te default cocok dengan shim target xorizn-error.js; command DIPANGKAS ke 'quoted' saja ('q' bentrok sendquote.js, 'inspect' bentrok inspectlink.js).
import util from 'util'
import te from '../../src/lib/xorizn-error.js'
const pluginConfig = {
    name: 'quoted',
    alias: [],
    category: 'tools',
    description: 'Ambil JSON message dari pesan yang direply',
    usage: '.quoted (reply pesan)',
    isOwner: true,
    cooldown: 3,
    isEnabled: true
}

async function handler(m) {
    if (!m.quoted) {
        return m.reply('❌ *Reply pesan yang ingin di-inspect*')
    }

    try {
        const quoted = m.quoted || {}

        const dump = JSON.stringify(quoted, null, 2)
        await m.reply(dump.length > 4000 ? dump.slice(0, 4000) + '\n... (dipotong)' : dump)
    } catch (err) {
        await m.reply(te(m.prefix, m.command, m.pushName))
    }
}

export { pluginConfig as config, handler }