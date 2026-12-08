// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/owner/ambilfile.js -> plugins/owner/ambilfile.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
const fs = require('fs');
const path = require('path');
const pluginConfig = {
    name: "ambilfile",
    alias: ["getfile","downloadfile", "ambi", "getf", "dw"],
    category: "owner",
    description: "Ambil file dari project bot tanpa perlu .js",
    usage: ".ambilfile <nama file>",
    example: ".ambilfile config",
    isOwner: true,
    cooldown: 5,
    isEnabled: true
}

// [Stage 11 Batch E] DIKERASKAN vs sumber: sumber memindai SELURUH process.cwd()
// dan mengirim file apa pun (config.js, database.json, kredensial wa-auth/)
// sebagai dokumen. Versi ini hanya mencari file *.js di dalam plugins/,
// lib/, plugins-foreign/ (direktori kode), dengan nama basename tanpa
// karakter path — config.js/database.json/.env/wa-auth/ tidak terjangkau.
const ALLOWED_ROOTS = ['plugins', 'lib', 'plugins-foreign']
function findFile(root, name) {
    const base = name.replace(/\.js$/i, '').toLowerCase()
    if (!/^[a-z0-9_][a-z0-9_.-]*$/.test(base)) return null
    if (['config', 'database'].includes(base)) return null // [Stage 11 Batch E] denylist: nama sensitif, di mana pun letaknya
    const stack = [root]
    while (stack.length) {
        const dir = stack.pop()
        let files
        try { files = fs.readdirSync(dir, { withFileTypes: true }) } catch { continue }
        for (const entry of files) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) { stack.push(full); continue }
            if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.js')) continue
            if (entry.name.replace(/\.js$/i, '').toLowerCase() === base) return full
        }
    }
    return null
}

async function handler(m,{ sock }){

    let input = m.text?.trim()

    if(!input){
        return m.reply(
`╭━━〔 📄 AMBIL FILE 〕━━⬣
┃ Darling masukkan nama file~
┃
┃ Contoh:
┃ .ambilfile config
┃ .ambilfile handler
┃ .ambilfile gpt
╰━━━━━━━━━━━━━━━━⬣`
        )
    }


    try{

    let found = null
    for (const sub of ALLOWED_ROOTS) {
        found = findFile(path.join(process.cwd(), sub), input)
        if (found) break
    }

        if(!found){
            return m.reply(`❌ File *${input}* tidak ditemukan 🗿`)
        }

        const fileName = path.basename(found)
        const time = new Date().toLocaleTimeString()

        const ui =
`╭━━〔 📄 DOWNLOAD FILE 〕━━⬣
┃ Darling aku temukan filenya~
┃
┃ 📦 Nama : ${fileName}
┃ 📂 Path : ${found.replace(process.cwd(),"")}
┃ ⏰ Waktu : ${time}
╰━━━━━━━━━━━━━━━━⬣`

        await m.reply(ui)

        // sendFile LegacyClient (bentuk 2-arg sendMessage akan jadi teks kosong)
        await sock.sendFile(m.chat, found, fileName, ui, m)


    }catch(e){

        console.log(e)


        return m.reply(
`╭━━〔 ❌ SYSTEM ❌ 〕━━⬣
┃
┃ ${e.message}
╰━━━━━━━━━━━━━━━━⬣`
        )
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
