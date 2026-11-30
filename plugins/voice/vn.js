// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
const util = require('util')
const path = require('path')

const araAudioURLs = [
  "https://bucin-livid.vercel.app/audio/ara2.mp3",
  "https://bucin-livid.vercel.app/audio/ara.mp3",
  "https://bucin-livid.vercel.app/audio/audio_ara-ara.mp3"
];

const loveyouAudioURLs = [
  "https://bucin-livid.vercel.app/audio/lopyou.mp3",
  "https://xnuvers007.github.io/mp3/loveyoubaby.mp3",
];

let handler = async (m, { conn }) => {
  const randomAraAudio = araAudioURLs[Math.floor(Math.random() * araAudioURLs.length)];

  const randomLoveyouAudio = loveyouAudioURLs[Math.floor(Math.random() * loveyouAudioURLs.length)];

  if (m.text.match(/(ara ara|ara)/i)) {
    conn.sendFile(m.chat, randomAraAudio, "ara.mp3", null, m, true, {
      ptt: true, // Batch E: type audioMessage merusak buildContent target
    });
  } else if (m.text.match(/(lopyou|lopyu|loveyou|love|lope|lupyu|iloveyou)/i)) {
    conn.sendFile(m.chat, randomLoveyouAudio, "lopyou.mp3", null, m, true, {
      ptt: true, // Batch E: type audioMessage merusak buildContent target
    });
  }
};

handler.tags = ['voice'];
handler.help = ['ara', 'lopyou'];
handler.command = /^(Ara ara|ara ara|Ara|ara|lopyou|lopyu|loveyou|love|lope|lupyu|iloveyou|lvy|il)$/i;

module.exports = handler