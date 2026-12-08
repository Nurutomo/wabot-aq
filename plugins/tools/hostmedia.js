// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/hostmedia.js -> plugins/tools/hostmedia.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch B 2026-11-29] hostmedia — xorizn-bot zenith hostmedia.js; verbatim (teks statis daftar host media).
const pluginConfig = {
    name: 'hostmedia',
    alias: ['serverhostmedia', 'hostmedia', 'hostmed', 'host', 'srv', 'hs'],
    category: 'tools',
    description: 'Nampilin daftar server host media beserta batas maksimalnya',
    usage: 'hostmedia',
    example: 'hostmedia',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
    const text = `Server host media

- uguu.se [max 128mb]
- unggah.web.id/ [max 350mb]
- cdn.nekohime.site
- qu.ax [max 256mb]
- leopard.hosting.pecon.us [max 100mb]
- e.top4top.io
- www.upload.ee [max 100mb]
- tmpfiles.org [max 100mb]
- kappa.lol [max 100mb]
- pone.rs [max 1GB]`

    return m.reply(text)
}

module.exports = wrapRichbot(pluginConfig, handler);
