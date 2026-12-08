/**
 * Sambung Kata (varian kedua) — adaptasi dari HITOSHIMD-V4
 * plugins/game/sambungkata-plugin.js + lib/sambungkata.js (Kureza MD, GPL-3.0).
 * Mesin: ./_sambungkata-engine.js (sesi Map per chat, 30 detik/giliran,
 * maks. 3 kesalahan, minimal 2 pemain, hanya di grup).
 *
 * Command: .sambungkata2 / .sk [create|join|start <kata>|end]
 * Jawaban kata dikirim sebagai pesan biasa (tanpa prefix) dan ditangani
 * handler.before di bawah — sumber tidak punya before, jawaban ditangani
 * handler utama Hitoshi; di target before inilah penggantinya.
 *
 * Catatan state: engine ini memakai satu Map sesi per chat. Bila batch B
 * memasang sambungkata.js memakai engine yang sama (file ini), kedua
 * command berbagi sesi yang sama (satu game per chat) — tidak bentrok.
 * Bila batch B memakai engine lain, sesinya terpisah dan dua game bisa
 * jalan bersamaan tanpa crash.
 */
'use strict'

const { handleSambungKata, handleWordSubmission, isWordSubmission } = require('./_sambungkata-engine')

let handler = async (m, { conn, command, args, isAdmin }) => {
  await handleSambungKata(conn, m, command, args, { isAdmin: !!isAdmin })
}
handler.help = ['sambungkata2', 'sk']
handler.tags = ['game']
handler.command = /^(sambungkata2|sk|samb)$/i
handler.exp = 0

handler.before = async function (m, { conn, match }) {
  if (m.fromMe) return
  // Pesan ber-prefix adalah command — bukan kata jawaban.
  if (match && match[0] && match[0][0]) return
  const text = (m.text || '').trim()
  if (!text) return
  if (!isWordSubmission(m, text)) return
  await handleWordSubmission(conn, m, text)
  return true
}

module.exports = handler
