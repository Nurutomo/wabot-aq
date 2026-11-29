// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/owner/rename.js (ISC)
// untuk wabot-aq — 2026-11-29 (Stage 5 Batch B).
// Adaptasi: kontrak xorizn ({config, handler}, m.reply/m.react, m.text,
//  confirmAnswerHandler engine) -> handler wabot-aq (text dari handler, m.reply).
//  Konfirmasi yes/no memakai handler.before (didukung handler.js target: before
//  yang return true menghentikan pemrosesan pesan itu); before hanya bereaksi
//  bila ada konfirmasi tertunda dari pengirim yang sama DAN pesan bukan command
//  (match prefix kosong). Tanpa pending -> before langsung return false.
//  PENGERASAN vs sumber:
//  - skipDirs ditambah 'wa-auth' (sesi bot) dan 'plugins-foreign' (sumber audit,
//    jangan di-rename); criticalFiles ditambah 'database.json' (lowdb live).
//  - Tetap: dry-run preview dulu, backup otomatis tiap file yang disentuh
//    (backup/rename/<timestamp>/, struktur relatif), file plugin ini sendiri
//    tidak disentuh, package.json/.env/creds.json tidak disentuh.
//  - m.react TIDAK ada di target -> konfirmasi via m.reply saja.
//  Command dipertahankan: rename, renamesc, gantinama. Owner-only (rowner).
'use strict'
const fs = require('fs')
const path = require('path')

const pendingConfirm = new Map()

const skipDirs = ['node_modules', '.git', 'tmp', 'temp', 'uploads', 'backup', 'session', 'sessions', 'auth', 'wa-auth', 'database', 'plugins-foreign']
const textExts = ['.js', '.json', '.env']

// File kritis yang tidak boleh di-rename/di-modify walau namanya match,
// karena bisa bikin bot mati total kalau ke-corrupt.
const criticalFiles = ['package.json', 'package-lock.json', '.env', 'yarn.lock', 'creds.json', 'database.json']

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Dry-run: cuma ngitung & ngumpulin apa aja yang BAKAL kena, tanpa nulis apa-apa.
function scanPreview(dir, oldText, regex, selfPath) {
  const result = { filesToEdit: [], filesToRename: [], totalMatches: 0 }

  function walk(d) {
    let files
    try { files = fs.readdirSync(d) } catch { return }

    for (const file of files) {
      if (skipDirs.includes(file)) continue
      if (criticalFiles.includes(file)) continue

      const fullPath = path.join(d, file)
      if (path.resolve(fullPath) === selfPath) continue // jangan sentuh plugin ini sendiri

      let stat
      try { stat = fs.statSync(fullPath) } catch { continue }

      if (stat.isDirectory()) { walk(fullPath); continue }

      const ext = path.extname(file)

      if (textExts.includes(ext)) {
        try {
          const data = fs.readFileSync(fullPath, 'utf8')
          const count = (data.match(regex) || []).length
          if (count > 0) {
            result.filesToEdit.push({ path: fullPath, count })
            result.totalMatches += count
          }
        } catch {}
      }

      if (file.includes(oldText)) {
        result.filesToRename.push(fullPath)
      }
    }
  }

  walk(dir)
  return result
}

// Eksekusi beneran: backup dulu tiap file yang bakal disentuh, baru edit/rename.
function executeRename(preview, oldText, newText, regex) {
  let totalFile = 0
  let totalGanti = 0
  let totalFileRenamed = 0

  const backupDir = path.join(process.cwd(), 'backup', 'rename', `${Date.now()}`)
  fs.mkdirSync(backupDir, { recursive: true })

  function backupOf(fullPath) {
    // Simpan backup dengan struktur folder relatif biar gampang di-restore manual.
    const rel = path.relative(process.cwd(), fullPath)
    const dest = path.join(backupDir, rel)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    try { fs.copyFileSync(fullPath, dest) } catch {}
  }

  for (const { path: fullPath, count } of preview.filesToEdit) {
    try {
      backupOf(fullPath)
      let data = fs.readFileSync(fullPath, 'utf8')
      data = data.replace(regex, newText)
      fs.writeFileSync(fullPath, data)
      totalFile++
      totalGanti += count
    } catch {}
  }

  for (const fullPath of preview.filesToRename) {
    try {
      if (!fs.existsSync(fullPath)) continue // mungkin udah ke-rename lewat proses lain
      backupOf(fullPath)
      const dir = path.dirname(fullPath)
      const file = path.basename(fullPath)
      const newFileName = file.replace(regex, newText)
      const newFullPath = path.join(dir, newFileName)
      fs.renameSync(fullPath, newFullPath)
      totalFileRenamed++
    } catch {}
  }

  return { totalFile, totalGanti, totalFileRenamed, backupDir }
}

let handler = async (m, { text, usedPrefix }) => {
  const raw = (text || '').trim()

  if (!raw.includes('|')) {
    return m.reply(
      `✨ *Formatnya kurang tepat!*\n\n` +
      `Begini caranya ya~\n` +
      `\`${usedPrefix}rename <lama>|<baru>\`\n\n` +
      `Contoh:\n` +
      `» \`${usedPrefix}rename auroraai|xoriznn\`\n\n` +
      `Perintah ini mengganti teks di SEMUA file .js/.json/.env dan me-rename\n` +
      `file yang namanya mengandung teks lama (kecuali folder yang di-skip:\n` +
      `node_modules, .git, tmp, backup, wa-auth, database, plugins-foreign).\n` +
      `Selalu tampilkan preview + minta konfirmasi dulu sebelum eksekusi.`
    )
  }

  const [oldText, newText] = raw.split('|').map(s => s.trim())

  if (!oldText || !newText) {
    return m.reply('Teks lamanya atau yang barunya kosong. Isi dulu ya~')
  }

  if (oldText === newText) {
    return m.reply('Itu sama aja, nggak ada yang berubah~')
  }

  const regex = new RegExp(escapeRegex(oldText), 'g')
  const selfPath = path.resolve(__filename)
  const preview = scanPreview(process.cwd(), oldText, regex, selfPath)

  if (preview.filesToEdit.length === 0 && preview.filesToRename.length === 0) {
    return m.reply(`❌ *GAGAL*\n\n> Gak nemu \`${oldText}\` di file/nama file manapun~`)
  }

  pendingConfirm.set(m.sender, { oldText, newText, regex })
  setTimeout(() => pendingConfirm.delete(m.sender), 60_000)

  const totalMatches = preview.totalMatches
  const editList = preview.filesToEdit.slice(0, 10).map(f => `┃ • ${path.relative(process.cwd(), f.path)} (${f.count}x)`).join('\n')
  const renameList = preview.filesToRename.slice(0, 10).map(f => `┃ • ${path.relative(process.cwd(), f)}`).join('\n')

  return m.reply(
    `⚠️ *PREVIEW — BELUM DIEKSEKUSI*\n\n` +
    `» 📝 Dari : *${oldText}*\n` +
    `» ✏️ Ke   : *${newText}*\n\n` +
    `╭┈┈⬡「 📄 ISI FILE (${preview.filesToEdit.length} file, ${totalMatches}x) 」\n` +
    `${editList || '┃ (tidak ada)'}${preview.filesToEdit.length > 10 ? `\n┃ ...dan ${preview.filesToEdit.length - 10} file lainnya` : ''}\n` +
    `╰┈┈⬡\n\n` +
    `╭┈┈⬡「 📂 RENAME FILE (${preview.filesToRename.length}) 」\n` +
    `${renameList || '┃ (tidak ada)'}${preview.filesToRename.length > 10 ? `\n┃ ...dan ${preview.filesToRename.length - 10} file lainnya` : ''}\n` +
    `╰┈┈⬡\n\n` +
    `╭┈┈⬡「 ❓ KONFIRMASI 」\n` +
    `┃ Backup otomatis dibuat sebelum eksekusi\n` +
    `┃ Balas \`yes\` untuk lanjut\n` +
    `┃ Balas \`no\` untuk batal\n` +
    `╰┈┈⬡\n\n` +
    `> ⏱️ Expired dalam *60 detik*`
  )
}

// Penangkap jawaban yes/no (handler.before target: return true = pesan dikonsumsi,
// handler plugin tidak jalan untuk pesan itu).
handler.before = async function (m, { match }) {
  if (!m.text) return false
  // Pesan command (ada prefix yang cocok) bukan jawaban konfirmasi.
  if (match && match[0] && match[0][0]) return false
  if (!pendingConfirm.has(m.sender)) return false

  const text = (m.text || '').trim().toLowerCase()
  const pending = pendingConfirm.get(m.sender)

  if (text === 'yes' || text === 'y') {
    pendingConfirm.delete(m.sender)
    const selfPath = path.resolve(__filename)
    const preview = scanPreview(process.cwd(), pending.oldText, pending.regex, selfPath)
    const result = executeRename(preview, pending.oldText, pending.newText, pending.regex)
    await m.reply(
      `🌟 *Semuanya sudah diganti!*\n\n` +
      `» 📝 Dari  : *${pending.oldText}*\n` +
      `» ✏️ Ke    : *${pending.newText}*\n\n` +
      `» 📁 File isinya diubah  : *${result.totalFile} file*\n` +
      `» 📂 File yang direname  : *${result.totalFileRenamed} file*\n` +
      `» 🔄 Total perubahan     : *${result.totalGanti} tempat*\n` +
      `» 💾 Backup              : \`${path.relative(process.cwd(), result.backupDir)}\`\n\n` +
      `Jangan lupa restart botnya ya~\n` +
      `Kalau nggak di-restart, perubahannya belum kelihatan!`
    )
    return true
  }

  if (text === 'no' || text === 'n') {
    pendingConfirm.delete(m.sender)
    await m.reply(`❌ *DIBATALKAN*\n\n> Oke, gak jadi diganti, aman kok~`)
    return true
  }

  await m.reply(
    `⏳ *Masih nunggu konfirmasi!*\n\n` +
    `> Balas \`yes\` untuk lanjut atau \`no\` untuk batal\n` +
    `> ⏱️ Expired dalam 60 detik~`
  )
  return true
}

handler.help = ['rename <lama>|<baru>', 'renamesc <lama>|<baru>', 'gantinama <lama>|<baru>']
handler.tags = ['owner']
handler.command = /^(rename|renamesc|gantinama|rena|gant)$/i
handler.rowner = true

module.exports = handler
