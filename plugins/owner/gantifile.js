// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/owner/gantifile.js (ISC)
// untuk wabot-aq — 2026-11-29 (Stage 5 Batch B).
// Adaptasi: kontrak xorizn ({config, handler}, m.reply/m.react, m.quoted.isMedia,
//  quoted.text/body, confirmAnswerHandler engine) -> handler wabot-aq
//  (text dari handler, m.reply, m.quoted.download()/m.quoted.text/m.quoted.mtype).
//  PENGERASAN vs sumber (alasan: file ini menulis file apa pun di server):
//  - Alur konfirmasi yes/no (confirmAnswerHandler) DIBUANG: file > 5 MB dan file
//    yang lolos scan pola berbahaya langsung DITOLAK, bukan ditanya yes/no.
//  - DENYLIST path yang tidak boleh ditulis: database.json (lowdb live — bot
//    menimpa dari memori, corrupt = bot rusak), wa-auth/ (sesi — bot putus),
//    .env*/credential, node_modules/, .git/, tmp/, backup/ (jangan timpa backup).
//  - Tetap: path harus di dalam direktori bot, backup otomatis sebelum ganti
//    (backup/files/, maks 5 per file), syntax check .js (vm.Script = parse saja,
//    tanpa eksekusi), validasi JSON, scan pola berbahaya (eval/exec/spawn/rm/dll).
//  - m.react TIDAK ada di target -> konfirmasi via m.reply saja.
//  Command dipertahankan: gantifile, replacefile, updatefile. Owner-only (rowner).
'use strict'
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const SIZE_LIMIT = 5 * 1024 * 1024 // 5 MB
const BACKUP_MAX = 5

// Path relatif (dari root bot) yang TIDAK BOLEH ditulis lewat perintah ini.
const DENY_EXACT = new Set(['database.json', '.env', 'creds.json', 'package.json', 'package-lock.json'])
const DENY_PREFIX = ['wa-auth/', 'node_modules/', '.git/', 'tmp/', 'backup/', 'session/', 'sessions/']

const dangerPatterns = [
  { pattern: /\beval\s*\(/, label: 'eval()' },
  { pattern: /\bchild_process\b/, label: 'child_process' },
  { pattern: /\bexec\s*\(/, label: 'exec()' },
  { pattern: /\bexecSync\s*\(/, label: 'execSync()' },
  { pattern: /\bspawn\s*\(/, label: 'spawn()' },
  { pattern: /\bspawnSync\s*\(/, label: 'spawnSync()' },
  { pattern: /\bprocess\.exit\s*\(/, label: 'process.exit()' },
  { pattern: /\bprocess\.env\b/, label: 'process.env' },
  { pattern: /fs\s*\.\s*(unlink|rmdir|rm)\s*\(/, label: 'fs.unlink/rmdir/rm()' },
  { pattern: /require\s*\(\s*['"`]child_process/, label: "require('child_process')" },
  { pattern: /rm\s+-rf/, label: 'rm -rf' },
  { pattern: /\bdropDatabase\b|\bdropCollection\b/, label: 'drop database/collection' },
  { pattern: /\bformatC\b/, label: 'format disk' },
]

const textExtensions = new Set([
  '.js', '.ts', '.json', '.txt', '.html', '.css',
  '.md', '.env', '.sh', '.py', '.php', '.rb', '.yml', '.yaml'
])

function isTextFile(filename) {
  return textExtensions.has(path.extname(filename).toLowerCase())
}

function isBinaryContent(buffer) {
  return buffer.slice(0, 512).includes(0x00)
}

function scanDangers(content) {
  const text = typeof content === 'string' ? content : content.toString('utf-8')
  return dangerPatterns.filter(d => d.pattern.test(text)).map(d => d.label)
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function detectMime(filename) {
  const ext = path.extname(filename).toLowerCase()
  const mimeMap = {
    '.js': 'text/javascript', '.ts': 'text/typescript', '.json': 'application/json',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
    '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
    '.pdf': 'application/pdf', '.zip': 'application/zip', '.txt': 'text/plain',
    '.html': 'text/html', '.css': 'text/css', '.env': 'text/plain', '.md': 'text/markdown',
    '.sh': 'text/x-shellscript', '.py': 'text/x-python', '.yml': 'text/yaml', '.yaml': 'text/yaml',
  }
  return mimeMap[ext] || 'application/octet-stream'
}

function isDenied(relTarget) {
  const rel = relTarget.split(path.sep).join('/')
  if (DENY_EXACT.has(path.basename(rel))) return true
  if (DENY_EXACT.has(rel)) return true
  return DENY_PREFIX.some(p => rel.startsWith(p))
}

function pruneBackups(baseName) {
  const backupDir = path.join(process.cwd(), 'backup', 'files')
  if (!fs.existsSync(backupDir)) return 0
  const files = fs.readdirSync(backupDir)
    .filter(f => f.startsWith(baseName + '_'))
    .map(f => ({ name: f, mtime: fs.statSync(path.join(backupDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)
  if (files.length > BACKUP_MAX) {
    files.slice(BACKUP_MAX).forEach(f => {
      try { fs.unlinkSync(path.join(backupDir, f.name)) } catch {}
    })
  }
  return Math.min(files.length, BACKUP_MAX)
}

function validateJS(code) {
  try { new vm.Script(code); return { valid: true } } catch (e) { return { valid: false, error: e.message } }
}

function validateJSON(content) {
  try { JSON.parse(content); return { valid: true } } catch (e) { return { valid: false, error: e.message } }
}

async function executeReplace(m, targetPath, newContent) {
  const rootDir = process.cwd()
  const baseName = path.basename(targetPath)
  const relTarget = path.relative(rootDir, targetPath)
  const isNewFile = !fs.existsSync(targetPath)
  const mime = detectMime(baseName)
  const ext = path.extname(baseName).toLowerCase()
  const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })

  let backupPath = null
  let oldSize = 0
  let backupCount = 0

  try {
    const targetDir = path.dirname(targetPath)
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true })

    if (!isNewFile) {
      oldSize = fs.statSync(targetPath).size
      const backupDir = path.join(rootDir, 'backup', 'files')
      if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true })
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      backupPath = path.join(backupDir, `${baseName}_${timestamp}`)
      fs.copyFileSync(targetPath, backupPath)
      backupCount = pruneBackups(baseName)
    }

    fs.writeFileSync(targetPath, newContent)

    const sizeDiff = isNewFile ? '' : (() => {
      const diff = newContent.length - oldSize
      return diff > 0 ? `+${formatSize(diff)}` : `-${formatSize(Math.abs(diff))}`
    })()

    let replyText =
      `🌸✨ *FILE ${isNewFile ? 'BERHASIL DITAMBAH' : 'BERHASIL DIGANTI'}* ✨🌸\n\n` +
      `╭┈┈⬡「 📋 *DETAIL FILE* 」\n` +
      `┃ 📝 Nama   : \`${baseName}\`\n` +
      `┃ 📁 Path   : \`${relTarget}\`\n` +
      `┃ 🗂️  Tipe   : \`${ext || 'unknown'}\` — \`${mime}\`\n` +
      `┃ 📊 Ukuran : \`${formatSize(newContent.length)}\``
    if (!isNewFile) replyText += ` (sebelum: \`${formatSize(oldSize)}\`, selisih: \`${sizeDiff}\`)`
    replyText += `\n┃ 🕐 Waktu   : \`${now}\`\n`
    if (!isNewFile && backupPath) {
      replyText +=
        `┃ 💾 Backup  : \`${path.relative(rootDir, backupPath)}\`\n` +
        `┃ 📦 Stok    : \`${backupCount}/${BACKUP_MAX} backup tersimpan\`\n`
    }
    replyText += `╰┈┈⬡\n\n`
    replyText += isNewFile
      ? `> File baru berhasil ditambahkan!`
      : `> File lama sudah diganti. Backup aman tersimpan.`
    return m.reply(replyText)
  } catch (error) {
    return m.reply(`❌ Gagal saat menulis file!\n> ${error.message}`)
  }
}

let handler = async (m, { text, usedPrefix }) => {
  const quoted = m.quoted
  const args = (text || '').trim().split(/\s+/).filter(Boolean)

  if (!quoted || !args[0]) {
    return m.reply(
      `🌸✨ *GANTIFILE* ✨🌸\n\n` +
      `> Reply file/gambar/dokumen/teks dengan caption:\n\n` +
      `┃ \`${usedPrefix}gantifile <path>\` — Ganti file di path tersebut\n\n` +
      `*📌 Contoh:*\n` +
      `┃ \`${usedPrefix}gantifile ./plugins/owner/contoh.js\`\n` +
      `┃ \`${usedPrefix}gantifile ./data/contoh.json\`\n\n` +
      `*🛡️ Keamanan:*\n` +
      `┃ ✅ Syntax check otomatis untuk \`.js\`\n` +
      `┃ ✅ Validasi format untuk \`.json\`\n` +
      `┃ ✅ Scan kode berbahaya untuk file teks/code (langsung ditolak)\n` +
      `┃ ✅ File > 5 MB langsung ditolak\n` +
      `┃ ✅ Backup otomatis sebelum diganti (max ${BACKUP_MAX} per file)\n` +
      `┃ ⛔ database.json, wa-auth/, .env, node_modules/, tmp/, backup/ tidak bisa ditulis\n\n` +
      `⚠️ *PERINGATAN:*\n` +
      `> Path harus di dalam direktori bot ya~`
    )
  }

  const rawPath = args[0].replace(/^\.\//, '').replace(/\\/g, '/')
  const targetPath = path.resolve(process.cwd(), rawPath)
  const rootDir = process.cwd()

  if (!targetPath.startsWith(rootDir + path.sep) && targetPath !== rootDir) {
    return m.reply(`❌ *Path tidak boleh!*\n\n> Path tidak boleh di luar direktori bot!\n> \`${rawPath}\` → ditolak.`)
  }
  const relTarget = path.relative(rootDir, targetPath)
  if (isDenied(relTarget)) {
    return m.reply(`❌ *Path dilindungi!*\n\n> \`${relTarget}\` tidak boleh ditulis lewat perintah ini.\n> Pakai SSH langsung bila memang perlu.`)
  }

  // Konten: media (download) atau teks (quoted.text). Target: m.quoted.mtype/msg.
  const quotedType = (m.quoted && m.quoted.mtype) || ''
  const hasMedia = ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage'].includes(quotedType)
  const hasText = !hasMedia && quoted.text
  if (!hasMedia && !hasText) {
    return m.reply(`❌ *Gak ada konten!*\n\n> Tidak ada konten yang bisa digunakan.\n> Reply file, gambar, video, atau pesan teks ya~`)
  }

  let newContent
  if (hasMedia) {
    try {
      newContent = await quoted.download()
    } catch (e) {
      return m.reply(`❌ Gagal download file-nya!\n> ${e.message}`)
    }
  } else {
    newContent = Buffer.from(quoted.text || '', 'utf-8')
  }

  if (!newContent || newContent.length === 0) {
    return m.reply(`❌ *Konten kosong!*\n\n> File yang dikirim tidak ada isinya.`)
  }

  // ── Size limit: tolak langsung (tanpa konfirmasi yes/no seperti sumber) ──
  if (newContent.length > SIZE_LIMIT) {
    const sizeMB = (newContent.length / 1024 / 1024).toFixed(2)
    return m.reply(
      `⚠️ *UKURAN FILE MELEBIHI BATAS!*\n\n` +
      `┃ 📝 Nama   : \`${path.basename(targetPath)}\`\n` +
      `┃ 📁 Path   : \`${relTarget}\`\n` +
      `┃ 📦 Ukuran : \`${sizeMB} MB\` (batas: 5 MB)\n\n` +
      `> File ini melebihi batas aman 5 MB, ditolak.`
    )
  }

  const baseName = path.basename(targetPath)
  const ext = path.extname(baseName).toLowerCase()

  // ── Scan danger (file teks/code): tolak langsung ──
  if (isTextFile(baseName) && !isBinaryContent(newContent)) {
    const dangers = scanDangers(newContent)
    if (dangers.length > 0) {
      return m.reply(
        `⚠️ *KODE BERBAHAYA TERDETEKSI — FILE DITOLAK!*\n\n` +
        `┃ 📝 File      : \`${baseName}\`\n` +
        `┃ ⚡ Terdeteksi: ${dangers.map(d => `\`${d}\``).join(', ')}\n\n` +
        `> Pola berbahaya ditemukan di dalam file ini, tidak bisa dipasang lewat perintah ini.`
      )
    }
  }

  // ── Validasi syntax .js ──
  if (ext === '.js') {
    const check = validateJS(newContent.toString('utf-8'))
    if (!check.valid) {
      return m.reply(
        `💔 *SYNTAX ERROR — FILE DITOLAK!*\n\n` +
        `┃ 📝 File: \`${baseName}\`\n\n` +
        `\`\`\`${check.error}\`\`\`\n\n` +
        `> Fix dulu syntax-nya terus kirim lagi ya~`
      )
    }
  }

  // ── Validasi JSON ──
  if (ext === '.json') {
    const check = validateJSON(newContent.toString('utf-8'))
    if (!check.valid) {
      return m.reply(
        `💔 *JSON INVALID — FILE DITOLAK!*\n\n` +
        `┃ 📝 File: \`${baseName}\`\n\n` +
        `\`\`\`${check.error}\`\`\`\n\n` +
        `> Cek format JSON-nya dulu ya~`
      )
    }
  }

  return executeReplace(m, targetPath, newContent)
}

handler.help = ['gantifile <path> (reply file/teks)', 'replacefile <path>', 'updatefile <path>']
handler.tags = ['owner']
handler.command = /^(gantifile|replacefile|updatefile|gan|rep|upd)$/i
handler.rowner = true

module.exports = handler
