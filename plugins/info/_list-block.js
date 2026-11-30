// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const fetch = require('node-fetch');
var handler = async (m, {
 conn 
 }) => {
var block = (await ((conn && conn.sock) || conn).fetchBlocklist().catch(() => [])) || []                    
conn.reply(m.chat, 'List Block:\n\n' + `Total: ${block == undefined ? '*0* Diblokir' : '*' + block.length + '* Diblokir'}\n` + block.map(v => '乂 @' + v.replace(/@.+/, '')).join`\n`, m, { mentions: block })
};
handler.help = ['blocklist'];
handler.tags = ['info'];
handler.command = /^blocks$/i
handler.owner = false;
module.exports = handler
