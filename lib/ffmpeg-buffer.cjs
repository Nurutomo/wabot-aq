// [Stage 16 Batch B 2026-11-29] lib/ffmpeg-buffer.cjs — Port HITOSHIMD-V4
// library/converter.js (MIT), hanya fungsi ffmpeg(buffer, args, ext, ext2):
// jalankan ffmpeg sistem (spawn) buffer -> buffer via file tmp di os.tmpdir().
// Dipakai .bratgif (mp4 -> webp animasi). Tanpa fluent-ffmpeg, tanpa dependensi baru.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')

function ffmpeg(buffer, args = [], ext = '', ext2 = '') {
  return new Promise(async (resolve, reject) => {
    try {
      const tmpDir = os.tmpdir()
      const tmp = path.join(tmpDir, `wabot-ffmpeg-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext || 'tmp'}`)
      const out = `${tmp}.${ext2 || 'tmp'}`
      await fs.promises.writeFile(tmp, buffer)
      const proc = spawn('ffmpeg', ['-y', '-i', tmp, ...args, out])
      proc.on('error', (err) => {
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch {}
        try { if (fs.existsSync(out)) fs.unlinkSync(out) } catch {}
        reject(err)
      })
      proc.on('close', async (code) => {
        try {
          if (fs.existsSync(tmp)) await fs.promises.unlink(tmp)
          if (code !== 0) {
            if (fs.existsSync(out)) await fs.promises.unlink(out)
            return reject(new Error(`FFmpeg exited with code ${code}`))
          }
          const res = await fs.promises.readFile(out)
          if (fs.existsSync(out)) await fs.promises.unlink(out)
          resolve(res)
        } catch (e) {
          reject(e)
        }
      })
    } catch (e) {
      reject(e)
    }
  })
}

module.exports = { ffmpeg }
