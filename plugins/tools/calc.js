// plugins/tools/calc.js
// Kalkulator — evaluasi via lib/arithmetic.js (parser aman).
// SEBELUMNYA pakai `new Function('return ' + val)` (= eval): berisiko RCE
// kalau sanitasi lolos. Parser baru hanya mengerti matematika murni dan
// tidak pernah mengeksekusi kode.
const { evaluate } = require('../../lib/arithmetic.js')

let handler = async (m, { conn, text }) => {
  let id = m.chat
  conn.math = conn.math ? conn.math : {}
  if (id in conn.math) {
    clearTimeout(conn.math[id][3])
    delete conn.math[id]
    m.reply('Hmmm...ngecheat?')
  }
  let val = text
    .replace(/[^0-9\-\/+*×÷πEe()piPI/]/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\++/g, '+')
    .replace(/-+/g, '-')
  let format = val
    .replace(/\*/g, '×')
    .replace(/\//g, '÷')
  try {
    let result = evaluate(val)
    if (typeof result !== 'number' || !isFinite(result)) throw new Error('hasil tidak valid')
    m.reply(`*${format}* = _${result}_`)
  } catch (e) {
    throw 'Format salah, hanya 0-9 dan Simbol -, +, *, /, ×, ÷, π, e, (, ) yang disupport'
  }
}
handler.help = ['calc <expression>']
handler.tags = ['tools']
handler.command = /^(calc(ulat(e|or))?|kalk(ulator)?|cal|clc|kal)$/i
handler.exp = 5

module.exports = handler
