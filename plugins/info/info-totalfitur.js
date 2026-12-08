// [Stage 12 Batch D 2026-11-29] totalfitur — RTXZY plugins/info-totalfitur.js; verbatim (global.plugins + conn.reply ada di target).
let handler = async (m, { conn, args, command }) => {
let totalf = Object.values(global.plugins).filter(
    (v) => v.help && v.tags
  ).length;
conn.reply(m.chat, `Total Fitur saat ini: ${totalf}`,m)
}

handler.help = ['totalfitur']
handler.tags = ['info']
handler.command = ['totalfitur', 'ttlf']
module.exports = handler
