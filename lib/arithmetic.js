// lib/arithmetic.js
// Parser matematika AMAN — pengganti `new Function` / eval untuk .calc.
// Hanya mengerti angka, operator + - * /, kurung, dan konstanta π / e.
// Tidak pernah mengeksekusi kode: input apa pun yang bukan matematika
// murni akan ditolak (throw). Dipakai plugins/tools/calc.js.
//
// Grammar:
//   expr    := term (('+' | '-') term)*
//   term    := factor (('*' | '/') factor)*
//   factor  := ('-' | '+') factor | primary
//   primary := number | '(' expr ')' | 'π' | 'pi' | 'e'

function tokenize(expr) {
  const tokens = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]
    if (ch === ' ' || ch === '\t') { i++; continue }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let num = ''
      let dots = 0
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') { dots++; if (dots > 1) throw new Error('angka tidak valid') }
        num += expr[i]
        i++
      }
      if (num === '.' || num === '') throw new Error('angka tidak valid')
      tokens.push({ type: 'num', value: parseFloat(num) })
      continue
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '(' || ch === ')') {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }
    if (ch === 'π') {
      tokens.push({ type: 'num', value: Math.PI })
      i++
      continue
    }
    if (/[a-zA-Z]/.test(ch)) {
      let word = ''
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) { word += expr[i]; i++ }
      const key = word.toLowerCase()
      if (key === 'pi') { tokens.push({ type: 'num', value: Math.PI }); continue }
      if (key === 'e') { tokens.push({ type: 'num', value: Math.E }); continue }
      throw new Error('simbol tidak dikenal: ' + word)
    }
    throw new Error('karakter tidak didukung: ' + ch)
  }
  return tokens
}

function parse(tokens) {
  let pos = 0
  function peek() { return tokens[pos] }
  function next() { return tokens[pos++] }
  function parseExpr() {
    let v = parseTerm()
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value
      const rhs = parseTerm()
      v = op === '+' ? v + rhs : v - rhs
    }
    return v
  }
  function parseTerm() {
    let v = parseFactor()
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = next().value
      const rhs = parseFactor()
      v = op === '*' ? v * rhs : v / rhs
    }
    return v
  }
  function parseFactor() {
    const t = peek()
    if (t && t.type === 'op' && t.value === '-') { next(); return -parseFactor() }
    if (t && t.type === 'op' && t.value === '+') { next(); return parseFactor() }
    return parsePrimary()
  }
  function parsePrimary() {
    const t = next()
    if (!t) throw new Error('ekspresi tidak lengkap')
    if (t.type === 'num') return t.value
    if (t.type === 'op' && t.value === '(') {
      const v = parseExpr()
      const close = next()
      if (!close || close.type !== 'op' || close.value !== ')') throw new Error('kurung tidak seimbang')
      return v
    }
    throw new Error('ekspresi tidak valid')
  }
  const result = parseExpr()
  if (pos < tokens.length) throw new Error('ekspresi tidak valid')
  return result
}

function evaluate(expr) {
  if (typeof expr !== 'string' || !expr.trim()) throw new Error('ekspresi kosong')
  const tokens = tokenize(expr)
  if (tokens.length === 0) throw new Error('ekspresi kosong')
  return parse(tokens)
}

module.exports = { evaluate }
