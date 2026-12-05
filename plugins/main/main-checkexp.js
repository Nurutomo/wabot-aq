// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
const fetch = require('node-fetch')
let handler = async (m, { text }) => {
if (!text) throw `Masukan Username Di Website`
  try {
    let api = await fetch(`https://api.botcahx.eu.org/api/checkexp?username=${text}`)
    let body = await api.text()
    m.reply(body)  
  } catch (e) {
    console.log(e) 
    m.reply('Username tidak terdaftar!')
  }
}          
handler.help = ['checkexp'];
handler.command = ['checkexp', 'cxp']; // [Fase 6 OTHERS+RTXZY 2026-11-29] cekexp di-trim: sudah dipakai plugins/xp/cekexp.js (/^(cekexp|myexp)$/i)
handler.tags = ['main'];
handler.private = true;
handler.owner = true;
handler.rowner = true;
module.exports = handler;
