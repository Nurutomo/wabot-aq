// [Stage 14 Batch E 2026-11-29] Shim minimal pengganti orbit-lid.js sumber.
// Sumber memakai cache LID persisten (database/lid-cache.json) + jidDecode;
// versi ini hanya memetakan LID dari daftar peserta grup yang diteruskan
// (target sudah menormalkan sender ke nomor telepon, jadi ini hampir selalu
// no-op) dan TIDAK menulis file apa pun. Hanya resolveAnyLidToJid yang
// dipakai done.js + orbit-daily-limit.js.
export function isLid(jid) {
  return String(jid || '').endsWith('@lid')
}

export function lidToJid(jid) {
  return String(jid || '').replace(/@lid$/, '@s.whatsapp.net')
}

export function resolveAnyLidToJid(jid, participants = []) {
  if (!jid) return jid
  const raw = String(jid)
  if (!raw.endsWith('@lid')) return raw
  const num = raw.replace(/@lid$/, '')
  for (const p of participants || []) {
    const pLid = String(p.lid || (p.id && p.id.endsWith('@lid') ? p.id : '') || '')
    const pJid = p.jid || p.phoneNumber || (p.id && !p.id.endsWith('@lid') ? p.id : '')
    if (pLid && (pLid === raw || pLid.replace(/@lid$/, '') === num) && pJid) return pJid
  }
  return raw.replace(/@lid$/, '@s.whatsapp.net')
}
