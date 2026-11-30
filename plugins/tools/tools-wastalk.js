// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// Adapter ESM RTXZY-MD plugins/tools-wastalk.js (MIT).
// Perintah: wastalk, whatsappstalk. Info akun WA dari nomor/tag/reply.
// Adaptasi: getJidAsync (tidak ada di Baileys 7) dihapus — normalisasi
// JID lokal; onWhatsApp/fetchStatus/getBusinessProfile/profilePicture
// + kirim gambar via raw sock; moment-timezone + awesome-phonenumber
// terpasang (default import ESM terverifikasi di VPS).
const moment = require('moment-timezone')
const PhoneNum = require('awesome-phonenumber')

let regionNames = new Intl.DisplayNames(['en'], {
    type: 'region'
})

let handler = async (m, {
    conn,
    text,
    usedPrefix,
    command: cmd
}) => {
    const raw = (conn && conn.sock) || conn
    let num = m.quoted?.sender || m.mentionedJid?.[0] || text
    if (!num) throw `Ex: ${usedPrefix + cmd} @tag / 628xxx`
    num = String(num).replace(/\D/g, '') + '@s.whatsapp.net'
    if (!(await raw.onWhatsApp(num))[0]?.exists) throw 'User not exists'
    let img = await raw.profilePictureUrl(num, 'image').catch(_ => 'https://telegra.ph/file/70e8de9b1879568954f09.jpg')
    let bio = await raw.fetchStatus(num).catch(_ => {})
    let name = await conn.getName(num)
    let business = await raw.getBusinessProfile(num)
    let format = PhoneNum(`+${num.split('@')[0]}`)
    let country = regionNames.of(format.getRegionCode('international'))
    let res = `\t\t\t\t*▾ WHATSAPP ▾*\n\n*° Country :* ${country.toUpperCase()}\n*° Name :* ${name ? name : '-'}\n*° Format Number :* ${format.getNumber('international')}\n*° Url Api :* wa.me/${num.split('@')[0]}\n*° Mentions :* @${num.split('@')[0]}\n*° Status :* ${bio?.status || '-'}\n*° Date Status :* ${bio?.setAt ? moment(bio.setAt.toDateString()).locale('id').format('LL') : '-'}\n\n${business ? `\t\t\t\t*▾ INFO BUSINESS ▾*\n\n*° BusinessId :* ${business.wid}\n*° Website :* ${business.website ? business.website : '-'}\n*° Email :* ${business.email ? business.email : '-'}\n*° Category :* ${business.category}\n*° Address :* ${business.address ? business.address : '-'}\n*° Timeone :* ${business.business_hours.timezone ? business.business_hours.timezone : '-'}\n*° Descripcion* : ${business.description ? business.description : '-'}` : '*Standard WhatsApp Account*'}`
    img ? await raw.sendMessage(m.chat, {
        image: {
            url: img
        },
        caption: res,
        mentions: [num]
    }, {
        quoted: m
    }) : m.reply(res)
}

handler.help = ['wastalk']
handler.tags = ['tools']
handler.command = /^(wa|whatsapp)stalk$|^was$|^what$/i
handler.limit = true

module.exports = handler
