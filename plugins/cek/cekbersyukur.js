// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/cek/cekbersyukur.js -> plugins/cek/cekbersyukur.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { runCekAnimation } = require('../../lib/rich-cek-engine')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: 'cekbersyukur',
  alias: ["bersyukur", "bers"],
  category: 'cek',
  description: 'Cek tingkat kesyukuran (radar hiburan interaktif)',
  usage: '.cekbersyukur [@user / reply / nama]',
  example: '.cekbersyukur @user',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
    isRegistered: true,
  isAdmin: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
}

const EMOJI = '🤲'
const NOUN = 'kesyukuran'
const KIND = 'good'
const SYMPTOM = 'Dapet kuota gratis 100MB aja sujud syukur'
const TIP = 'Alhamdulillah, aura positifmu bikin adem satu grup'

function resolveTarget(m, text) {
  if (m.mentionedJid?.length) {
    const jid = m.mentionedJid[0]
    return { label: `@${jid.split('@')[0]}`, mentions: [jid] }
  }
  if (m.quoted?.sender) {
    const jid = m.quoted.sender
    return { label: `@${jid.split('@')[0]}`, mentions: [jid] }
  }
  const clean = String(text || '').trim()
  if (clean) return { label: clean, mentions: [] }
  return { label: `@${m.sender.split('@')[0]}`, mentions: [m.sender] }
}

async function handler(m, { sock, text }) {
  const { label, mentions } = resolveTarget(m, text)
  const percent = Math.floor(Math.random() * 101)
  const title = pluginConfig.name.replace(/^cek/i, 'CEK ').trim()

  await runCekAnimation(m, sock, {
    title,
    emoji: EMOJI,
    noun: NOUN,
    kind: KIND,
    symptom: SYMPTOM,
    tip: TIP,
    targetLabel: label,
    mentions,
    percent,
  })
}
module.exports = wrapRichbot(pluginConfig, handler)