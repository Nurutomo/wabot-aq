// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/maker/pinkgreen.js -> plugins/maker/pinkgreen.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith maker/pinkgreen.js — sock->conn, m.react diguard; ffmpeg execFile array (tanpa shell), filter tetap, tmp dibersihkan.
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

const pluginConfig = {
  name: "pinkgreen",
  alias: ["pnk"],
  category: "maker",
  description: "Efek pink-green",
  usage: ".pinkgreen <reply/kirim gambar>",
  example: ".pinkgreen",
  isOwner: false,
  isPremium: false,
  cooldown: 8,
  energi: 5,
  isEnabled: true,
};

async function handler(m, { conn }) {
  const qmsg = m.quoted || m;
  const mime = String(qmsg?.mimetype || qmsg?.msg?.mimetype || m.mimetype || m.msg?.mimetype || "");
  if (!/^image\//i.test(mime)) {
    return m.reply(`Reply/kirim gambar lalu gunakan *${m.prefix}pinkgreen*`);
  }

  const input = await (qmsg?.download ? qmsg.download() : m.download());
  if (!input) return m.reply("❌ Gagal mengunduh gambar.");

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "zenith-pinkgreen-"));
  const inputPath = path.join(tmpDir, "input.jpg");
  const outputPath = path.join(tmpDir, "output.png");

  try {
    await fs.writeFile(inputPath, input);
    const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
    const filter = "format=gray,lutrgb=r='255*pow(val/255,0.6)':g='100+(5*pow(val/255,0.6))':b='180*pow(val/255,0.6)'";
    await execFileAsync(ffmpeg, ["-y", "-i", inputPath, "-vf", filter, "-frames:v", "1", outputPath], { maxBuffer: 10 * 1024 * 1024 });
    const output = await fs.readFile(outputPath);
    await conn.sendMessage(m.chat, { image: output, caption: "🌸 *PinkGreen*" }, { quoted: m });
    return m.react?.("✅");
  } catch (e) {
    console.error("[PINKGREEN]", e);
    await m.react?.("❌").catch?.(() => {});
    return m.reply(`❌ Gagal membuat efek pinkgreen: ${e.message}`);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
