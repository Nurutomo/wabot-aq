/**
 * Shim `../lib/simple.js` (RTXZY-MD) -> bot ini.
 *
 * Plugin RTXZY mengimpor namespace ini (`import * as zapo`) atau `{ proto }`.
 * Isinya dipetakan ke yang setara di bot ini:
 * - `smsg` dkk. dari `lib/simple.js` bot (re-export `lib/wa/normalize.js`)
 * - `MessageType` dari `lib/wa/message-type.js` (shim Baileys 3.x bot)
 * - `proto`, `DisconnectReason`, `WAMessageStubType`, `Browsers` dari paket
 *   `baileys` 7.x yang dipakai bot
 * - helper JID: nama di zapo-js (`isGroupJid`, `toUserJid`, ...) dipetakan ke
 *   nama Baileys 7 (`isJidGroup`, `jidNormalizedUser`, ...); yang tidak ada
 *   di Baileys (`isLidJid`, `isUserJid`) diimplementasikan dari bentuk JID.
 * - `makeInMemoryStore` / `makeCacheableSignalKeyStore` hanya stub pasif
 *   (dipakai di luar plugin; tidak ada plugin yang memanggilnya).
 *
 * Impor CJS dari ESM: pakai default import lalu destructure, supaya tidak
 * bergantung pada pendeteksi named-export (cjs-module-lexer). Pengecualian:
 * paket `baileys` sendiri adalah ESM (`"type": "module"`), jadi diimpor
 * sebagai namespace (`import * as baileys`) — default import-nya kosong.
 */
import * as baileys from 'baileys'
import botSimple from '../../lib/simple.js'
import botMessageType from '../../lib/wa/message-type.js'

const { smsg, unwrapMessage, extractText, toLegacyMessage } = botSimple
const { MessageType: BotMessageType } = botMessageType

export const S_WHATSAPP_NET = 's.whatsapp.net'
export const WA_DEFAULT_EPHEMERAL = 7 * 24 * 60 * 60

export const proto = baileys.proto
export const DisconnectReason = baileys.DisconnectReason
export const Browsers = baileys.Browsers || {}
export const WA_BROWSERS = Browsers
export const WA_DISCONNECT_REASONS = DisconnectReason
export const WAMessageStubType = baileys.WAMessageStubType || {}

// Bentuk MessageType RTXZY sama dengan shim Baileys 3.x bot (nama field protobuf).
export const MessageType = {
  ...BotMessageType,
  contactsArray: 'contactsArrayMessage',
  product: 'productMessage',
  order: 'orderMessage',
  react: 'reactionMessage',
  edit: 'protocolMessage',
}

export const isGroupJid = baileys.isJidGroup
export const isNewsletterJid = baileys.isJidNewsletter
export const isLidJid = (jid) => typeof jid === 'string' && jid.endsWith('@lid')
export const isUserJid = (jid) => {
  if (typeof jid !== 'string') return false
  if (typeof baileys.jidDecode === 'function') {
    try {
      const d = baileys.jidDecode(jid)
      return !!d && d.server === 's.whatsapp.net'
    } catch { /* jatuh ke cek akhiran */ }
  }
  return jid.endsWith('@s.whatsapp.net')
}
export const toUserJid = baileys.jidNormalizedUser
export const normalizeRecipientJid = baileys.jidNormalizedUser
export const splitJid = (jid) => {
  if (typeof baileys.jidDecode === 'function') {
    try {
      const d = baileys.jidDecode(jid)
      if (d) return [d.user, d.server]
    } catch { /* jatuh ke split manual */ }
  }
  const at = String(jid || '').indexOf('@')
  return at === -1 ? [String(jid || ''), ''] : [String(jid).slice(0, at), String(jid).slice(at + 1)]
}

export const makeInMemoryStore = () => ({ bindFromEventBus() { }, bindToEventEmitter() { }, toJSON() { return {} }, fromJSON() { } })
export const makeCacheableSignalKeyStore = (keys) => keys

export function createWebMessageInfo(obj) {
  if (!obj) return obj
  try {
    if (proto && proto.WebMessageInfo && typeof proto.WebMessageInfo.fromObject === 'function') {
      return proto.WebMessageInfo.fromObject(obj)
    }
  } catch { /* jatuh ke objek mentah */ }
  return { ...obj }
}

export { smsg, unwrapMessage, extractText, toLegacyMessage }
