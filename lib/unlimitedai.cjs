// Klien UnlimitedAI (https://app.unlimitedai.chat) — dipakai plugins/ai/asisten2.js & asisten3.js.
// Port dari xorizn-bot (ISC) src/engine/orbit/src/scraper/unlimitedai.js (ESM -> CJS).
// Perubahan Stage 6 (2026-11-29):
// - Persona "xorizn-bot" diganti jadi asisten netral (bot ini bukan xorizn-bot).
// - Karakter lain (kobo-ai, waguri-ai, jokowi-ai, prabowo-ai) TIDAK dibawa: di luar
//   cakupan Wave 1 AI dan sebagian meniru orang nyata.
// - Tanpa API key: tiap panggilan memakai deviceId/chatId acak, tanpa memori percakapan.
// - Tanpa dependensi baru: memakai fetch global (Node 22).
const crypto = require('node:crypto')

const API = 'https://app.unlimitedai.chat/api/chat'
const TIMEOUT = 120_000

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36'

const CHARACTERS = {
  'orbit-ai': {
    name: 'Asisten AI',
    prompt: 'Kamu adalah Asisten AI, asisten WhatsApp yang ramah, cerdas, dan responsif. Kamu menjawab dalam bahasa Indonesia dengan gaya santai tapi tetap informatif. Kamu ahli dalam teknologi, programming, dan hal-hal umum. Jawab dengan singkat, jelas, dan natural. Gunakan emoji secukupnya.'
  }
}

// Karakter 'xorizn-ai' (dipakai asisten3) tidak ada di daftar sumber, jadi jatuh
// ke persona yang sama dengan 'orbit-ai' — perilaku ini dipertahankan apa adanya.
function resolveCharacter(character) {
  return CHARACTERS[character] || CHARACTERS['orbit-ai']
}

async function UnlimitedAI(prompt, character = 'orbit-ai') {
  const chatId = crypto.randomUUID()
  const deviceId = crypto.randomUUID()
  const char = resolveCharacter(character)
  const systemPrompt = char.prompt + '\n\nPertanyaan user: ' + prompt
  const createdAt = new Date().toISOString()

  const messages = [
    { id: crypto.randomUUID(), role: 'user', content: systemPrompt, parts: [{ type: 'text', text: systemPrompt }], createdAt },
    { id: crypto.randomUUID(), role: 'assistant', content: '', parts: [{ type: 'text', text: '' }], createdAt }
  ]

  const body = {
    chatId,
    messages,
    selectedChatModel: 'chat-model-reasoning',
    selectedCharacter: null,
    selectedStory: null,
    deviceId,
    locale: 'id'
  }

  const cookie = [
    'NEXT_LOCALE=id',
    'u_device_id=' + deviceId,
    'home_chat_id=' + chatId
  ].join('; ')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)

  try {
    const response = await fetch(API, {
      method: 'POST',
      headers: {
        'sec-ch-ua-platform': '"Android"',
        'user-agent': UA,
        'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
        'content-type': 'application/json',
        'sec-ch-ua-mobile': '?1',
        'x-next-intl-locale': 'id',
        accept: '*/*',
        origin: 'https://app.unlimitedai.chat',
        referer: 'https://app.unlimitedai.chat/id',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        cookie,
        priority: 'u=1, i'
      },
      body: JSON.stringify(body),
      signal: controller.signal
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      return { status: false, code: response.status, error: text.slice(0, 200) || ('HTTP ' + response.status) }
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let answer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line) continue
        try {
          const json = JSON.parse(line)
          if (json.type === 'delta' && typeof json.delta === 'string') answer += json.delta
        } catch {}
      }
    }

    return { status: true, code: response.status, character: char.name, model: 'chat-model-reasoning', answer }
  } catch (e) {
    if (e.name === 'AbortError') return { status: false, error: 'Request timeout.' }
    return { status: false, error: e.message || String(e) }
  } finally {
    clearTimeout(timer)
  }
}

module.exports = { UnlimitedAI, CHARACTERS }
