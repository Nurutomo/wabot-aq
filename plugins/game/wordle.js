// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/wordle.js
// Perubahan: lib/game.js + lib/utils.js + lib/gamesession.js sumber tidak ada di target; helper di-port inline, storage memakai global.db.data. CATATAN: alias tebakkata5 tetap dicantumkan di regex, tetapi dibayangi plugins/game/tebakkata.js target yang regex-nya /^tebakkata/i dan dimuat lebih dulu (loader mengurutkan nama file), sehingga .tebakkata5 memicu tebakkata, bukan wordle. Wordle tetap jalan lewat .wordle.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}

const WORDS = 'api,apel,atlas,babi,bakso,bakar,bangun,bantu,batik,benar,bening,besar,bumbu,cabai,candi,cinta,damai,dapur,datar,dingin,doyan,emas,gagah,garam,gelap,gigih,gulai,hadir,halus,hujan,ikhlas,impor,indah,jalan,jambu,janji,jeruk,kabar,kaget,kakak,kapal,karya,kasih,kebun,kecil,kopi,kursi,lancar,langit,lapar,lemah,lemak,luwes,madu,makan,malam,manis,masak,mata,minum,mobil,motor,musim,nasib,nyata,obat,pagar,pasar,payung,pelan,pintu,pohon,puisi,rajin,ramai,rapat,rasa,rindu,roti,rumah,sabar,salju,santai,sapi,sawah,sehat,semut,senja,sunyi,surat,tahan,tamat,tanah,tebal,teman,tidur,tikus,topi,tulis,ubin,udara,ular,untuk,wajah,warga,warna,yakin,zaman'.split(',').filter((w) => w.length === 5)
const games = new Map()
let handler = async (m, { args, usedPrefix }) => {
  const me = String(m.sender).split('@')[0]
  const g = games.get(me)
  const w = (args[0] || '').toLowerCase()
  if (!g || Date.now() > g.exp) {
    if (w && w !== 'mulai') { games.delete(me) }
    const word = pick(WORDS)
    games.set(me, { word, tries: [], exp: Date.now() + 15 * 60e3 })
    return m.reply(`🟩 *WORDLE*\n\nAku memikirkan kata *5 huruf*. Kamu punya *6* percobaan.\n\n🟩 huruf & posisi tepat\n🟨 huruf ada, posisi salah\n⬛ huruf tidak ada\n\n➥ Tebak dengan: ${usedPrefix}wordle <kata>\n➥ Menyerah: ${usedPrefix}wordle menyerah`)
  }
  if (w === 'menyerah') { games.delete(me); return m.reply(`🏳️ Kata tadi: *${g.word.toUpperCase()}*`) }
  if (!/^[a-z]{5}$/.test(w)) return m.reply(`Tebakan harus 5 huruf. Contoh: ${usedPrefix}wordle rumah`)
  const res = Array(5).fill('⬛'); const left = [...g.word]
  for (let i = 0; i < 5; i++) if (w[i] === g.word[i]) { res[i] = '🟩'; left[i] = null }
  for (let i = 0; i < 5; i++) if (res[i] === '⬛') { const k = left.indexOf(w[i]); if (k >= 0) { res[i] = '🟨'; left[k] = null } }
  g.tries.push({ w, r: res.join('') })
  const board = g.tries.map((t) => `${t.r}  ${t.w.toUpperCase()}`).join('\n')
  if (w === g.word) {
    games.delete(me)
    const prize = 4000 * (7 - g.tries.length)
    const u = global.db.data.users[m.sender]
    u.money += prize; u.exp += 800
    return m.reply(`🟩 *WORDLE — MENANG!*\n\n${board}\n\n🎉 Benar dalam ${g.tries.length} percobaan!\n▬ *Hadiah:* ${rp(prize)}\n▬ *EXP:* +800`)
  }
  if (g.tries.length >= 6) { games.delete(me); return m.reply(`🟥 *WORDLE — KALAH*\n\n${board}\n\nKata yang benar: *${g.word.toUpperCase()}*`) }
  await m.reply(`🟩 *WORDLE* (${g.tries.length}/6)\n\n${board}\n\n_Sisa percobaan: ${6 - g.tries.length}_`)
}
handler.help = ['wordle']
handler.tags = ['game']
handler.command = /^(tebakkata5|wordle|te5)$/i
module.exports = handler
