// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/cek/ceknyebelin.js -> plugins/cek/ceknyebelin.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// Verbatim (cek-engine.js shim sudah ada); perbaikan m.reply(mentions) ada di shim, lihat log batch.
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
  name: 'ceknyebelin',
  alias: ["nyebelin", "ckny", "nye"],
  category: 'cek',
  description: 'Cek tingkat kenyebelan (radar hiburan interaktif)',
  usage: '.ceknyebelin [@user / reply / nama]',
  example: '.ceknyebelin @user',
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

const EMOJI = '😤'
const NOUN = 'kenyebelan'
const KIND = 'bad'
const SYMPTOM = 'Kalau debat kalah langsung ngajak gelut atau ngambek'
const TIP = 'Sabar adalah kunci menghadapi makhluk seperti ini'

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