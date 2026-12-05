// plugins/owner/update.js — pembaruan bot yang aman.
//
// Beda dengan versi lama (execSync + `git pull` + ganti remote ke repo orang lain):
//  - Hanya OWNER NYATA (handler.rowner). Bukan semua user.
//  - Tidak memakai shell: semua lewat execFile dengan argumen tetap, input user tidak pernah ikut.
//  - Remote TIDAK diganti. Memakai `origin` dan branch yang sedang aktif.
//  - Dua langkah: `.update` menampilkan pratinjau (commit + berkas sensitif) dan kode sekali pakai,
//    `.update <kode>` baru menerapkannya. Kode berlaku 60 dtk, terikat ke pengirim, dan dicek ulang
//    bahwa HEAD/target tidak berubah di antara dua langkah.
//  - Hanya fast-forward (`--ff-only`), tidak mau jika ada perubahan lokal di berkas ter-track.
//  - Setelah update menjalankan `node test.js`; bila gagal, otomatis dikembalikan ke commit sebelumnya.
//  - Opsional UPDATE_REQUIRE_SIGNED=1: hanya terima commit bertanda tangan (git verify-commit).
//  - Tidak menjalankan `npm install` dan tidak restart sendiri: owner yang memutuskan.

const { execFile } = require('child_process')
const { promisify } = require('util')
const crypto = require('crypto')
const run = promisify(execFile)

const CONFIRM_TTL = 60 * 1000
const GIT_TIMEOUT = 60 * 1000
const TEST_TIMEOUT = 180 * 1000
const MAX_OUT = 1500
const SENSITIVE = /^(package(-lock)?\.json|install\.sh|Dockerfile|config(\.local)?\.js|scripts\/|plugins\/owner\/|lib\/(permission|plugin-compat)\.js)/

let pending = null // { code, sender, head, target, expires }
let busy = false

const scrub = s => String(s).replace(/\/\/[^@\s/]+@/g, '//***@') // jangan bocorkan token di URL remote
const clip = s => { s = scrub(s); return s.length > MAX_OUT ? s.slice(0, MAX_OUT) + '\n…(dipotong)' : s }
const git = (cwd, ...args) => run('git', args, { cwd, timeout: GIT_TIMEOUT, maxBuffer: 4 * 1024 * 1024 }).then(r => r.stdout.trim())
const short = sha => String(sha).slice(0, 7)

async function preview(root, m) {
  const branch = await git(root, 'rev-parse', '--abbrev-ref', 'HEAD')
  if (branch === 'HEAD') throw new Error('Repo dalam keadaan detached HEAD, update dibatalkan.')
  const dirty = await git(root, 'status', '--porcelain', '--untracked-files=no')
  if (dirty) throw new Error('Ada perubahan lokal yang belum di-commit. Commit atau stash dulu:\n' + dirty)

  await git(root, 'fetch', '--quiet', 'origin', branch)
  const head = await git(root, 'rev-parse', 'HEAD')
  const target = await git(root, 'rev-parse', 'FETCH_HEAD')
  if (head === target) return m.reply('Sudah versi terbaru (' + short(head) + ').')

  const canFF = await git(root, 'merge-base', '--is-ancestor', head, target).then(() => true, () => false)
  if (!canFF) throw new Error('Riwayat remote tidak bisa di-fast-forward (sudah menyimpang dari lokal). Selesaikan manual.')

  const log = await git(root, 'log', '--oneline', '--max-count=10', `${head}..${target}`)
  const files = (await git(root, 'diff', '--name-only', head, target)).split('\n').filter(Boolean)
  const sensitive = files.filter(f => SENSITIVE.test(f))

  const code = crypto.randomBytes(3).toString('hex')
  pending = { code, sender: m.sender, head, target, expires: Date.now() + CONFIRM_TTL }

  let msg = `Update tersedia di *${branch}*: ${short(head)} → ${short(target)}\n${files.length} berkas berubah\n\n${log}`
  if (sensitive.length) msg += `\n\n⚠️ Berkas sensitif ikut berubah:\n${sensitive.slice(0, 12).join('\n')}\nTinjau diff-nya dulu sebelum lanjut.`
  msg += `\n\nUntuk menerapkan (berlaku 60 detik): *.update ${code}*`
  return m.reply(clip(msg))
}

async function apply(root, m, code) {
  const p = pending
  if (!p || Date.now() > p.expires) {
    pending = null
    throw new Error('Tidak ada update yang menunggu, atau kodenya kedaluwarsa. Jalankan .update lagi.')
  }
  const a = Buffer.from(p.code)
  const b = Buffer.from(String(code))
  if (p.sender !== m.sender || a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('Kode salah.')
  pending = null // sekali pakai

  const { head, target } = p
  if ((await git(root, 'rev-parse', 'HEAD')) !== head) throw new Error('HEAD berubah sejak pratinjau. Ulangi .update.')

  if (process.env.UPDATE_REQUIRE_SIGNED === '1') {
    await git(root, 'verify-commit', target).catch(() => { throw new Error('Commit target tidak bertanda tangan yang valid. Dibatalkan.') })
  }

  const files = (await git(root, 'diff', '--name-only', head, target)).split('\n').filter(Boolean)
  await git(root, 'merge', '--ff-only', target)

  try {
    await run(process.execPath, ['test.js'], { cwd: root, timeout: TEST_TIMEOUT, maxBuffer: 8 * 1024 * 1024 })
  } catch (e) {
    await git(root, 'reset', '--hard', head) // aman: worktree sudah dipastikan bersih sebelum merge
    throw new Error(`Pemeriksaan sintaks gagal setelah update; dikembalikan ke ${short(head)}.\n` + (e.stderr || e.stdout || e.message))
  }

  let msg = `Update diterapkan: ${short(head)} → ${short(target)} (${files.length} berkas).`
  if (files.some(f => /^package(-lock)?\.json$/.test(f))) msg += '\nDependensi berubah: jalankan `npm install` secara manual di server.'
  msg += '\nRestart bot supaya perubahan aktif.'
  return m.reply(msg)
}

let handler = async (m, { conn, args }) => {
  if (global.conn.user.jid !== conn.user.jid) return // hanya bot utama, bukan jadibot
  if (busy) return m.reply('Update lain sedang berjalan.')
  busy = true
  try {
    const root = await git(__dirname, 'rev-parse', '--show-toplevel')
    if (args[0]) await apply(root, m, args[0])
    else await preview(root, m)
  } catch (e) {
    await m.reply(clip(e.stderr || e.message || e))
  } finally {
    busy = false
  }
}

handler.help = ['update']
handler.tags = ['host']
handler.command = /^update$/i
handler.rowner = true // WAJIB: hanya nomor owner di config

module.exports = handler
