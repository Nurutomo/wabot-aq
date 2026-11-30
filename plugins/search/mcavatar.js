// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/stalker/mcavatar.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.prefix, sock, m.react, args
//   dari context) -> kontrak target wabot-aq: (m, { conn, text, args,
//   usedPrefix, command }), m.reply; react via raw socket (conn.sock),
//   pola Stage 4. `require('../../config')` sumber yang tak terpakai dibuang.
// - Logika lookup + render dipertahankan: Java pakai UUID -> crafatar /
//   mc-heads / vzge; Bedrock pakai skinUrl MCCompanion -> vzge (base64 skin).
// - Tanpa API key. Endpoint: https://api.mccompanion.net/api/lookup/bedrock-java/<nama>
//   (live, 2026-11-29: lookup "Notch" HTTP 200, java uuid 069a79f4-...)
//   + render crafatar.com / mc-heads.net / vzge.me (root live).
const axios = require('axios')

const AXIOS_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
}

const VALID_STYLES = ['face', 'bust', 'body', 'head']

function toUrlSafeBase64 (buffer) {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_')
}

function getJavaRenderSources (uuid, style) {
  switch (style) {
    case 'face':
      return [
        `https://crafatar.com/avatars/${uuid}?size=512&overlay`,
        `https://mc-heads.net/avatar/${uuid}/512`,
        `https://vzge.me/face/512/${uuid}`
      ]
    case 'bust':
      return [
        `https://vzge.me/bust/512/${uuid}`,
        `https://crafatar.com/renders/head/${uuid}?overlay&scale=8`
      ]
    case 'head':
      return [
        `https://mc-heads.net/head/${uuid}/300`,
        `https://crafatar.com/renders/head/${uuid}?overlay&scale=8`
      ]
    case 'body':
    default:
      return [
        `https://crafatar.com/renders/body/${uuid}?overlay&scale=8`,
        `https://vzge.me/full/512/${uuid}`,
        `https://mc-heads.net/body/${uuid}/128`
      ]
  }
}

function getSkinBasedRenderUrl (skinBase64, style) {
  const map = { face: 'face/512', bust: 'bust/512', head: 'head/512', body: 'full/512' }
  const path = map[style] || map.body
  return `https://vzge.me/${path}/${skinBase64}`
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const rawArgs = Array.isArray(args) ? args : String(text || '').trim().split(/\s+/).filter(Boolean)
  const query = rawArgs[0]
  let style = (rawArgs[1] || 'body').toLowerCase()

  if (!query) {
    return m.reply(
      `📦 *MCAVATAR*\n\n` +
      `> Masukin username/gamertag-nya dong~ ✨\n\n` +
      `> ${prefix}mcavatar <username/gamertag> [style]\n\n` +
      `*STYLE:* face, bust, body (default), head\n\n` +
      `*CONTOH:*\n` +
      `> ${prefix}mcavatar Notch\n` +
      `> ${prefix}mcavatar Notch face`
    )
  }

  if (!VALID_STYLES.includes(style)) style = 'body'

  await react('🕕')
  try {
    const { data } = await axios.get(
      `https://api.mccompanion.net/api/lookup/bedrock-java/${encodeURIComponent(query)}`,
      { timeout: 10000, headers: AXIOS_HEADERS, validateStatus: () => true }
    )

    const profile = data?.java || data?.bedrock
    if (!profile) throw new Error('PLAYER_NOT_FOUND')

    const isJava = profile.platform === 'java'
    const name = profile.username || profile.gamertag

    // ===== Java: pakai UUID langsung, banyak renderer publik support =====
    if (isJava) {
      const uuid = profile.uuid
      const caption =
        `🖼️ *AVATAR GENERATED~* ✨\n\n` +
        `*Username:* ${name}\n` +
        `*Edition :* Java\n` +
        `*Style   :* ${style}\n\n` +
        `_by mcavatar_`

      const sources = getJavaRenderSources(uuid, style)
      for (const url of sources) {
        try {
          const { data: imgBuffer } = await axios.get(url, {
            responseType: 'arraybuffer', timeout: 10000, headers: AXIOS_HEADERS
          })
          await react('✅')
          return conn.sendMessage(m.chat, {
            image: Buffer.from(imgBuffer),
            caption
          }, { quoted: m })
        } catch (renderErr) {
          console.error(`[mcavatar] Render gagal dari ${url}:`, renderErr.message)
        }
      }

      // Fallback terakhir: pakai skinUrl langsung dari MCCompanion via VZGE base64
      try {
        const { data: skinBuffer } = await axios.get(profile.skinUrl, {
          responseType: 'arraybuffer', timeout: 10000, headers: AXIOS_HEADERS
        })
        const skinBase64 = toUrlSafeBase64(Buffer.from(skinBuffer))
        const renderUrl = getSkinBasedRenderUrl(skinBase64, style)
        const { data: renderBuffer } = await axios.get(renderUrl, {
          responseType: 'arraybuffer', timeout: 12000, headers: AXIOS_HEADERS
        })
        await react('✅')
        return conn.sendMessage(m.chat, {
          image: Buffer.from(renderBuffer),
          caption
        }, { quoted: m })
      } catch (fallbackErr) {
        console.error('[mcavatar] Fallback skin render gagal:', fallbackErr.message)
        await react('✅')
        return m.reply(caption + `\n\n⚠️ Semua render service lagi down, coba lagi nanti ya~`)
      }
    }

    // ===== Bedrock: pakai skinUrl dari MCCompanion =====
    const caption =
      `🖼️ *AVATAR GENERATED~* ✨\n\n` +
      `*Gamertag  :* ${name}\n` +
      `*Edition   :* Bedrock\n` +
      (profile.gamerscore != null ? `*Gamerscore:* ${profile.gamerscore}\n` : '') +
      (profile.tier ? `*Tier      :* ${profile.tier}\n` : '') +
      `*Style     :* ${style}\n\n` +
      `_by mcavatar (via MCCompanion + VZGE)_`

    try {
      const { data: skinBuffer } = await axios.get(profile.skinUrl, {
        responseType: 'arraybuffer', timeout: 10000, headers: AXIOS_HEADERS
      })
      const skinBase64 = toUrlSafeBase64(Buffer.from(skinBuffer))
      const renderUrl = getSkinBasedRenderUrl(skinBase64, style)
      try {
        const { data: renderBuffer } = await axios.get(renderUrl, {
          responseType: 'arraybuffer', timeout: 12000, headers: AXIOS_HEADERS
        })
        await react('✅')
        return conn.sendMessage(m.chat, {
          image: Buffer.from(renderBuffer),
          caption
        }, { quoted: m })
      } catch (renderErr) {
        console.error('[mcavatar] VZGE render gagal (kemungkinan URL terlalu panjang):', renderErr.message)
        await react('✅')
        return conn.sendMessage(m.chat, {
          image: Buffer.from(skinBuffer),
          caption: caption + `\n\n⚠️ Render 3D gagal, ini raw skin texture-nya aja.`
        }, { quoted: m })
      }
    } catch (skinErr) {
      console.error('[mcavatar] Gagal ambil skin PNG:', skinErr.message)
      await react('✅')
      return m.reply(caption + `\n\n⚠️ Gagal ambil gambar skin-nya, coba lagi nanti ya~`)
    }
  } catch (error) {
    console.error('[mcavatar] Error:', error.message)
    await react('❌')
    if (error.message === 'PLAYER_NOT_FOUND') {
      return m.reply(
        `❌ *PLAYER TIDAK DITEMUKAN*\n\n` +
        `> Username/gamertag *${query}* gak ketemu di Java maupun Bedrock.\n` +
        `> Coba cek lagi ejaannya ya~`
      )
    }
    return m.reply(
      `❌ *ADUH, GAGAL*\n\n` +
      `> Ada gangguan pas ambil data player *${query}*.\n\n` +
      `> Coba lagi beberapa saat ya~`
    )
  }
}

handler.help = ['mcavatar <username> [style]', 'avatarmc <username> [style]']
handler.tags = ['search']
handler.command = /^(mcavatar|avatarmc|mcpfp|mc|av)$/i
handler.limit = true
handler.cooldown = 5000

module.exports = handler
