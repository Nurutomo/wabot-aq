// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/tools/lookup.js -> plugins/tools/lookup.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Impor ../../config.js, ../../src/lib/xorizn-error.js (te), ../../src/lib/xorizn-context.js
//   (sendToolsPreview) DIHAPUS — ketiganya tak ada di target; diganti m.reply/teks biasa.
// - m.react -> m.react?.(). WHOIS hackertarget kini butuh API key ("error valid key
//   required") sehingga hanya DNS yang ditampilkan; whois dilewati bila berisi "error".
const fetch = require('node-fetch');

const pluginConfig = {
  name: "lookup",
  alias: ["dnslookup", "dns", "whois", "dnsl"],
  category: "tools",
  description: "DNS Lookup untuk domain",
  usage: ".lookup <domain>",
  example: ".lookup google.com",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { args }) {
  let domain = args?.[0] || m.text?.trim()?.split(/\s+/)?.[0];

  if (!domain) {
    return m.reply(
      `⚠️ *CARA PAKAI*\n\n` +
        `> \`${m.prefix}lookup <domain>\`\n\n` +
        `> Contoh:\n` +
        `> \`${m.prefix}lookup google.com\``,
    );
  }

  domain = domain.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];

  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?(\.[a-zA-Z]{2,})+$/.test(domain)
  ) {
    return m.reply(`❌ *FORMAT TIDAK VALID*\n\n> Contoh: \`google.com\``);
  }

  await m.react?.("🕕");
  await m.reply(`🕕 *Mencari info domain...*`);

  try {
    const [dnsRes, whoisRes] = await Promise.allSettled([
      fetch(`https://api.hackertarget.com/dnslookup/?q=${domain}`).then((r) =>
        r.text(),
      ),
      fetch(`https://api.hackertarget.com/whois/?q=${domain}`).then((r) =>
        r.text(),
      ),
    ]);

    const dnsData = dnsRes.status === "fulfilled" ? dnsRes.value : null;
    const whoisData = whoisRes.status === "fulfilled" ? whoisRes.value : null;

    if (!dnsData && !whoisData) {
      await m.react?.("❌");
      return m.reply(`❌ *GAGAL*\n\n> Tidak dapat memproses domain`);
    }

    let text = `🔍 *DNS LOOKUP*\n\n`;
    text += `> Domain: \`${domain}\`\n\n`;

    if (dnsData && !dnsData.includes("error")) {
      const lines = dnsData.split("\n").filter((l) => l.trim());
      const records = {};

      lines.forEach((line) => {
        // Format hackertarget: "A : 1.2.3.4" — tipe di awal baris, bukan
        // token ke-2 dari akhir (kode sumber salah parse sehingga kosong).
        const mm = line.match(/^([A-Za-z]+)\s*:\s*(.+)$/);
        if (!mm) return;
        const type = mm[1].toUpperCase();
        const value = mm[2].trim();
        if (!records[type]) records[type] = [];
        records[type].push(value);
      });

      text += `╭┈┈⬡「 📋 *DNS RECORDS* 」\n`;
      if (records["A"])
        text += `┃ 🅰️ A: ${records["A"].slice(0, 3).join(", ")}\n`;
      if (records["AAAA"])
        text += `┃ 🔢 AAAA: ${records["AAAA"].slice(0, 2).join(", ")}\n`;
      if (records["MX"])
        text += `┃ 📧 MX: ${records["MX"].slice(0, 2).join(", ")}\n`;
      if (records["NS"])
        text += `┃ 🌐 NS: ${records["NS"].slice(0, 3).join(", ")}\n`;
      if (records["TXT"])
        text += `┃ 📝 TXT: ${records["TXT"].length} records\n`;
      text += `╰┈┈┈┈┈┈┈⬡\n\n`;
    }

    if (whoisData && !whoisData.includes("error") && whoisData.length < 2000) {
      const registrar = whoisData.match(/Registrar:\s*(.+)/i)?.[1] || "-";
      const created = whoisData.match(/Creation Date:\s*(.+)/i)?.[1] || "-";
      const expires = whoisData.match(/Expir.*Date:\s*(.+)/i)?.[1] || "-";
      const nameservers =
        whoisData
          .match(/Name Server:\s*(.+)/gi)
          ?.slice(0, 2)
          .map((ns) => ns.split(":")[1]?.trim()) || [];

      text += `╭┈┈⬡「 📄 *WHOIS* 」\n`;
      text += `┃ 🏢 Registrar: ${registrar.slice(0, 35)}\n`;
      text += `┃ 📅 Created: ${created.slice(0, 20)}\n`;
      text += `┃ ⏰ Expires: ${expires.slice(0, 20)}\n`;
      if (nameservers.length > 0)
        text += `┃ 🌐 NS: ${nameservers.join(", ")}\n`;
      text += `╰┈┈┈┈┈┈┈⬡`;
    }

    await m.react?.("✅");
    await m.reply(text);
  } catch (e) {
    await m.react?.("☢");
    m.reply(`❌ Terjadi kesalahan: ${e.message || e}`);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
