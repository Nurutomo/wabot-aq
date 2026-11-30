// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/owner/ls.js -> plugins/owner/ls.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
const fs = require('fs')
const path = require('path')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "ls",
  alias: ["dir", "listfile", "lstf"],
  category: "owner",
  description: "Melihat daftar folder dan file di direktori bot (Owner Only)",
  usage: ".ls [path] atau ls [path]",
  example: ".ls plugins/user",
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 0,
  energi: 0,
  isEnabled: true,
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// [Stage 11 Batch E] DIKERASKAN vs sumber: sumber mengizinkan path apa pun
// di bawah process.cwd() (termasuk wa-auth/, database.json, .env) dan default
// "." (root bot). Versi ini hanya mengizinkan direktori kode plugins/,
// plugins-foreign/, lib/; path absolut / traversal keluar ditolak; entri
// bertitik disembunyikan dari daftar.
const LS_ALLOWED = ["plugins", "plugins-foreign", "lib"];
function buildLsOutput(rawTarget = "") {
  const relInput = String(rawTarget || "").trim() || "plugins";
  const baseDir = process.cwd();
  const targetPath = path.resolve(baseDir, relInput);
  const rel = path.relative(baseDir, targetPath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    return `❌ Path di luar direktori yang diizinkan: \`${relInput}\``;
  }
  const top = rel.split(path.sep)[0];
  if (!LS_ALLOWED.includes(top)) {
    return `❌ Hanya direktori kode yang boleh dilihat: \`${LS_ALLOWED.join("`, `")}\``;
  }

  if (!fs.existsSync(targetPath)) {
    return `❌ Path tidak ditemukan: \`${relInput}\``;
  }

  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) {
    return (
      `📄 *FILE INFO*\n\n` +
      `• Nama: \`${path.basename(targetPath)}\`\n` +
      `• Path: \`${path.relative(baseDir, targetPath) || "."}\`\n` +
      `• Ukuran: *${formatBytes(stat.size)}*`
    );
  }

  const entries = fs.readdirSync(targetPath, { withFileTypes: true });
  const folders = [];
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      folders.push(entry.name);
    } else {
      let size = 0;
      try {
        size = fs.statSync(path.join(targetPath, entry.name)).size;
      } catch {}
      files.push({ name: entry.name, size });
    }
  }

  folders.sort((a, b) => a.localeCompare(b));
  files.sort((a, b) => a.name.localeCompare(b.name));

  const displayRel = path.relative(baseDir, targetPath) || ".";
  const lines = [
    `📂 *LIST DIRECTORY:* \`${displayRel}\``,
    `📁 Folder: *${folders.length}* | 📄 File: *${files.length}*`,
    "",
  ];

  for (const f of folders) {
    if (f.startsWith(".")) continue;
    lines.push(`📁 ${f}/`);
  }
  for (const f of files) {
    if (f.name.startsWith(".")) continue;
    lines.push(`📄 ${f.name} (${formatBytes(f.size)})`);
  }

  const out = lines.join("\n");
  return out.length > 3900 ? out.slice(0, 3900) + "\n... (terpotong)" : out;
}

async function handler(m) {
  const target = (m.text || m.args?.join(" ") || "").trim();
  return m.reply(buildLsOutput(target));
}
module.exports = wrapRichbot(pluginConfig, handler)