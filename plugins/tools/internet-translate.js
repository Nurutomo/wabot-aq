// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// Adapter ESM RTXZY-MD plugins/internet-translate.js (MIT).
// Perintah: trid. Terjemahan via Google Translate (ke Indonesia bila
// tidak disebut bahasa).
// Adaptasi: lib vitalets tidak terpasang -> endpoint gtx gratis;
// KONFLIK DIPANGKAS: `tl` sudah dipakai game/guesssong.js, dan `translate`
// + `tr` sudah dipakai plugins/tools/translate.js (/^(tr(anslate)?)$/i,
// plugin lokal yang dimuat lebih dulu) — ketiganya dihapus, hanya `trid` hidup.
// @vitalets/google-translate-api TIDAK terpasang -> terjemahan memakai
// endpoint gratis translate.googleapis.com (sama seperti plugins/tools/indo.js).
async function translate(text, opts = {}) {
    const to = opts.to || 'id'
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    const out = (data?.[0] || []).map(p => p?.[0] || '').join('').trim()
    if (!out) throw new Error('Hasil terjemahan kosong')
    return { text: out }
}
const defaultLang = 'id'
let handler = async (m, { args, usedPrefix, command }) => {
    if (!args[0] && !m.quoted) {
        throw `*• Example* :  ${usedPrefix}${command} id how are you`
    }
    let lang = args[0]
    let text = args.slice(1).join(' ')
    if ((args[0] || '').length !== 2) {
        lang = defaultLang
        text = args.join(' ')
    }
    if (!text && m.quoted && m.quoted.text) text = m.quoted.text
    let result = await translate(text, { to: lang, autoCorrect: true }).catch(_ => null)     
    if (!result) throw 'Terjemahan gagal.'
    m.reply(result.text.toString())
}
handler.help = ['tr <leng> <text>']
handler.tags = ['tools']
handler.command = ['trid']
module.exports = handler
