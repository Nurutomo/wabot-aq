// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/plugindiff.js — Stage 5 Batch A, 2026-11-29.
// Diff antar versi plugin: bandingkan file plugin aktif dengan file backup-nya.
// Perubahan: kontrak xorizn ({config, handler}) diganti kontrak handler wabot-aq;
// mesin diff LCS + formatDiff dipertahankan dari sumber (verbatim, hanya gaya).
// PERBEDAAN STORE: sumber membaca folder backup/plugins/ (tidak ada di target).
// Target menyimpan backup sebagai file `*.bak*` di sebelah file aktif / di root
// repo (mis. config.js.bak.owner, lib/plugin-compat.js.bak.bombhook) — versi
// di sini adalah file-file itu: `<nama>*.bak*` di folder yang sama dengan file
// aktif, plus di root repo. Hanya-baca, tidak mengubah file apa pun.
// Owner-only (rowner).
const fs = require('fs')
const path = require('path')

const ROOT = process.cwd()
const PLUGINS_DIR = path.join(ROOT, 'plugins')

function fmtTimestamp(ts) {
  try {
    const isoLike = ts.replace(/T(\d{2})-(\d{2})-(\d{2})$/, 'T$1:$2:$3')
    const d = new Date(isoLike)
    if (isNaN(d)) return ts
    return d.toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    })
  } catch { return ts }
}

function findActiveFile(pluginName) {
  if (!fs.existsSync(PLUGINS_DIR)) return null
  const walk = (dir) => {
    let entries
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return null }
    for (const e of entries) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) {
        const found = walk(p)
        if (found) return found
      } else if (e.name.toLowerCase() === `${pluginName}.js`) return p
    }
    return null
  }
  return walk(PLUGINS_DIR)
}

// Versi backup = file `<nama>.js.bak*` / `<nama>*.bak*` di folder file aktif
// dan di root repo (pola backup yang dipakai target).
function getVersions(pluginName, activeFile) {
  const out = []
  const seen = new Set()
  const dirs = []
  if (activeFile) dirs.push(path.dirname(activeFile))
  dirs.push(ROOT)
  for (const dir of dirs) {
    let entries
    try { entries = fs.readdirSync(dir) } catch { continue }
    for (const f of entries) {
      const low = f.toLowerCase()
      if (!low.startsWith(pluginName.toLowerCase())) continue
      if (!low.includes('.bak')) continue
      if (!/\.js(\.|$)/.test(low) && !low.endsWith('.bak')) continue
      const full = path.join(dir, f)
      if (seen.has(full)) continue
      seen.add(full)
      out.push({ filename: f, full, label: f })
    }
  }
  out.sort((a, b) => a.filename.localeCompare(b.filename))
  return out.map((v, i) => ({ ...v, index: i + 1 }))
}

function diffLines(oldText, newText) {
  const A = oldText.split('\n')
  const B = newText.split('\n')
  const MAX = 300
  const a = A.slice(0, MAX)
  const b = B.slice(0, MAX)
  const m = a.length
  const n = b.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
    }
  }
  const result = []
  let i = m, j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      result.unshift({ type: 'same', line: a[i - 1] })
      i--; j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.unshift({ type: 'add', line: b[j - 1] })
      j--
    } else {
      result.unshift({ type: 'del', line: a[i - 1] })
      i--
    }
  }
  if (A.length > MAX || B.length > MAX) {
    result.push({ type: 'truncated', line: `... (file terlalu panjang, hanya ${MAX} baris pertama yang di-diff)` })
  }
  return result
}

function formatDiff(diffResult, contextLines = 2) {
  const changedIdx = new Set()
  diffResult.forEach((d, i) => {
    if (d.type === 'add' || d.type === 'del' || d.type === 'truncated') {
      for (let k = Math.max(0, i - contextLines); k <= Math.min(diffResult.length - 1, i + contextLines); k++) {
        changedIdx.add(k)
      }
    }
  })
  if (!changedIdx.size) return null
  let txt = ''
  let lastIdx = -2
  let lineNum = 0
  diffResult.forEach((d, i) => {
    if (d.type !== 'del') lineNum++
    if (!changedIdx.has(i)) return
    if (i > lastIdx + 1 && lastIdx >= 0) txt += '\n  ··· ···\n\n'
    lastIdx = i
    const ln = String(lineNum).padStart(3, ' ')
    if (d.type === 'add') txt += `+ ${ln} │ ${d.line}\n`
    else if (d.type === 'del') txt += `- ${ln} │ ${d.line}\n`
    else if (d.type === 'truncated') txt += `  ··· ${d.line}\n`
    else txt += `  ${ln} │ ${d.line}\n`
  })
  return txt.trim()
}

function viewVersionList(pluginName, versions, hasActive) {
  let txt = `📂 *VERSI BACKUP: ${pluginName}*\n> ${versions.length} versi ditemukan\n\n`
  versions.forEach(v => {
    txt += `*${v.index}.* \`${v.filename}\`\n`
  })
  if (hasActive) txt += `\n*${versions.length + 1}.* 🟢 *AKTIF* (versi saat ini di \`plugins/\`)`
  txt += `\n\n_Cara pakai:_\n` +
    `> \`.plugindiff ${pluginName} 1 2\` — diff versi 1 vs 2\n` +
    `> \`.plugindiff ${pluginName} latest prev\` — terbaru vs sebelumnya\n` +
    `> \`.plugindiff ${pluginName} 1 aktif\` — backup vs file aktif`
  return txt
}

let handler = async (m, { args, usedPrefix }) => {
  const pluginName = (args[0] || '').toLowerCase().replace(/\.js$/, '').replace(/[^a-z0-9_-]/g, '')
  const argA = args[1] || ''
  const argB = args[2] || ''
  if (!pluginName) {
    return m.reply(
      `🔍 *PLUGIN DIFF*\n\n> Lihat perubahan antar versi plugin dari backup.\n\n*Cari pakai:*\n` +
      `> \`${usedPrefix}plugindiff <nama>\` — list semua versi\n` +
      `> \`${usedPrefix}plugindiff <nama> 1 2\` — diff versi 1 vs 2\n` +
      `> \`${usedPrefix}plugindiff <nama> latest prev\` — terbaru vs sebelumnya\n` +
      `> \`${usedPrefix}plugindiff <nama> 1 aktif\` — backup vs file aktif\n\n` +
      `*Simbol diff:*\n> \`+\` baris ditambah   \`-\` baris dihapus`
    )
  }
  const versions = getVersions(pluginName, findActiveFile(pluginName))
  const activeFile = findActiveFile(pluginName)
  if (!versions.length && !activeFile) {
    return m.reply(
      `❌ *Plugin "${pluginName}" tidak ditemukan*\n\n` +
      `> Tidak ada backup \`*.bak*\` dan tidak ada file aktif.\n> Cek nama plugin-nya.`
    )
  }
  if (!argA) return m.reply(viewVersionList(pluginName, versions, !!activeFile))
  function resolveVersion(arg) {
    const a = String(arg).toLowerCase()
    if (['aktif', 'active', 'now', 'current', 'live'].includes(a)) {
      if (!activeFile) return { err: `File aktif "${pluginName}.js" tidak ditemukan di folder plugins.` }
      return { label: '🟢 AKTIF', content: fs.readFileSync(activeFile, 'utf-8') }
    }
    if (['latest', 'terbaru', 'last'].includes(a)) {
      if (!versions.length) return { err: 'Tidak ada backup tersedia.' }
      const v = versions[versions.length - 1]
      return { label: `v${v.index} (${v.label})`, content: fs.readFileSync(v.full, 'utf-8') }
    }
    if (['prev', 'previous', 'sebelumnya', 'before'].includes(a)) {
      if (versions.length < 2) return { err: 'Perlu minimal 2 versi backup untuk "prev".' }
      const v = versions[versions.length - 2]
      return { label: `v${v.index} (${v.label})`, content: fs.readFileSync(v.full, 'utf-8') }
    }
    const idx = parseInt(a, 10)
    if (!isNaN(idx)) {
      if (idx < 1 || idx > versions.length) return { err: `Versi ${idx} tidak ada. Range: 1–${versions.length}` }
      const v = versions[idx - 1]
      return { label: `v${idx} (${v.label})`, content: fs.readFileSync(v.full, 'utf-8') }
    }
    return { err: `Argumen "${arg}" tidak dikenali. Gunakan angka, "latest", "prev", atau "aktif".` }
  }
  const resolvedA = resolveVersion(argA)
  if (resolvedA.err) return m.reply(`❌ *Versi pertama:* ${resolvedA.err}`)
  const effectiveB = argB || 'aktif'
  const resolvedB = resolveVersion(effectiveB)
  if (resolvedB.err) return m.reply(`❌ *Versi kedua:* ${resolvedB.err}`)
  const diffResult = diffLines(resolvedA.content, resolvedB.content)
  const added = diffResult.filter(d => d.type === 'add').length
  const removed = diffResult.filter(d => d.type === 'del').length
  const same = diffResult.filter(d => d.type === 'same').length
  if (added === 0 && removed === 0) {
    return m.reply(
      `✅ *Tidak ada perbedaan!*\n\n╭┈┈⬡「 📋 *DETAIL* 」\n` +
      `┃ A : ${resolvedA.label}\n┃ B : ${resolvedB.label}\n┃ Baris: ${same} baris identik\n╰┈┈⬡\n\n> Kedua versi ini sama persis.`
    )
  }
  const formatted = formatDiff(diffResult)
  const out = `🔍 *PLUGIN DIFF: ${pluginName}*\n\n> A : ${resolvedA.label}\n> B : ${resolvedB.label}\n> +${added} baris, -${removed} baris\n\n\`\`\`\n${formatted}\n\`\`\``
  return m.reply(out.length > 4000 ? out.slice(0, 4000) + '\n…(dipotong)' : out)
}
handler.help = ['plugindiff <nama> [versi1] [versi2]']
handler.tags = ['owner']
handler.command = /^(cekdiff|diffplugin|pdiff|plugincompare|plugindiff|cekd|dff|plu|plug)$/i
handler.rowner = true

module.exports = handler
