// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/fun/sound-sad.js -> plugins/sound/sound-sad.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.

let handler = async (m, { conn, args }) => {
  const sadNumber = parseInt(args[0] || '', 10)

  if (isNaN(sadNumber) || sadNumber < 1 || sadNumber > 34) {
    throw 'Masukkan nomor antara 1 dan 34\nContoh: .sad 2'
  }

  const sadQuotes = [
    '🥀 Kadang yang paling menyakitkan adalah berpura-pura baik-baik saja.',
    '🌧️ Tidak semua luka terlihat, tidak semua tangis terdengar.',
    '💔 Beberapa orang hadir hanya untuk menjadi kenangan.',
    '🕊️ Aku belajar melepaskan meski hati belum siap.',
    '🌙 Malam selalu tahu apa yang gagal disembunyikan senyum.',
    '🍂 Yang pergi belum tentu salah, yang bertahan belum tentu bahagia.',
    '🎭 Tersenyum bukan berarti tidak terluka.',
    '☔ Hujan mengajarkan bahwa tidak semua yang jatuh akan kembali.',
    '🫀 Ada rindu yang memilih diam daripada mengganggu.',
    '🌑 Kadang menghilang lebih mudah daripada menjelaskan perasaan.',
    '🍃 Kenangan tidak pernah benar-benar pergi.',
    '🌊 Yang tenggelam bukan tubuhku, melainkan harapanku.',
    '🖤 Beberapa luka hanya bisa disimpan, bukan diceritakan.',
    '✨ Aku baik-baik saja, kata kebohongan yang paling sering diucapkan.',
    '🌹 Cinta yang tulus kadang berakhir dengan perpisahan.'
  ]

  const randomQuote =
    sadQuotes[Math.floor(Math.random() * sadQuotes.length)]

  const audioUrl = `https://github.com/Rangelofficial/Sad-Music/raw/main/audio-sad/sad${sadNumber}.mp3`

  const res = await fetch(audioUrl)
  if (!res.ok) throw 'Gagal mengunduh audio.'

  const audioBuffer = Buffer.from(await res.arrayBuffer())

  await conn.sendMessage(
    m.chat,
    {
      text: `🎧 *Sad Music #${sadNumber}*\n\n${randomQuote}`
    },
    { quoted: m }
  )

  await conn.sendMessage(
    m.chat,
    {
      audio: audioBuffer,
      mimetype: 'audio/mpeg',
      ptt: false
    },
    { quoted: m }
  )
}

handler.help = ['sad <nomor>']
handler.tags = ['sound']
handler.command = /^sad$/i
handler.limit = true

handler.register = true

module.exports = handler;
