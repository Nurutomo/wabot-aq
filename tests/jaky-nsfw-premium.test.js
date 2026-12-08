/**
 * Tes mock keputusan premium Jaky (2026-11-30) bagian C: NSFW premium.
 *
 * Aturan lama 2026-11-29 ditegaskan lagi: premium HANYA untuk konten NSFW.
 * Semua plugin di plugins/nsfw/ harus punya handler.premium = true.
 * File yang hanya menyebut kata "nsfw" (label kategori di search/cmd.js,
 * filter konten di tools/subreddit.js) bukan plugin NSFW dan tidak diubah.
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const NSFW_DIR = path.join(__dirname, '..', 'plugins', 'nsfw')

test('semua plugin NSFW lokal: require OK + handler.premium === true + tag nsfw', () => {
  const files = fs.readdirSync(NSFW_DIR)
    .filter((f) => f.endsWith('.js') && !f.includes('.bak'))
    .sort()
  // Yang diketahui saat audit 2026-11-30: pornhub, videobkp, xnxx.
  // 2026-12-04: nsfw.js ditambahkan (rewrite rara-aiB2-nsfw, premium, tag nsfw).
  assert.deepEqual(files, ['nsfw.js', 'pornhub.js', 'videobkp.js', 'xnxx.js'])
  for (const file of files) {
    const handler = require(path.join(NSFW_DIR, file))
    assert.equal(typeof handler, 'function', `${file}: handler harus function`)
    assert.equal(handler.premium, true, `${file}: handler.premium harus true`)
    assert.ok(Array.isArray(handler.tags) && handler.tags.includes('nsfw'), `${file}: tags harus nsfw`)
    assert.ok(
      handler.command instanceof RegExp || (Array.isArray(handler.command) && handler.command.length > 0),
      `${file}: command harus regex atau array`
    )
  }
})

test('file yang hanya menyebut nsfw bukan plugin NSFW (tidak dijadikan premium)', () => {
  for (const rel of ['plugins/search/cmd.js', 'plugins/tools/subreddit.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')
    assert.ok(!/handler\.tags\s*=\s*\[[^\]]*'nsfw'/.test(src), `${rel}: tidak boleh bertag nsfw`)
    assert.ok(!/handler\.premium\s*=\s*true/.test(src), `${rel}: tidak boleh premium`)
  }
})
