// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/main/meldapay.js -> plugins/main/meldapay.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Fase 6 OTHERS+RTXZY 2026-11-29] Adaptasi richbot plugins/main/meldapay.js (ISC).
// - Format richbot {config, handler} + handler(m, {sock}) DITULIS ULANG ke handler
//   wabot-aq: handler(m, {conn, command, args, usedPrefix}); m.command/m.args/
//   m.prefix (bentuk richbot) TIDAK ADA di dispatcher target -> pakai ctx.
//   getDatabase()/config richbot TIDAK ADA di target -> diganti global.db target.
// - TRIM (keputusan koordinator): `buysewa` + `buypremium` DINONAKTIFKAN —
//   keduanya membalas info harga + "hubungi owner". Alasan trim: beli otomatis
//   butuh MELDAPAY_API_KEY (env) yang belum disetel; tanpa key, createInvoice
//   gagal. HARGA SUDAH DITETAPKAN user 2026-11-29 ~21:44 WIB: sewa 30 hari
//   Rp 10.000, premium 30 hari Rp 10.000 (lihat RENTALS/PREMIUM di bawah).
//   Command aktif: meldapay, cekpay, cekbayar.
// - Aktivasi cekpay dipetakan ke store target:
//   * premium -> global.prems (satu-satunya jalur premium target, sama seperti
//     plugins/owner/addprem.js; memory-only, hilang saat restart).
//   * sewa -> global.db.data.chats[groupId].expired (ms; dibaca
//     plugins/group/expired.js + scheduler addsewa.js). Permanen (days=0)
//     dipetakan ke now + 100 tahun karena target tidak punya nilai "permanen"
//     (expired<=0 artinya "tidak ada sewa").
// - Grup: groupGetInviteInfo/groupAcceptInvite lewat raw socket (conn.sock),
//   mengikuti pola plugins/owner/addsewa.js. QRIS via raw sock sendMessage.
// - Storage pesanan: process.cwd()/storage/meldapay-orders.json — cwd bot
//   /root/wabot (WorkingDirectory systemd), jadi di dalam tree bot; tulis
//   atomik via .tmp + mode 0600 dipertahankan.
// - Endpoint meldapay.com LIVE saat verifikasi (status dummy -> 404 JSON
//   invoice-tidak-ditemukan, bukan 401; MELDAPAY_API_KEY dari env diterima).
const fs = require('node:fs')
const path = require('node:path')

// HARGA (keputusan user 2026-11-29 ~21:44 WIB): sewa 30 hari Rp 10.000,
// premium 30 hari Rp 10.000. Durasi lain masih harga sumber (richbot).
const RENTALS = [
  { days: 7, amount: 5000, label: "Sewa 7 hari" },
  { days: 15, amount: 10000, label: "Sewa 15 hari" },
  { days: 30, amount: 10000, label: "Sewa 30 hari" },
  { days: 60, amount: 25000, label: "Sewa 60 hari" },
  { days: 0, amount: 45000, label: "Sewa permanen" },
];
const PREMIUM = [
  { days: 15, amount: 5000, label: "Premium 15 hari" },
  { days: 30, amount: 10000, label: "Premium 30 hari" },
  { days: 0, amount: 25000, label: "Premium permanen" },
];
const ORDER_FILE = path.resolve(process.cwd(), "storage/meldapay-orders.json");
const PERMANENT_MS = 100 * 365 * 86400000; // "permanen" -> now + 100 tahun (target tak punya nilai permanen)

function readOrders() {
  try { return JSON.parse(fs.readFileSync(ORDER_FILE, "utf8")); }
  catch { return {}; }
}
function writeOrders(data) {
  fs.mkdirSync(path.dirname(ORDER_FILE), { recursive: true });
  const tmp = ORDER_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, ORDER_FILE);
}
function senderNumber(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}
function jidFromNumber(number) {
  let n = String(number || "").replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n + "@s.whatsapp.net";
}
function parseGroupInput(input) {
  const match = String(input || "").match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
  return match?.[1] || null;
}
function apiKey() { return process.env.MELDAPAY_API_KEY || ""; }
async function createInvoice(amount) {
  const key = apiKey();
  if (!key) throw new Error("MELDAPAY_API_KEY belum disetel di environment.");
  const url = new URL("https://meldapay.com/api/invoice");
  url.search = new URLSearchParams({ apikey: key, amount: String(amount) });
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Meldapay HTTP ${response.status}`);
  const data = await response.json();
  if (!data?.success || !data.invoice_id || Number(data.amount) !== amount)
    throw new Error("Respons pembuatan invoice Meldapay tidak valid.");
  return data;
}
async function getInvoice(invoiceId) {
  const key = apiKey();
  if (!key) throw new Error("MELDAPAY_API_KEY belum disetel di environment.");
  const url = new URL("https://meldapay.com/api/invoice/status");
  url.search = new URLSearchParams({ apikey: key, invoice_id: invoiceId });
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Meldapay HTTP ${response.status}`);
  return response.json();
}
async function activate(order, sock) {
  if (order.type === "premium") {
    const number = senderNumber(order.buyer);
    if (!Array.isArray(global.prems)) global.prems = [];
    if (!global.prems.includes(number)) global.prems.push(number);
    return "Premium aktif untuk nomor WhatsApp pembeli. (Tersimpan di memori seperti .addprem; hilang saat bot restart.)";
  }
  const chats = (global.db && global.db.data && global.db.data.chats) || {};
  const groupId = order.groupId;
  const chat = (chats[groupId] ||= {});
  const now = Date.now();
  const isLifetime = order.days === 0;
  const base = chat.expired > now ? chat.expired : now;
  chat.expired = isLifetime ? now + PERMANENT_MS : base + order.days * 86400000;
  let joinNote = "Grup terdaftar; pastikan bot sudah ditambahkan ke grup.";
  if (order.inviteCode) {
    try {
      const result = await sock.groupAcceptInvite(order.inviteCode);
      if (result) joinNote = "Bot berhasil mencoba bergabung ke grup.";
    } catch (e) { joinNote = "Sewa aktif, tetapi bot gagal auto-join. Tambahkan bot ke grup secara manual."; }
  }
  return joinNote;
}

const TRIMMED_REPLY = "Sewa bot Rp10.000/bulan (30 hari) • Premium Rp10.000/bulan (30 hari). Pembelian otomatis belum aktif — hubungi owner untuk beli.";

let handler = async (m, { conn, command, args, usedPrefix }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ckby': 'cekbayar', 'meld': 'meldapay' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || "").toLowerCase();
  const prefix = usedPrefix || ".";
  const sock = (conn && conn.sock) || conn;
  if (cmd === "meldapay") {
    return m.reply(
      "💳 *Meldapay*\n\n" +
      `Cek status pembayaran: ${prefix}cekpay <invoice_id>\n` +
      `(alias: ${prefix}cekbayar <invoice_id>)\n\n` +
      `Pembelian paket baru: ${TRIMMED_REPLY}`
    );
  }
  if (cmd === "buysewa" || cmd === "buypremium") {
    // Dijaga: command ini tidak ada di handler.command (trim), cabang ini
    // hanya pengaman bila dispatcher memanggilnya lewat alias lain.
    return m.reply(TRIMMED_REPLY);
  }
  if (cmd === "cekpay" || cmd === "cekbayar") {
    const invoiceId = String((args && args[0]) || "").trim();
    if (!invoiceId) return m.reply(`Masukkan ID invoice: ${prefix}cekpay <invoice_id>`);
    const orders = readOrders();
    const order = orders[invoiceId];
    if (!order || order.buyer !== m.sender) return m.reply("Invoice tidak ditemukan untuk akun ini.");
    if (order.activatedAt) return m.reply("Invoice ini sudah dibayar dan paket telah diproses.");
    if (order.status !== "paid") {
      const status = await getInvoice(invoiceId);
      if (status.invoice_id !== invoiceId || Number(status.amount) !== order.amount)
        return m.reply("Data invoice dari gateway tidak cocok. Aktivasi dibatalkan; hubungi owner.");
      if (status.status !== "paid") {
        if (["expired", "cancelled"].includes(status.status)) { order.status = status.status; writeOrders(orders); }
        return m.reply(`Status pembayaran: *${status.status || "unknown"}*. Jika sudah membayar, coba cek lagi sebentar.`);
      }
      order.status = "paid";
      order.paidAt = Date.now();
      writeOrders(orders);
    }
    try {
      const result = await activate(order, sock);
      order.activatedAt = Date.now(); order.activationNote = result;
      writeOrders(orders);
      return m.reply(`✅ Pembayaran terverifikasi dan paket aktif.\n${result}`);
    } catch (e) {
      return m.reply("Pembayaran terverifikasi, tetapi aktivasi mengalami kendala. Simpan ID invoice dan hubungi owner: " + invoiceId);
    }
  }
};

handler.help = ["meldapay", "cekpay <invoice_id>"];
handler.tags = ["main"];
handler.command = ["meldapay", "cekpay", "cekbayar", "meld", "ckby"];
module.exports = handler