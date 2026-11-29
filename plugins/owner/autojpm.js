// Auto JPM — jadwal pesan massal otomatis ke grup (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari HITOSHIMD-V4 (© Kureza MD)
// plugins/owner/autojpm.js + library/jpm.js, jpmScheduler.js, jpmUtils.js.
// Store + scheduler + parser durasi dipindah ke lib/jpm.js (dipakai bersama
// keluarga JPM: jpm, stopjpm, blacklistjpm, blautojpm, setdelayjpm, jpmupdate,
// jpmht) supaya blacklist & delay benar-benar dipakai pengirim.
// Perbedaan dari sumber:
//   - Kontrak HITOSHIMD (handler(m, {shorekeeper, isCreator, Reply, prefix}))
//     diganti kontrak wabot-aq (handler(m, {conn, text, args, usedPrefix,
//     command})); isCreator -> handler.rowner = true.
//   - Pemilih grup sumber memakai tombol native-flow single_select + gambar
//     menu (global.image.menu, tidak ada di target) -> diganti daftar teks +
//     perintah `autojpm target add/del <jid>` / `all`. Fungsi sama (pilih
//     grup target), tanpa dependensi UI yang belum tentu jalan di Baileys target.
//   - Pengiriman job (runjpm + scheduler) kini memakai jeda antar grup dan
//     filter autoBlacklist dari lib/jpm.js (sumber tidak punya keduanya).
//   - Media: reply foto via m.quoted.download() (pola target).
//   - Scheduler dimulai saat owner menjalankan perintah autojpm apa pun
//     (dijaga sekali jalan di lib/jpm.js); scheduler hanya hidup selama
//     proses bot jalan — setelah restart bot, jalankan sekali perintah
//     autojpm apa pun untuk menghidupkannya lagi.
// RISIKO: broadcast massal otomatis bisa membuat nomor bot dibatasi WhatsApp.
// Pakai interval wajar, target grup secukupnya, dan blacklist grup yang menolak.
const {
  loadJPM, addJob, getJob, deleteJob, deleteAllJobs,
  setEnabled, setRunning, setTarget, setJPMInterval,
  addTargetGroup, delTargetGroup, sendJPMJob, startJPMScheduler,
  parseDurationToken, humanizeMs
} = require('../../lib/jpm')

const rawSock = (conn) => (conn && conn.sock) || conn

function targetLabel(target) {
  return Array.isArray(target) ? `${target.length} grup dipilih` : 'Semua Grup'
}

function statusLabel(db) {
  if (!db.enabled) return 'NONAKTIF'
  return db.running ? 'AKTIF' : 'TERPASANG (dijeda)'
}

async function sendTargetList(m, sock, usedPrefix) {
  let allGroups
  try {
    allGroups = await sock.groupFetchAllParticipating()
  } catch (e) {
    return m.reply('Gagal mengambil daftar grup.')
  }
  const groupList = Object.values(allGroups || {})
  if (groupList.length === 0) return m.reply('Bot belum tergabung di grup manapun.')
  const db = loadJPM()
  const currentTarget = Array.isArray(db.target) ? db.target : []
  let teks = `PILIH GRUP TARGET AUTO JPM\n\n`
  teks += `Target saat ini: ${targetLabel(db.target)}\n\n`
  groupList.forEach((g, i) => {
    const mark = currentTarget.includes(g.id) ? '[v]' : '[ ]'
    teks += `${i + 1}. ${mark} ${g.subject}\n   ${g.id}\n`
  })
  teks += `\nAtur target:\n`
  teks += `${usedPrefix}autojpm target all — semua grup\n`
  teks += `${usedPrefix}autojpm target add <jid grup> — tambah satu grup\n`
  teks += `${usedPrefix}autojpm target del <jid grup> — hapus satu grup\n`
  teks += `\nGrup yang menolak Auto JPM bisa juga di-blacklist:\n${usedPrefix}blautojpm add (di dalam grup itu)`
  return m.reply(teks)
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'tj': 'autojpm', 'lstj': 'listjpm' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  startJPMScheduler(sock)
  const cmd = String(command || '').toLowerCase()
  const pfx = usedPrefix || '.'
  const a = args || []

  // ================= ADDJPM =================
  if (cmd === 'addjpm') {
    const pesan = (text || '').trim()
    if (!pesan) {
      return m.reply(
        `TAMBAH PESAN AUTO JPM\n\n` +
        `Format:\n${pfx}addjpm <pesan>\n\n` +
        `Contoh:\n${pfx}addjpm Promo hari ini jangan sampai kelewatan!\n\n` +
        `Bisa juga reply foto sambil ketik perintah di atas untuk mengirim foto + caption.\n` +
        `Interval pengiriman diatur lewat: ${pfx}autojpm interval <durasi>\nContoh: ${pfx}autojpm interval 1jam`
      )
    }
    let media = null
    const q = m.quoted
    if (q && /image/.test(q.mimetype || '')) {
      try {
        const buffer = await q.download()
        if (buffer) media = { data: buffer.toString('base64'), mimetype: q.mimetype }
      } catch (e) {
        return m.reply('Gagal mengambil foto yang direply. Coba lagi.')
      }
    }
    const job = addJob(pesan, m.sender, media)
    if (!loadJPM().enabled) setEnabled(true)
    setRunning(true)
    const dbNow = loadJPM()
    return m.reply(
      `PESAN AUTO JPM DITAMBAHKAN\n\n` +
      `ID: ${job.id}\n` +
      `Pesan: ${pesan}\n` +
      `Foto: ${media ? 'Ya' : 'Tidak'}\n` +
      `Interval: setiap ${dbNow.intervalLabel}\n` +
      `Target: ${targetLabel(dbNow.target)}\n\n` +
      `Pesan ini otomatis dikirim ke grup setiap ${dbNow.intervalLabel}.\n` +
      `Ubah interval dengan: ${pfx}autojpm interval <durasi>\n` +
      `Atur target grup dengan: ${pfx}autojpm target`
    )
  }

  // ================= LISTJPM =================
  if (cmd === 'listjpm') {
    const db = loadJPM()
    if (!db.jobs || db.jobs.length === 0) {
      return m.reply(`Belum ada jadwal Auto JPM.\n\nTambahkan dengan:\n${pfx}addjpm <pesan>`)
    }
    let teks = `DAFTAR AUTO JPM\n\n`
    teks += `Status: ${statusLabel(db)}\n`
    teks += `Interval: setiap ${db.intervalLabel}\n`
    teks += `Target: ${targetLabel(db.target)}\n`
    teks += `Total Pesan: ${db.jobs.length}\n\n`
    db.jobs.forEach((job, i) => {
      const sisa = job.nextRun - Date.now()
      const preview = job.text.length > 60 ? job.text.slice(0, 60) + '...' : job.text
      teks += `${i + 1}. ID: ${job.id}\n`
      teks += `   ${job.image ? '[foto]' : '[teks]'} ${preview}\n`
      teks += `   Berikutnya: ${sisa > 0 ? humanizeMs(sisa) + ' lagi' : 'segera'}\n\n`
    })
    teks += `Perintah:\n`
    teks += `${pfx}runjpm <id> - jalankan sekarang\n`
    teks += `${pfx}deljpm <id> - hapus pesan\n`
    teks += `${pfx}runjpm all - jalankan semua pesan sekarang\n`
    teks += `${pfx}autojpm interval <durasi> - ubah interval`
    return m.reply(teks)
  }

  // ================= DELJPM =================
  if (cmd === 'deljpm') {
    if (!a[0]) {
      return m.reply(`Masukkan ID jadwal!\n\nContoh: ${pfx}deljpm <id>\nAtau: ${pfx}deljpm all (hapus semua)\n\nLihat daftar: ${pfx}listjpm`)
    }
    if (a[0].toLowerCase() === 'all') {
      deleteAllJobs()
      return m.reply('Semua jadwal Auto JPM berhasil dihapus.')
    }
    const ok = deleteJob(a[0])
    if (!ok) return m.reply(`Jadwal dengan ID ${a[0]} tidak ditemukan.\n\nLihat daftar: ${pfx}listjpm`)
    return m.reply(`Jadwal ${a[0]} berhasil dihapus.`)
  }

  // ================= RUNJPM =================
  if (cmd === 'runjpm') {
    if (!a[0]) return m.reply(`Masukkan ID jadwal atau ketik all.\n\nContoh: ${pfx}runjpm all`)
    const db = loadJPM()
    if (!db.jobs || db.jobs.length === 0) return m.reply('Belum ada jadwal Auto JPM.')
    await m.reply('⏳ Menjalankan JPM...')
    if (a[0].toLowerCase() === 'all') {
      let totalSukses = 0
      let totalGagal = 0
      let totalGrup = 0
      for (const job of db.jobs) {
        const result = await sendJPMJob(sock, job, db.target)
        totalSukses += result.sukses
        totalGagal += result.gagal
        totalGrup = result.total
      }
      return m.reply(`Semua jadwal (${db.jobs.length}) telah dijalankan ke ${totalGrup} grup.\nSukses: ${totalSukses} | Gagal: ${totalGagal}`)
    }
    const job = getJob(a[0])
    if (!job) return m.reply(`Jadwal dengan ID ${a[0]} tidak ditemukan.`)
    const result = await sendJPMJob(sock, job, db.target)
    return m.reply(`Jadwal ${job.id} telah dijalankan.\nGrup terkirim: ${result.sukses}/${result.total}${result.gagal ? ` (gagal: ${result.gagal})` : ''}`)
  }

  // ================= AUTOJPM =================
  if (cmd === 'autojpm') {
    const sub = (a[0] || '').toLowerCase()
    const db = loadJPM()

    if (!sub) {
      return m.reply(
        `AUTO JPM (Jadwal Pesan Massal)\n\n` +
        `Fitur ini mengirim pesan (bisa + foto) otomatis ke grup secara berkala tanpa tag member.\n\n` +
        `Status: ${statusLabel(db)}\n` +
        `Interval: setiap ${db.intervalLabel}\n` +
        `Target: ${targetLabel(db.target)}\n` +
        `Pesan tersimpan: ${db.jobs.length}\n\n` +
        `Perintah:\n` +
        `${pfx}addjpm <pesan> — tambah pesan\n` +
        `${pfx}autojpm on/off — aktifkan/matikan\n` +
        `${pfx}autojpm start/stop — lanjutkan/jeda\n` +
        `${pfx}autojpm status — lihat status\n` +
        `${pfx}autojpm interval <durasi> — ubah interval\n` +
        `${pfx}autojpm target — atur grup target\n` +
        `${pfx}listjpm — lihat pesan`
      )
    }

    if (sub === 'on') {
      setEnabled(true)
      return m.reply(
        `AUTO JPM DIAKTIFKAN\n\n` +
        `Sekarang silahkan atur target pengiriman & interval, lalu tambahkan pesan dengan:\n` +
        `${pfx}addjpm <pesan>\n\n` +
        `Contoh:\n${pfx}addjpm Promo hari ini jangan sampai kelewatan!\n\n` +
        `Interval saat ini: setiap ${db.intervalLabel}\nUbah dengan: ${pfx}autojpm interval <durasi>`
      )
    }

    if (sub === 'off') {
      setEnabled(false)
      return m.reply('Auto JPM dinonaktifkan. Semua pesan berhenti terkirim (data tetap tersimpan).')
    }

    if (sub === 'start') {
      if (!db.enabled) return m.reply(`Auto JPM belum aktif!\n\nAktifkan dulu dengan: ${pfx}autojpm on`)
      if (!db.jobs || db.jobs.length === 0) return m.reply(`Belum ada pesan!\n\nTambahkan dengan: ${pfx}addjpm <pesan>`)
      setRunning(true)
      return m.reply('Auto JPM dilanjutkan. Pesan akan berjalan kembali secara otomatis.')
    }

    if (sub === 'stop') {
      setRunning(false)
      return m.reply(`Auto JPM dijeda. Pengiriman pesan berhenti sementara.\n\nGunakan ${pfx}autojpm start untuk melanjutkan.`)
    }

    if (sub === 'status') {
      return m.reply(
        `STATUS AUTO JPM\n\n` +
        `Aktif: ${db.enabled ? 'Ya' : 'Tidak'}\n` +
        `Berjalan: ${db.running ? 'Ya' : 'Tidak (dijeda)'}\n` +
        `Interval: setiap ${db.intervalLabel}\n` +
        `Target: ${targetLabel(db.target)}\n` +
        `Total Pesan: ${db.jobs.length}`
      )
    }

    if (sub === 'interval') {
      const intervalArgs = a.slice(1)
      if (intervalArgs.length === 0) {
        return m.reply(
          `INTERVAL AUTO JPM\n\n` +
          `Interval saat ini: setiap ${db.intervalLabel}\n\n` +
          `Ubah dengan:\n${pfx}autojpm interval <durasi>\n\n` +
          `Satuan durasi: detik/menit/jam/hari (bisa disingkat s/m/j/h)\n` +
          `Contoh: ${pfx}autojpm interval 1jam`
        )
      }
      const durasi = parseDurationToken(intervalArgs)
      if (!durasi) {
        return m.reply(`Format durasi tidak valid!\n\nContoh: ${pfx}autojpm interval 1jam\nSatuan: detik/menit/jam/hari (bisa disingkat s/m/j/h)`)
      }
      setJPMInterval(durasi.ms, durasi.label)
      return m.reply(`Interval Auto JPM diubah menjadi setiap ${durasi.label}.\n\nBerlaku untuk semua pesan yang sudah/akan ditambahkan.`)
    }

    if (sub === 'target') {
      const targetSub = (a[1] || '').toLowerCase()
      if (!targetSub) return sendTargetList(m, sock, pfx)
      if (targetSub === 'all' || targetSub === 'reset') {
        setTarget('all')
        return m.reply('Target Auto JPM diatur ke Semua Grup.')
      }
      if (targetSub === 'pilih') return sendTargetList(m, sock, pfx)
      if (targetSub === 'add' && a[2]) {
        if (!a[2].endsWith('@g.us')) return m.reply('JID grup tidak valid. Contoh: 1203630xxx@g.us')
        addTargetGroup(a[2])
        return sendTargetList(m, sock, pfx)
      }
      if (targetSub === 'del' && a[2]) {
        delTargetGroup(a[2])
        return sendTargetList(m, sock, pfx)
      }
      if (targetSub === 'done') {
        const dbDone = loadJPM()
        const total = Array.isArray(dbDone.target) ? dbDone.target.length : 0
        return m.reply(`Target tersimpan: ${total} grup dipilih.\n\nSekarang tambahkan pesan dengan:\n${pfx}addjpm <pesan>`)
      }
      return m.reply(`Sub perintah target tidak dikenal.\n\nKetik ${pfx}autojpm target untuk memilih grup.`)
    }

    return m.reply(`Sub perintah tidak dikenal.\n\nKetik ${pfx}autojpm untuk melihat menu Auto JPM.`)
  }
}

handler.help = ['autojpm', 'addjpm <pesan>', 'listjpm', 'deljpm <id>', 'runjpm <id|all>']
handler.tags = ['owner']
handler.command = /^(autojpm|addjpm|listjpm|deljpm|runjpm|tj|lstj)$/i
handler.rowner = true

module.exports = handler
