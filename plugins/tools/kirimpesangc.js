// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/kirimpesangc.js -> plugins/tools/kirimpesangc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch C 2026-11-29] Hapus import config.js (tidak dipakai) + FEATURE_CREDIT; groupFetchAllParticipating/sendMessage via sock.sock || sock; picker interactiveButtons (tidak didukung Baileys 7 target) -> daftar teks bernomor + perintah --send <id> (tanpa hook).
const pluginConfig = {
name: "kirimpesangc",
alias: ["sendgc","pesangc", "krm", "pec"],
category: "tools",
description: "Kirim pesan ke group tertentu",
usage: ".kirimpesangc pesan",
example: ".kirimpesangc ingat masa sewa kalian tinggal dikit",
isOwner: true,
cooldown: 5,
energi: 0,
isEnabled: true
}

const pendingMessage = new Map()

async function handler(m,{ sock }){

const args = m.args || []
const text = args.join(" ")

if (args[0] === "--send" && args[1]) {

const groupId = args[1]
const message = pendingMessage.get(m.sender)

if (!message) {
return m.reply("⚠️ Tidak ada pesan pending.")
}

try{

let meta = await (sock.groupMetadata ? sock.groupMetadata(groupId) : (sock.sock || sock).groupMetadata(groupId))
let groupName = meta.subject

const sendText = `
${message}

> Pesan dari : Owner bot
`

await (sock.sock || sock).sendMessage(groupId, { text: sendText })

await m.reply(`
╭━━━〔 💗 *PESAN TERKIRIM* 💗 〕━━━⬣
┃
┃ 🏠 Group :
┃ *${groupName}*
┃
┃ 📡 Status :
┃ *Berhasil terkirim*
┃
╰━━━━━━━━━━━━━━━━━━⬣
`)

pendingMessage.delete(m.sender)

}catch(e){

await m.reply(`
╭━━━〔 ⚠️ *GAGAL MENGIRIM* ⚠️ 〕━━━⬣
┃
┃ Alasan :
┃ ${e.message}
┃
╰━━━━━━━━━━━━━━━━━━⬣
`)

}

return
}

if (!text) {
return m.reply(`
╭━━━〔 💗 *XORIZN-BOT SEND GC* 💗 〕━━━⬣
┃
┃ Hai Owner 😋
┃
┃ Masukkan pesan yang
┃ ingin dikirim ke group
┃
┃ Contoh:
┃
┃ .kirimpesangc
┃ ingat masa sewa kalian tinggal dikit
┃
╰━━━━━━━━━━━━━━━━━━⬣
`)
}

pendingMessage.set(m.sender,text)

try{

const groups = await (sock.sock || sock).groupFetchAllParticipating()
const groupList = Object.entries(groups)

if (groupList.length === 0){
return m.reply("⚠️ Bot tidak berada di group manapun.")
}

const lines = groupList.map(([id, meta], i) => `${i + 1}. ${meta.subject || 'Unknown Group'}\n   ${id}`).join('\n')

await (sock.sock || sock).sendMessage(m.chat, {
text: `
╭━━━〔 💗 *PILIH GROUP TUJUAN* 💗 〕━━━⬣
┃
┃ Pilih group yang ingin
┃ dikirim pesan oleh bot
┃
┃ 📊 Total group :
┃ *${groupList.length}*
┃
${lines}
┃
┃ Balas dengan:
┃ *.kirimpesangc --send <id grup>*
┃
╰━━━━━━━━━━━━━━━━━━⬣
`
}, { quoted: m })

}catch(e){

m.reply(`
❌ Error mengambil group

${e.message}
`)

}

}

module.exports = wrapRichbot(pluginConfig, handler);
