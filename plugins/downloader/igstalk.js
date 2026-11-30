let fetch = require('node-fetch')
let handler = async (m, { conn, args }) => {
  const react = async (emoji) => {
    try {
      const sock = (conn && conn.sock) || conn
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  try {
    await react('⏳')
    if (!args[0]) throw 'Uhm...username nya mana?'
    let res = await fetch(global.API('xteam', '/dl/igstalk', {
      nama: args[0]
    }, 'APIKEY'))
    let json = await res.json()
    if (res.status != 200) throw json
    if (json.result.error) throw json.result.message
    let {
      full_name,
      username,
      is_verified,
      media_count,
      follower_count,
      following_count,
      biography,
      external_url,
      profile_pic_url,
      hd_profile_pic_url_info,
      is_private
    } = json.result.user
    let pp = hd_profile_pic_url_info.url || profile_pic_url
    let caption = `
${full_name} *(@${username})* ${is_verified ? '✓' : ''}
https://instagram.com/${username}
${is_private ? 'Post Hidden by User' : ('*' + media_count + '* Post(s)')}
Following *${following_count}* User(s)
*${follower_count}* Followers
*Bio:*
${biography}${external_url ? '\n*External URL:* ' + external_url : ''}
`.trim()
    if (pp) await conn.sendFile(m.chat, pp, 'ppig.jpg', caption, m)
    else m.reply(caption)
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}
handler.help = ['igstalk'].map(v => v + ' <username>')
handler.tags = ['downloader']
handler.limit = 2 // Jaky downloader tetap gratis, biaya limit 2 (keputusan 2026-11-30)

handler.command = /^(igstalk|igst)$/i

module.exports = handler
