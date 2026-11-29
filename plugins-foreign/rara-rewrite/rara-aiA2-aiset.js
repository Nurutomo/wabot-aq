// [Fase 7 Rewrite 2026-11-29] rara-aiA2-aiset.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/aiset.js): panel pengaturan AI (owner) — status
// backend, daftar model terverifikasi, nyalakan/matikan AI, reset riwayat chat.
// TIDAK ada subcommand apiKey/endpoint: kredensial tidak pernah dikumpulkan
// lewat chat; provider lain ditambahkan owner langsung di konfigurasi server.
// Berbagi state dengan panel .ai-set (rara-aiB-aiset.js) lewat globalThis.__raraAiB
// dan __raraAiB_hist yang sama, supaya kedua panel konsisten.
// Backend: Pollinations text (openai) — model keyless terverifikasi.
// State: flag aktif + riwayat chat in-memory (hilang saat restart).
// Perintah: aiset (owner saja).
import axios from 'axios'

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

function aiState() {
  return globalThis.__raraAiB || (globalThis.__raraAiB = { enabled: true })
}

const config = {
  name: 'ai-set',
  alias: ['aiset'],
  category: 'ai',
  description: 'Pengaturan AI bot (owner): status, model, on/off, reset riwayat',
  usage: '.aiset | .aiset on | .aiset off | .aiset model | .aiset reset',
  isOwner: true
}

async function handler(m, { text, usedPrefix }) {
  if (!m.isOwner) return m.reply('❌ Perintah ini hanya untuk owner.')
  const prefix = usedPrefix || '.'
  const raw = String(text || '').trim() || String((m.args || []).join(' ')).trim() || String((m.text || '').split(/\s+/).slice(1).join(' ')).trim()
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const g = aiState()

  if (sub === 'on' || sub === 'off') {
    g.enabled = sub === 'on'
    return m.reply('🤖 *AI ' + (g.enabled ? 'DINYALAKAN' : 'DIMATIKAN') + '*\n\n' + (g.enabled ? 'Semua fitur AI rewrite aktif kembali.' : 'Semua fitur AI rewrite menolak permintaan sampai dinyalakan lagi.'))
  }
  if (sub === 'model' || sub === 'list' || sub === 'daftar') {
    return m.reply([
      '🤖 *Model AI Terverifikasi*', '',
      '▪ *pollinations / openai* — aktif, tanpa key',
      '▪ *free.ai / qwen7b* — aktif, tanpa key',
      '▪ *image.pollinations.ai / flux, turbo* — aktif, tanpa key',
      '▪ *imageprompt.org* — deskripsi gambar (vision), tanpa key',
      '▪ *Google Translate TTS* — suara, tanpa key', '',
      'Model lain (OpenAI, Gemini, Anthropic, dsb.) butuh API key',
      'masing-masing dan tidak diatur lewat chat.',
      'Owner menambahkan key langsung di konfigurasi server.'
    ].join('\n'))
  }
  if (sub === 'reset') {
    try { if (globalThis.__raraAiB_hist) globalThis.__raraAiB_hist.clear() } catch {}
    try { if (globalThis.__raraAiA2_interview) globalThis.__raraAiA2_interview.clear() } catch {}
    return m.reply('🧹 Semua riwayat chat AI (sesi per pengirim) dan sesi wawancara sudah dihapus.')
  }
  if (sub === 'provider') {
    return m.reply('🤖 *Provider AI*\n\nAktif: *pollinations* + *free.ai* (keyless, terverifikasi live).\nProvider lain belum tersedia tanpa API key.')
  }
  if (sub === 'status' || sub === 'cek' || sub === 'test') {
    try {
      const r = await axios.post(POLL_CHAT, { model: 'openai', messages: [{ role: 'user', content: 'Balas dengan satu kata: OK' }], max_tokens: 10 }, { timeout: 30000, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
      const ok = r.status === 200 && JSON.stringify(r.data || {}).length > 10
      return m.reply('🤖 *Status AI*\n\n▪ Pollinations: ' + (ok ? 'OK ✅ (HTTP ' + r.status + ')' : 'GAGAL ❌ (HTTP ' + r.status + ')') + '\n▪ Status fitur: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'))
    } catch (e) {
      return m.reply('🤖 *Status AI*\n\n▪ Pollinations: GAGAL ❌ (' + String(e?.message || e).slice(0, 100) + ')\n▪ Status fitur: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'))
    }
  }
  const histCount = (() => { try { return globalThis.__raraAiB_hist ? globalThis.__raraAiB_hist.size : 0 } catch { return 0 } })()
  return m.reply([
    '🤖 *Pengaturan AI*', '',
    '▪ Status: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'),
    '▪ Provider: pollinations + free.ai (keyless)',
    '▪ Model teks: openai / qwen7b',
    '▪ Batas gratis: ~1 balasan / 45 detik per IP server',
    '▪ Sesi chat tersimpan: ' + histCount + ' pengirim', '',
    '*Perintah*',
    'ᯓ `' + prefix + 'aiset on` — nyalakan AI',
    'ᯓ `' + prefix + 'aiset off` — matikan AI',
    'ᯓ `' + prefix + 'aiset model` — daftar model',
    'ᯓ `' + prefix + 'aiset status` — cek backend live',
    'ᯓ `' + prefix + 'aiset reset` — hapus semua riwayat chat', '',
    '_API key tidak pernah diminta/disimpan lewat chat._'
  ].join('\n'))
}

handler.command = ['aiset']
handler.help = ['aiset', 'aiset on', 'aiset off', 'aiset model', 'aiset status', 'aiset reset']
handler.tags = ['ai']

export { config, handler }
export default handler
