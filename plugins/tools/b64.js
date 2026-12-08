// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/base64.js
// Perubahan: HANYA alias bebas yang dipasang — command 'base64' SUDAH dipakai target
// (plugins/tools/base64.js, /^base64$/i, encode saja) sehingga dibuang; file ini memakai
// nama b64.js dengan command b64 (enc/dec). Kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { args, usedPrefix }) => {
  const mode = (((args || [])[0] || '')).toLowerCase()
  const text = (args || []).slice(1).join(' ')
  if (!['enc', 'dec'].includes(mode) || !text) {
    return m.reply(`Contoh:\n${usedPrefix}b64 enc halo dunia\n${usedPrefix}b64 dec aGFsbyBkdW5pYQ==`)
  }
  if (mode === 'enc') return m.reply(Buffer.from(text, 'utf8').toString('base64'))

  if (!/^[A-Za-z0-9+/=_-]+$/.test(text)) return m.reply('Teks bukan Base64 yang valid.')
  m.reply(Buffer.from(text, 'base64').toString('utf8'))
}
handler.help = ['b64 enc|dec <teks>']
handler.tags = ['tools']
handler.command = /^b64$/i

module.exports = handler
