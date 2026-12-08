// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/rumus.js + data src/lib/data/rumus.js (42 rumus, disalin utuh)
// Perubahan: data RUMUS + helper find/panel sumber (lib/data, lib/lookup, lib/uitext) di-port
// inline; kontrak engine dipetakan ke kontrak target (m, { args, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const line = '──────────────────────'
function panel(title, sections = [], { intro, tip } = {}) {
  const out = [`> ―――《 ❝ ${title} ❞ 》―――`]
  if (intro) out.push(...[].concat(intro).map((l) => `> ${l}`))
  for (const s of sections.filter((x) => x && x.lines && x.lines.length)) {
    out.push('')
    if (s.head) out.push(`> [ ${s.head} ]`)
    for (const l of s.lines) out.push(s.plain ? `> ${l}` : `> ${s.bullet || '➥'} ${l}`)
  }
  if (tip) out.push('', `> ${line}`, `> ${tip}`)
  return out.join('\n')
}
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '')
function find(list, query, fields) {
  const q = norm(query)
  if (!q) return { exact: null, partial: [] }
  const keys = (it) => fields(it).map(norm)
  const exact = list.find((it) => keys(it).includes(q)) || null
  if (exact) return { exact, partial: [] }
  const starts = list.filter((it) => keys(it).some((k) => k.startsWith(q)))
  if (starts.length) return { exact: starts.length === 1 ? starts[0] : null, partial: starts }
  const has = list.filter((it) => keys(it).some((k) => k.includes(q)))
  return { exact: has.length === 1 ? has[0] : null, partial: has }
}

const RUMUS = [
  ['persegi', 'Persegi', 'Bangun datar', ['Luas = s²', 'Keliling = 4 × s'], 's = panjang sisi'],
  ['persegipanjang', 'Persegi panjang', 'Bangun datar', ['Luas = p × l', 'Keliling = 2 × (p + l)'], 'p = panjang, l = lebar'],
  ['segitiga', 'Segitiga', 'Bangun datar', ['Luas = ½ × a × t', 'Keliling = a + b + c', 'Luas (Heron) = √(s(s−a)(s−b)(s−c)), s = ½ × keliling'], 'a = alas, t = tinggi'],
  ['lingkaran', 'Lingkaran', 'Bangun datar', ['Luas = π × r²', 'Keliling = 2 × π × r'], 'r = jari-jari, π ≈ 3,14159'],
  ['trapesium', 'Trapesium', 'Bangun datar', ['Luas = ½ × (a + b) × t'], 'a dan b = sisi sejajar, t = tinggi'],
  ['jajargenjang', 'Jajar genjang', 'Bangun datar', ['Luas = a × t', 'Keliling = 2 × (a + b)'], 'a = alas, t = tinggi'],
  ['belahketupat', 'Belah ketupat', 'Bangun datar', ['Luas = ½ × d₁ × d₂', 'Keliling = 4 × s'], 'd₁, d₂ = diagonal'],
  ['layanglayang', 'Layang-layang', 'Bangun datar', ['Luas = ½ × d₁ × d₂'], 'd₁, d₂ = diagonal'],
  ['kubus', 'Kubus', 'Bangun ruang', ['Volume = s³', 'Luas permukaan = 6 × s²', 'Diagonal ruang = s × √3'], 's = rusuk'],
  ['balok', 'Balok', 'Bangun ruang', ['Volume = p × l × t', 'Luas permukaan = 2 × (pl + pt + lt)'], 'p, l, t = panjang, lebar, tinggi'],
  ['tabung', 'Tabung', 'Bangun ruang', ['Volume = π × r² × t', 'Luas permukaan = 2 × π × r × (r + t)'], 'r = jari-jari, t = tinggi'],
  ['kerucut', 'Kerucut', 'Bangun ruang', ['Volume = ⅓ × π × r² × t', 'Luas permukaan = π × r × (r + s)', 'Garis pelukis s = √(r² + t²)'], 'r = jari-jari, t = tinggi'],
  ['bola', 'Bola', 'Bangun ruang', ['Volume = ⁴⁄₃ × π × r³', 'Luas permukaan = 4 × π × r²'], 'r = jari-jari'],
  ['limas', 'Limas', 'Bangun ruang', ['Volume = ⅓ × luas alas × t'], 't = tinggi limas'],
  ['prisma', 'Prisma', 'Bangun ruang', ['Volume = luas alas × t'], 't = tinggi prisma'],
  ['pythagoras', 'Teorema Pythagoras', 'Matematika', ['c² = a² + b²'], 'c = sisi miring segitiga siku-siku'],
  ['abc', 'Rumus abc (persamaan kuadrat)', 'Matematika', ['x = (−b ± √(b² − 4ac)) / 2a', 'Diskriminan D = b² − 4ac'], 'ax² + bx + c = 0'],
  ['aritmatika', 'Barisan & deret aritmetika', 'Matematika', ['Uₙ = a + (n − 1) × b', 'Sₙ = n/2 × (2a + (n − 1) × b)'], 'a = suku pertama, b = beda'],
  ['geometri', 'Barisan & deret geometri', 'Matematika', ['Uₙ = a × rⁿ⁻¹', 'Sₙ = a × (rⁿ − 1) / (r − 1)'], 'a = suku pertama, r = rasio'],
  ['trigonometri', 'Identitas trigonometri', 'Matematika', ['sin² θ + cos² θ = 1', 'tan θ = sin θ / cos θ', 'sin 2θ = 2 sin θ cos θ'], 'θ = sudut'],
  ['logaritma', 'Sifat logaritma', 'Matematika', ['ᵃlog(b × c) = ᵃlog b + ᵃlog c', 'ᵃlog(b / c) = ᵃlog b − ᵃlog c', 'ᵃlog bⁿ = n × ᵃlog b'], 'a > 0, a ≠ 1'],
  ['kecepatan', 'Kecepatan', 'Fisika', ['v = s / t', 's = v × t', 't = s / v'], 'v = kecepatan, s = jarak, t = waktu'],
  ['glbb', 'GLBB', 'Fisika', ['vₜ = v₀ + a × t', 's = v₀ × t + ½ × a × t²', 'vₜ² = v₀² + 2 × a × s'], 'a = percepatan'],
  ['newton', 'Hukum Newton', 'Fisika', ['I: ΣF = 0 → benda diam/GLB', 'II: F = m × a', 'III: F aksi = −F reaksi'], 'F = gaya (N), m = massa (kg), a = percepatan (m/s²)'],
  ['berat', 'Berat', 'Fisika', ['w = m × g'], 'g ≈ 9,8 m/s² (sering dibulatkan 10)'],
  ['usaha', 'Usaha', 'Fisika', ['W = F × s'], 'W dalam joule'],
  ['energi', 'Energi kinetik & potensial', 'Fisika', ['Ek = ½ × m × v²', 'Ep = m × g × h'], 'm = massa, v = kecepatan, h = ketinggian'],
  ['daya', 'Daya', 'Fisika', ['P = W / t'], 'P dalam watt'],
  ['tekanan', 'Tekanan', 'Fisika', ['P = F / A', 'Tekanan hidrostatis P = ρ × g × h'], 'A = luas bidang, ρ = massa jenis zat cair'],
  ['massajenis', 'Massa jenis', 'Fisika', ['ρ = m / V'], 'ρ dalam kg/m³'],
  ['ohm', 'Hukum Ohm', 'Fisika', ['V = I × R'], 'V = tegangan (volt), I = arus (A), R = hambatan (Ω)'],
  ['dayalistrik', 'Daya listrik', 'Fisika', ['P = V × I', 'P = I² × R', 'P = V² / R'], 'P dalam watt'],
  ['gelombang', 'Gelombang', 'Fisika', ['v = λ × f', 'f = 1 / T'], 'λ = panjang gelombang, f = frekuensi, T = periode'],
  ['momentum', 'Momentum & impuls', 'Fisika', ['p = m × v', 'I = F × Δt = Δp'], 'p dalam kg·m/s'],
  ['hooke', 'Hukum Hooke', 'Fisika', ['F = k × Δx'], 'k = konstanta pegas'],
  ['kalor', 'Kalor', 'Fisika', ['Q = m × c × ΔT', 'Q = m × L (perubahan wujud)'], 'c = kalor jenis, L = kalor laten'],
  ['gravitasi', 'Gravitasi Newton', 'Fisika', ['F = G × m₁ × m₂ / r²'], 'G ≈ 6,674 × 10⁻¹¹ N·m²/kg²'],
  ['mol', 'Mol', 'Kimia', ['n = massa / Mr', 'n = N / 6,022 × 10²³', 'n = V / 22,4 (STP, gas)'], 'Mr = massa molekul relatif'],
  ['molaritas', 'Molaritas', 'Kimia', ['M = n / V (liter)', 'M = (massa / Mr) × (1000 / V mL)'], 'M dalam mol/L'],
  ['ph', 'pH', 'Kimia', ['pH = −log [H⁺]', 'pOH = −log [OH⁻]', 'pH + pOH = 14 (25 °C)'], 'berlaku untuk larutan encer pada 25 °C'],
  ['pengenceran', 'Pengenceran', 'Kimia', ['M₁ × V₁ = M₂ × V₂'], 'M = molaritas, V = volume'],
  ['gasideal', 'Gas ideal', 'Kimia', ['P × V = n × R × T'], 'R ≈ 0,0821 L·atm/(mol·K), T dalam kelvin']
].map(([k, nama, kategori, rumus, ket]) => ({ k, nama, kategori, rumus, ket }))

let handler = async (m, { args, usedPrefix }) => {
  const q = (args || []).join(' ').trim()
  const cats = [...new Set(RUMUS.map((r) => r.kategori))]
  if (!q) {
    return m.reply(panel('KUMPULAN RUMUS', cats.map((c) => ({ head: `📐 *${c.toUpperCase()}*`, lines: [RUMUS.filter((r) => r.kategori === c).map((r) => r.k).join(', ')], plain: true })), { tip: `💡 ${RUMUS.length} rumus. Contoh: ${usedPrefix}rumus lingkaran  •  ${usedPrefix}rumus fisika` }))
  }
  const cat = cats.find((c) => c.toLowerCase().replace(/\s/g, '') === q.toLowerCase().replace(/\s/g, ''))
  if (cat) return m.reply(panel(cat.toUpperCase(), [{ head: `📐 *${RUMUS.filter((r) => r.kategori === cat).length} RUMUS*`, lines: RUMUS.filter((r) => r.kategori === cat).map((r) => `${r.k} — ${r.nama}`) }], { tip: `💡 Detail: ${usedPrefix}rumus <nama>` }))
  const r = find(RUMUS, q, (x) => [x.k, x.nama])
  if (r.exact) {
    const x = r.exact
    return m.reply(panel('RUMUS', [{ head: `📐 *${x.nama.toUpperCase()}*`, lines: x.rumus, plain: true }, { head: '📝 *KETERANGAN*', lines: [x.ket, `Kategori : ${x.kategori}`], plain: true }]))
  }
  if (r.partial.length) return m.reply(`Maksud kamu:\n${r.partial.slice(0, 8).map((x) => `• ${x.k} (${x.nama})`).join('\n')}`)
  m.reply(`Rumus "${q}" tidak ditemukan. Ketik ${usedPrefix}rumus untuk daftar lengkap.`)
}
handler.help = ['rumus [nama rumus | kategori]', 'formula [nama rumus | kategori]']
handler.tags = ['tools']
handler.command = /^(rumus|formula|form)$/i

module.exports = handler
