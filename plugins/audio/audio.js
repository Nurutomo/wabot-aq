// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/core/audio/audio.js -> plugins/audio/audio.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch G 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage16-batchG.md).
// - Sumber mengekspor ARRAY {command, run} (bukan handler) -> file ini ditulis
//   ulang sebagai SATU plugin dispatcher {config, handler} yang merutekan
//   perintah ke entri yang sama. Helper media diadaptasi di
//   src/features/media.js (ffmpeg-static, m target).
// - DIPANGKAS ke perintah batch ini saja (8): mp3, areverse, karaoke, novocal,
//   potongaudio, trimaudio, audioinfo, infoaudio.
//   * vn DIPANGKAS: sudah dipakai xorizn lumen plugins/tools/voice.js
//     (voice/vn/ptt); tovn/toptt bentrok plugins/tools/toptt.js lokal.
//   * cutaudio DIPANGKAS: sudah dipakai xorizn extra/audio/cut.js.
//   * tomp3/toaudio DIPANGKAS: bentrok plugins/tools/tomp3.js lokal.
//   * reverse DIPANGKAS: bentrok plugins/tools/voicechanger.js lokal.
//   * Efek lain (bass/nightcore/slow/reverb/echo/8d/robot/tupai/deep/fast/
//     vibrato/tremolo/telepon/bawahair/earrape/normalize/pitch/tempo/volume)
//     TIDAK masuk scope batch ini -> tidak dipasang.
// - m.react tidak ada di target -> m.react?.(...); kirim via socket mentah;
//   m.raw tidak ada di m target -> quoted: m.
const { mediaFrom, toMp3, audioFilter, probe, fmtTime, fmtSize, parseTime } = require('../../lib/xorizn/media.js');

const pluginConfig = {
    name: 'mp3',
    alias: ['areverse', 'audioinfo', 'infoaudio', 'karaoke', 'novocal', 'potongaudio', 'trimaudio', 'arev', 'dnf', 'nfd', 'kara', 'novo', 'ptn', 'trmd'],
    category: 'audio',
    description: 'Konversi audio (video/VN jadi MP3), efek reverse/karaoke, potong & info audio',
    usage: '.mp3 (reply audio/video)',
    example: '.mp3',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

const MAX_SEC = 600
const LIM = 'alimiter=limit=0.95'

/** Ambil audio dari pesan / reply (VN, lagu, video, atau dokumen audio/video). */
async function source(m, p, cmd) {
  const media = mediaFrom(m, ['audio', 'video'])
  if (!media) {
    await m.reply(`Reply voice note, lagu, atau video dengan *${p}${cmd}*`)
    return null
  }
  if (media.seconds > MAX_SEC) {
    await m.reply(`Durasi maksimal ${MAX_SEC / 60} menit.`)
    return null
  }
  await m.react?.('⏳')
  return { ...media, buffer: await media.src.download() }
}

async function send(m, sock, audio, ptt) {
  const raw = sock.sock || sock
  await raw.sendMessage(m.chat, { audio, mimetype: ptt ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ptt }, { quoted: m })
  await m.react?.('✅')
}

const ENTRIES = [
  {
    command: ['mp3'],
    description: 'Ubah video / voice note jadi audio MP3',
    async run(m, { sock, prefix, command }) {
      const s = await source(m, prefix, command)
      if (!s) return
      const audio = await toMp3(s.buffer, s.mimetype, MAX_SEC)
      return send(m, sock, audio, false)
    }
  },
  {
    command: ['areverse'],
    description: 'Putar balik audio (maks 60 detik)',
    async run(m, { sock, prefix, command }) {
      const s = await source(m, prefix, command)
      if (!s) return
      const out = await audioFilter(s.buffer, s.mimetype, 'areverse', { ptt: s.ptt, maxSec: 60 })
      return send(m, sock, out, s.ptt)
    }
  },
  {
    command: ['karaoke', 'novocal'],
    description: 'Hapus vokal (butuh audio stereo)',
    async run(m, { sock, prefix, command }) {
      const s = await source(m, prefix, command)
      if (!s) return
      const info = await probe(s.buffer, s.mimetype)
      if (info.audio && info.audio.channels < 2) return m.reply('Audio ini mono, vokal tidak bisa dipisahkan. Coba lagu stereo.')
      const out = await audioFilter(s.buffer, s.mimetype, `aformat=channel_layouts=stereo,pan=stereo|c0=c0-c1|c1=c1-c0,volume=1.6,${LIM}`, { ptt: s.ptt })
      return send(m, sock, out, s.ptt)
    }
  },
  {
    command: ['potongaudio', 'trimaudio'],
    description: 'Potong audio dari waktu mulai sampai selesai',
    usage: '<mulai> [selesai]',
    async run(m, { sock, prefix, command, args }) {
      const a = parseTime(args[0])
      const b = args[1] ? parseTime(args[1]) : null
      if (a === null || (args[1] && b === null) || (b !== null && b <= a)) return m.reply(`Format: *${prefix}${command} 0:30 1:15* (waktu selesai opsional)`)
      const s = await source(m, prefix, command)
      if (!s) return
      const out = await audioFilter(s.buffer, s.mimetype, null, { ptt: s.ptt, pre: ['-ss', String(a), ...(b !== null ? ['-to', String(b)] : [])] })
      return send(m, sock, out, s.ptt)
    }
  },
  {
    command: ['audioinfo', 'infoaudio'],
    description: 'Info audio: durasi, codec, kanal, ukuran',
    async run(m, { prefix, command }) {
      const media = mediaFrom(m, ['audio', 'video'])
      if (!media) return m.reply(`Reply audio atau video dengan *${prefix}${command}*`)
      const buf = await media.src.download()
      const info = await probe(buf, media.mimetype)
      if (!info.audio) return m.reply('Tidak ada trek audio pada file ini.')
      return m.reply(
        [
          '╭─❖ 🎧 *INFO AUDIO*',
          `│ Durasi : ${fmtTime(info.duration)}`,
          `│ Ukuran : ${fmtSize(info.size)}`,
          `│ Codec : ${info.audio.codec}`,
          `│ Sample rate : ${info.audio.rate} Hz`,
          `│ Kanal : ${info.audio.channels === 1 ? 'mono' : info.audio.channels === 2 ? 'stereo' : info.audio.channels}`,
          `│ Video : ${info.hasVideo ? 'ada' : 'tidak'}`,
          '╰──────────────'
        ].join('\n')
      )
    }
  }
]

async function handler(m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'arev': 'areverse', 'dnf': 'audioinfo', 'kara': 'karaoke', 'nfd': 'infoaudio', 'novo': 'novocal', 'ptn': 'potongaudio', 'trmd': 'trimaudio' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const cmd = (ctx.command || '').toLowerCase()
  const entry = ENTRIES.find(e => e.command.includes(cmd))
  if (!entry) return m.reply(`Perintah audio tidak dikenal: ${cmd}`)
  return entry.run(m, ctx)
}

module.exports = wrapRichbot(pluginConfig, handler);
