// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).

let handler = async (m, { text, usedPrefix, command }) => {
  if (!text) throw `${usedPrefix}${command} username`

  try {
    let res = await fetch(`https://api.github.com/users/${encodeURIComponent(text)}`, { headers: { 'User-Agent': 'wabot-aq', Accept: 'application/vnd.github+json' } })
    let json = await res.json()

    m.reply(`👤 ${json.login}
📦 Repo: ${json.public_repos}
👥 Followers: ${json.followers}
🔗 ${json.html_url}`)
  } catch {
    throw 'Error'
  }
}

handler.help = ['ghstalk']
handler.tags = ['tools']
handler.command = /^ghstalk$|^ghs$/i
handler.limit = true

module.exports = handler