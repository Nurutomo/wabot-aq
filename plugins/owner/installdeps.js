// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari HITOSHIMD-V4 (MIT)
// plugins/owner/installdeps.js — cek status dependensi + daftar npm + generator
// script install manual. VERSI READ-ONLY:
// - perintah install/update HILANG: installdeps, installytdlp, installffmpeg,
//   updatedeps, dan '.npm i/uninstall' DIHAPUS. Menjalankan apt/pip/npm install
//   dari chat = eksekusi kode arbitrer sebagai root di VPS (paket npm bisa
//   menjalankan install script) — tidak boleh dipicu dari WhatsApp. Instalasi
//   tetap lewat SSH oleh owner (lihat .installscript).
// - yang tersisa: checkdeps (baca saja: command -v + --version),
//   npmlist (baca package.json), installscript (hasilkan file .sh, tanpa jalan).
// - kontrak Hitoshi ({shorekeeper, Reply, isCreator}) -> kontrak wabot-aq
//   (handler(m, {conn, text, prefix, command}); isCreator -> handler.owner).
// - react lewat socket mentah ((conn.sock) || conn).
'use strict'

const { exec, execSync } = require('child_process')
const { promisify } = require('util')
const execAsync = promisify(exec)
const fs = require('fs')
const path = require('path')
const os = require('os')

const rawSock = (conn) => (conn && conn.sock) || conn

async function reactRaw(raw, m, text) {
  try {
    await raw.sendMessage(m.chat, { react: { text, key: m.key } })
  } catch {}
}

function which(bin) {
  try {
    const r = execSync(`command -v ${bin} 2>/dev/null`, { stdio: 'pipe' })
    return r.length > 0
  } catch { return false }
}

function detectEnv() {
  const env = {
    isTermux: false,
    isDebian: false,
    isArch: false,
    isAlpine: false,
    isMac: false,
    isRoot: false,
    canSudo: false,
    hasSudo: false,
    hasApt: false,
    hasPkg: false,
    hasPip: false,
    hasPip3: false,
    hasNpm: false,
    hasCurl: false,
    hasWget: false,
    hasBash: false,
    username: process.env.USER || process.env.USERNAME || 'unknown',
    homeDir: os.homedir(),
    platform: process.platform,
    arch: process.arch,
  }
  if (process.env.PREFIX && process.env.PREFIX.includes('com.termux')) env.isTermux = true
  if (fs.existsSync('/data/data/com.termux/files/usr')) env.isTermux = true
  if (process.platform === 'darwin') env.isMac = true
  if (process.platform === 'linux') {
    if (fs.existsSync('/etc/debian_version')) env.isDebian = true
    if (fs.existsSync('/etc/arch-release')) env.isArch = true
    if (fs.existsSync('/etc/alpine-release')) env.isAlpine = true
  }
  try {
    const uid = execSync('id -u', { stdio: 'pipe' }).toString().trim()
    env.isRoot = uid === '0'
  } catch {}
  env.hasSudo = which('sudo')
  env.hasApt = which('apt') || which('apt-get')
  env.hasPkg = which('pkg')
  env.hasPip = which('pip')
  env.hasPip3 = which('pip3')
  env.hasNpm = which('npm')
  env.hasCurl = which('curl')
  env.hasWget = which('wget')
  env.hasBash = which('bash')
  if (env.hasSudo && !env.isRoot) {
    try {
      execSync('sudo -n true 2>/dev/null', { stdio: 'pipe', timeout: 3000 })
      env.canSudo = true
    } catch {
      env.canSudo = false
    }
  }
  return env
}

async function checkBinary(bin) {
  try {
    const { stdout } = await execAsync(`command -v ${bin} 2>/dev/null && ${bin} --version 2>&1 | head -1`, {
      timeout: 5000,
    })
    return { installed: true, version: stdout.trim().split('\n').pop() || stdout.trim() }
  } catch {
    return { installed: false, version: null }
  }
}

async function checkAllDeps() {
  const [ytdlp, ffmpeg, node, npm] = await Promise.all([
    checkBinary('yt-dlp'),
    checkBinary('ffmpeg'),
    checkBinary('node'),
    checkBinary('npm'),
  ])
  const npmPkgs = ['yt-search', 'ytmusic-api', 'sharp', 'youtube-dl-exec']
  const npmStatus = npmPkgs.map(p => {
    try {
      const pkg = require(`${p}/package.json`)
      return { name: p, installed: true, version: pkg.version }
    } catch {
      return { name: p, installed: false, version: null }
    }
  })
  return { ytdlp, ffmpeg, node, npm, npmStatus }
}

function generateInstallScript(env) {
  const sudoPrefix = env.isRoot ? '' : 'sudo '
  if (env.isTermux) {
    return `#!/data/data/com.termux/files/usr/bin/bash
# Hitoshi MD — Auto Install Script (Termux)
# Copy-paste ke Termux:

pkg update -y
pkg install -y yt-dlp ffmpeg python nodejs

pip install -U yt-dlp

echo "✅ Selesai! Test dengan: yt-dlp --version && ffmpeg -version"
`
  }
  if (env.isDebian) {
    return `#!/bin/bash
# Hitoshi MD — Auto Install Script (Debian/Ubuntu)
# Copy-paste ke SSH VPS:

set -e

echo "📦 Update apt..."
${sudoPrefix}apt-get update

echo "📦 Install yt-dlp + ffmpeg..."
${sudoPrefix}apt-get install -y yt-dlp ffmpeg python3-pip

echo "📦 Install yt-dlp (versi terbaru dari pip)..."
${sudoPrefix}pip3 install -U yt-dlp --break-system-packages 2>/dev/null || ${sudoPrefix}pip3 install -U yt-dlp

echo "✅ Selesai!"
echo "   yt-dlp version: $(yt-dlp --version)"
echo "   ffmpeg version: $(ffmpeg -version | head -1)"
`
  }
  if (env.isArch) {
    return `#!/bin/bash
# Hitoshi MD — Auto Install Script (Arch)
${sudoPrefix}pacman -S --noconfirm yt-dlp ffmpeg python-pip
${sudoPrefix}pip install -U yt-dlp
echo "✅ Selesai!"
`
  }
  if (env.isAlpine) {
    return `#!/bin/sh
# Hitoshi MD — Auto Install Script (Alpine)
apk add --no-cache yt-dlp ffmpeg python3 py3-pip
pip3 install -U yt-dlp
echo "✅ Selesai!"
`
  }
  if (env.isMac) {
    return `#!/bin/bash
# Hitoshi MD — Auto Install Script (macOS)
brew install yt-dlp ffmpeg
echo "✅ Selesai!"
`
  }
  return `#!/bin/bash
# Hitoshi MD — Auto Install Script (Generic)
# Deteksi otomatis & install yt-dlp + ffmpeg
# Copy-paste ke terminal VPS:

if command -v apt-get >/dev/null; then
    sudo apt-get update && sudo apt-get install -y yt-dlp ffmpeg
elif command -v pacman >/dev/null; then
    sudo pacman -S --noconfirm yt-dlp ffmpeg
elif command -v apk >/dev/null; then
    apk add --no-cache yt-dlp ffmpeg
elif command -v brew >/dev/null; then
    brew install yt-dlp ffmpeg
else
    echo "❌ Package manager tidak dikenali"
    exit 1
fi

pip3 install -U yt-dlp 2>/dev/null || pip install -U yt-dlp

echo "✅ Selesai!"
`
}

const handler = async (m, { conn, usedPrefix, command }) => {
  const _ALIASMAP = { 'chck': 'checkdeps', 'ins': 'installscript', 'npml': 'npmlist' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const raw = rawSock(conn)
  const prefix = usedPrefix || '.'
  const env = detectEnv()

  if (command === 'checkdeps') {
    await reactRaw(raw, m, '🔍')
    const deps = await checkAllDeps()
    const icon = (b) => (b.installed ? '✅' : '❌')
    const ver = (b) => (b.installed ? `_${b.version || 'installed'}_` : '—')
    let aksesInfo = '👤 User biasa'
    if (env.isRoot) aksesInfo = '🔐 Root'
    else if (env.canSudo) aksesInfo = '🔑 Sudo NOPASSWD'
    else if (env.hasSudo) aksesInfo = '⚠️ Sudo butuh password'
    let teks =
      `╭─❏ *🔍 STATUS DEPENDENCIES*\n` +
      `│▣\n` +
      `│▣ *🖥️ Environment*\n` +
      `│▣ • Platform : \`${env.platform} ${env.arch}\`\n` +
      `│▣ • User     : \`${env.username}\`\n` +
      `│▣ • Akses    : ${aksesInfo}\n` +
      `│▣ • Termux   : ${env.isTermux ? '✅' : '❌'}\n` +
      `│▣ • Debian   : ${env.isDebian ? '✅' : '❌'}\n` +
      `│▣ • MacOS    : ${env.isMac ? '✅' : '❌'}\n` +
      `│▣\n` +
      `│▣ *🧰 System Binary*\n` +
      `│▣ ${icon(deps.ytdlp)} yt-dlp    : ${ver(deps.ytdlp)}\n` +
      `│▣ ${icon(deps.ffmpeg)} ffmpeg    : ${ver(deps.ffmpeg)}\n` +
      `│▣ ${icon(deps.node)} node      : ${ver(deps.node)}\n` +
      `│▣ ${icon(deps.npm)} npm       : ${ver(deps.npm)}\n` +
      `│▣\n` +
      `│▣ *📦 NPM Packages*\n`
    for (const p of deps.npmStatus) {
      teks += `│▣ ${p.installed ? '✅' : '❌'} ${p.name.padEnd(18)} : ${p.installed ? `_v${p.version}_` : '—'}\n`
    }
    teks += `╰──────────❏\n\n`
    teks += `📌 Script manual : \`${prefix}installscript\`\n`
    teks += `⚠️ Install dari chat dimatikan (keamanan): install lewat SSH VPS.`
    return m.reply(teks)
  }

  if (command === 'installscript') {
    const script = generateInstallScript(env)
    const tmpFile = path.join(os.tmpdir(), `wabot-install-${Date.now()}.sh`)
    fs.writeFileSync(tmpFile, script)
    try {
      await raw.sendMessage(m.chat, {
        document: fs.readFileSync(tmpFile),
        fileName: 'install-deps.sh',
        mimetype: 'text/x-shellscript',
        caption:
          `╭─❏ *📜 INSTALL SCRIPT (Manual)*\n` +
          `│▣ Platform : \`${env.platform}\`\n` +
          `│▣ User     : \`${env.username}\` ${env.isRoot ? '(ROOT ✅)' : '(bukan root)'}\n` +
          `│▣\n` +
          `│▣ *Cara pakai:*\n` +
          `│▣ 1. Download file \`install-deps.sh\` di atas\n` +
          `│▣ 2. Upload ke VPS / copy isinya\n` +
          `│▣ 3. Jalankan:\n` +
          `│▣    \`bash install-deps.sh\`\n` +
          `│▣\n` +
          `│▣ *Atau copy-paste manual ke SSH:*\n` +
          `╰──────────❏\n\n` +
          `\`\`\`\n${script}\n\`\`\``,
      }, { quoted: m })
    } catch (e) {
      await m.reply(`❌ Gagal generate script: ${e.message}\n\nScript:\n\`\`\`\n${script}\n\`\`\``)
    } finally {
      try { fs.unlinkSync(tmpFile) } catch {}
    }
    return
  }

  if (command === 'npmlist') {
    try {
      const pkgPath = path.join(process.cwd(), 'package.json')
      if (!fs.existsSync(pkgPath)) return m.reply('❌ package.json tidak ditemukan')
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
      const deps = Object.entries(pkg.dependencies || {})
      const devDeps = Object.entries(pkg.devDependencies || {})
      if (!deps.length && !devDeps.length) return m.reply('📭 Tidak ada dependency')
      let teks = `╭─❏ *📦 NPM PACKAGES*\n│▣\n`
      teks += `│▣ *Dependencies* (${deps.length})\n`
      for (const [name, ver] of deps) {
        let realVer = ver
        try { realVer = `v${require(`${name}/package.json`).version}` } catch {}
        teks += `│▣ • ${name.padEnd(24)} \`${realVer}\`\n`
      }
      if (devDeps.length) {
        teks += `│▣\n│▣ *DevDependencies* (${devDeps.length})\n`
        for (const [name, ver] of devDeps) teks += `│▣ • ${name.padEnd(24)} \`${ver}\`\n`
      }
      teks += `╰──────────❏`
      return m.reply(teks)
    } catch (err) {
      return m.reply(`❌ ${err.message}`)
    }
  }

  return m.reply(
    `╭─❏ *📦 DEPS (READ-ONLY)*\n` +
    `│▣ \`${prefix}checkdeps\`     — cek status dep\n` +
    `│▣ \`${prefix}npmlist\`       — daftar npm\n` +
    `│▣ \`${prefix}installscript\` — script install manual\n` +
    `╰──────────❏\n\n` +
    `⚠️ Install/update dari chat dimatikan (keamanan): pakai SSH VPS.`
  )
}

handler.command = ['checkdeps', 'installscript', 'npmlist', 'chck', 'ins', 'npml']
handler.help = ['checkdeps']
handler.tags = ['owner']
handler.owner = true
handler.limit = false

module.exports = handler
