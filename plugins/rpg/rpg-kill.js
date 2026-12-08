// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
const timeout = 604800000

let handler = async (m, { conn, usedPrefix, text }) => {
  { const __u = global.db.data.users[m.sender]; for (const __k of ['lastkill','nabung','bank','kardus']) if (typeof __u[__k] !== 'number') __u[__k] = 0 }

	    let time = global.db.data.users[m.sender].lastkill + 604800000
  if (new Date - global.db.data.users[m.sender].lastkill< 604800000) return conn.reply(m.chat, `Anda sudah menggunakan kill\nTunggu selama ${msToTime(time - new Date())} lagi`, m)
 let nabung = global.db.data.users[m.sender].nabung += 100000
let bank = global.db.data.users[m.sender].bank += 1000000
	let money = `${Math.floor(Math.random() * 30000)}`.trim()
	let exp = `${Math.floor(Math.random() * 999)}`.trim()
	let kardus = `${Math.floor(Math.random() * 1000)}`.trim()
	global.db.data.users[m.sender].money += money * 1
	global.db.data.users[m.sender].exp += exp * 1
	global.db.data.users[m.sender].kardus += kardus * 1
	global.db.data.users[m.sender].lastkill = new Date * 1
  conn.reply(m.chat, `Selamat kamu mendapatkan : \n+${money} Money\n+${kardus} Kardus\n+${exp} Exp\n+${bank} Bank\n+${nabung} Nabung`, m)
}
handler.help = ['kill']
handler.tags = ['rpg']
// [Audit bentrok 2026-12-04] dijangkarkan: 'kill' tanpa jangkar menelan .killalljadibots.
handler.command = /^(kill)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false
handler.rpg = true

handler.fail = null
handler.limit = false
handler.exp = 0
handler.money = 0

module.exports = handler

function msToTime(duration) {
  var milliseconds = parseInt((duration % 1000) / 100),
    seconds = Math.floor((duration / 1000) % 60),
    minutes = Math.floor((duration / (1000 * 60)) % 60),
    hours = Math.floor((duration / (1000 * 60 * 60)) % 24)
    
  
  hours = (hours < 10) ? "0" + hours : hours
  minutes = (minutes < 10) ? "0" + minutes : minutes
  seconds = (seconds < 10) ? "0" + seconds : seconds

  return hours + " jam " + minutes + " menit " + seconds + " detik"
}