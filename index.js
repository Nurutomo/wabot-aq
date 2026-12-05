console.log('Starting...')
let { spawn } = require('child_process')
let path = require('path')
let fs = require('fs')
// [Audit 2026-12-05] config.js TIDAK di-track git (berisi nomor owner + key
// lokal). Clone baru: berkas ini dibuat dari template, lalu wizard mengisi
// nomor owner/bot pada start pertama (lib/setup-wizard isFirstRun).
{
  const configPath = path.join(__dirname, 'config.js')
  const contoh = path.join(__dirname, '.example.config.js')
  if (!fs.existsSync(configPath)) {
    if (fs.existsSync(contoh)) {
      fs.copyFileSync(contoh, configPath)
      console.log('[setup] config.js belum ada — dibuat dari .example.config.js')
    } else {
      console.error('[setup] config.js dan .example.config.js tidak ada — bot tidak bisa start.')
    }
  }
}
let package = require('./package.json')
const { createRestartPolicy } = require('./lib/restart-policy')
const CFonts  = require('cfonts')
CFonts.say('Lightweight\nWhatsApp Bot', {
  font: 'chrome',
  align: 'center',
  gradient: ['red', 'magenta']
})
CFonts.say(`'${package.name}' By @${package.author.name || package.author}`, {
  font: 'console',
  align: 'center',
  gradient: ['red', 'magenta']
})

// Restart otomatis setelah crash dengan backoff eksponensial + batas.
// maxAttempts 5: 5 crash berurutan hampir pasti kerusakan persisten, bukan
// gangguan sesaat — supervisor berhenti mencoba supaya tidak loop selamanya.
// baseDelayMs 1000 -> 1, 2, 4, 8, 16 detik; maxDelayMs 60000 mentok 60 detik.
// stableMs 60000: child hidup 60 detik tanpa crash dianggap sehat, counter reset.
const restartPolicy = createRestartPolicy({
  maxAttempts: 5,
  baseDelayMs: 1000,
  maxDelayMs: 60000,
  stableMs: 60000
})

var isRunning = false
/**
 * Start a js file
 * @param {String} file `path/to/file`
 */
function start(file) {
  if (isRunning) return
  isRunning = true
  let args = [path.join(__dirname, file), ...process.argv.slice(2)]
  CFonts.say([process.argv[0], ...args].join(' '), {
    font: 'console',
    align: 'center',
    gradient: ['red', 'magenta']
  })
  let p = spawn(process.argv[0], args, {
    stdio: ['inherit', 'inherit', 'inherit', 'ipc']
  })
  restartPolicy.recordStart()
  p.on('message', data => {
    console.log('[RECEIVED]', data)
    switch (data) {
      case 'reset':
        p.kill()
        isRunning = false
        restartPolicy.reset()
        start.apply(this, arguments)
        break
      case 'uptime':
        p.send(process.uptime())
        break
    }
  })
  p.on('exit', code => {
    isRunning = false
    console.error('Exited with code:', code)
    const decision = restartPolicy.recordExit(code)
    if (!decision.shouldRestart) {
      if (decision.reason === 'clean-exit') {
        console.log('[SUPERVISOR] Child exited cleanly (code 0), not restarting.')
      } else if (decision.reason === 'max-attempts') {
        console.error(`[SUPERVISOR] Giving up: ${decision.attempt - 1} consecutive crashes reached the limit. Not restarting — manual intervention needed.`)
      }
      return
    }
    console.error(`[SUPERVISOR] Child crashed (attempt ${decision.attempt}). Restarting in ${decision.delayMs}ms...`)
    setTimeout(() => start(file), decision.delayMs)
  })
  // console.log(p)
}

start('main.js')
