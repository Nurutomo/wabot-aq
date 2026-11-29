// Stage 5 Batch C #129 — boost: longgarkan memori (adaptasi ShiraoriBOT-V3 boostjs.js, MIT)
// SUBSET AMAN dari sumber. Yang DIBUANG:
//  - Hapus folder tmp (rmSync rekursif): path tmp sumber (plugins/../tmp)
//    di target menunjuk /root/wabot/tmp yang berisi audit-sources — menghapusnya
//    akan menghancurkan data audit. Tidak ada tmp aman yang setara di target.
//  - Purge require.cache plugin: berisiko melepas modul yang masih dipakai loader.
// Yang dipertahankan: bersihkan processedMsgs, msgqueque, trim cache pesan chat,
// flush DB, GC bila tersedia. Gate: handler.rowner (sumber owner).
let handler = async (m) => {
    const toMB = b => (b / 1024 / 1024).toFixed(1)
    const before = process.memoryUsage()
    const log = []

    try {
        let pmCount = 0
        if (global._processedMsgs instanceof Set) { pmCount = global._processedMsgs.size; global._processedMsgs.clear() }
        if (global._processedMessages instanceof Set) { pmCount += global._processedMessages.size; global._processedMessages.clear() }
        log.push(`✅ processedMsgs: ${pmCount} entri dibersihkan`)
    } catch (e) { log.push('❌ processedMsgs: ' + e.message) }

    try {
        const c = global.conn
        if (Array.isArray(c && c.msgqueque) && c.msgqueque.length > 0) {
            const len = c.msgqueque.length
            c.msgqueque = []
            log.push(`✅ msgqueque: ${len} item stuck dihapus`)
        } else {
            log.push('✅ msgqueque: bersih')
        }
    } catch (e) { log.push('❌ msgqueque: ' + e.message) }

    try {
        let clearedChats = 0, totalMsgs = 0
        const chats = global.conn && global.conn.chats
        const entries = chats
            ? (typeof chats.entries === 'function' ? [...chats.entries()] : Object.entries(chats))
            : []
        for (const [, chat] of entries) {
            if (!chat || !chat.messages) continue
            const msgEntries = Object.entries(chat.messages)
            totalMsgs += msgEntries.length
            if (msgEntries.length > 3) {
                chat.messages = Object.fromEntries(msgEntries.slice(-3))
                clearedChats++
            }
        }
        log.push(`✅ Chat cache: ${totalMsgs} msg, ${clearedChats} chat ditrimming`)
    } catch (e) { log.push('❌ Chat cache: ' + e.message) }

    try {
        if (typeof global.db?.write === 'function') {
            await global.db.write()
            log.push('✅ DB di-flush ke disk (write)')
        }
    } catch (e) { log.push('❌ DB flush: ' + e.message) }

    try {
        if (typeof global.gc === 'function') {
            global.gc()
            log.push('✅ Garbage Collection dijalankan (expose-gc aktif)')
        } else {
            let hint = new Array(100000).fill(null)
            hint = null
            log.push('⚠️ GC: --expose-gc tidak aktif, pakai GC hint')
            log.push('   💡 Tambah di start script: node --expose-gc main.js')
        }
    } catch (e) { log.push('❌ GC: ' + e.message) }

    await new Promise(r => setTimeout(r, 300))
    const after = process.memoryUsage()
    const heapDiff = before.heapUsed - after.heapUsed
    const savedMB = (heapDiff / 1024 / 1024).toFixed(1)
    const savedLabel = heapDiff >= 0 ? `📉 -${savedMB} MB` : `📈 +${Math.abs(savedMB)} MB`
    const uptime = process.uptime()
    const h = Math.floor(uptime / 3600)
    const min = Math.floor((uptime % 3600) / 60)
    const s = Math.floor(uptime % 60)

    return m.reply(
        `⚡ *BOOST SELESAI!*\n\n` +
        `${log.join('\n')}\n\n` +
        `╭─── 📊 *MEMORY*\n` +
        `│  Sebelum  : ${toMB(before.heapUsed)} MB\n` +
        `│  Sesudah  : ${toMB(after.heapUsed)} MB\n` +
        `│  Heap     : ${savedLabel}\n` +
        `│  RSS      : ${toMB(after.rss)} MB\n` +
        `│  External : ${toMB(after.external)} MB\n` +
        `╰─────────────────\n\n` +
        `╭─── ⏱️ *UPTIME*\n` +
        `│  ${h}j ${min}m ${s}d\n` +
        `╰─────────────────`
    )
}

handler.help = ['boost']
handler.tags = ['owner']
handler.command = /^boost$/i
handler.rowner = true

module.exports = handler
