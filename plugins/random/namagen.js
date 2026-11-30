// Diadaptasi dari xorizn-bot src/plugins/fun/namagen.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper pick/rand di-inline (lib/fx sumber);
// bank nama (A/B/F1/F2) dibawa verbatim. Tanpa API, tanpa dep baru.
// Command dipertahankan: namagen, nickgen, namaff, namafantasi.
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)] }
function rand(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a }
const A = ['Shadow', 'Neo', 'Blaze', 'Frost', 'Nova', 'Zero', 'Ghost', 'Astra', 'Pixel', 'Cyber', 'Luna', 'Storm', 'Echo', 'Viper', 'Orion', 'Kuro', 'Aether', 'Rogue']
const B = ['Wolf', 'Hunter', 'Knight', 'Dragon', 'Fox', 'Rider', 'Slayer', 'Phantom', 'Raven', 'Samurai', 'Wizard', 'Falcon', 'Tiger', 'Reaper', 'Mage', 'Ninja']
const F1 = ['Ar', 'El', 'Thal', 'Kael', 'Mor', 'Lyr', 'Zan', 'Eri', 'Dra', 'Vel'], F2 = ['andor', 'wyn', 'ithas', 'orin', 'ael', 'adis', 'oth', 'ielle', 'ion', 'ara']

let handler = async (m, { text }) => {
  const base = (text || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 12)
  const nicks = Array.from({ length: 6 }, () => base ? pickRandom([`${base}${pickRandom(B)}`, `${pickRandom(A)}${base}`, `${base}_${rand(10, 99)}`, `xX${base}Xx`, `${base}${pickRandom(A)}`]) : `${pickRandom(A)}${pickRandom(B)}${pickRandom(['', '_', 'x'])}${rand(1, 99)}`)
  const fant = Array.from({ length: 4 }, () => pickRandom(F1) + pickRandom(F2) + ' ' + pickRandom(F1) + pickRandom(F2))
  return m.reply(`🪪 *GENERATOR NAMA*\n\n*Nama game*\n${nicks.map((n) => `➥ ${n}`).join('\n')}\n\n*Nama fantasi*\n${fant.map((n) => `➥ ${n}`).join('\n')}`)
}
handler.help = ['namagen [kata dasar]', 'namaff', 'namafantasi']
handler.tags = ['fun']
handler.command = /^(namagen|nickgen|namaff|namafantasi|nm|ni|nmf)$/i

module.exports = handler
