// tests/crypto-alias-xno.test.js
// Alias ticker XNO -> id CoinGecko 'nano' pada perintah harga kripto.
// Dijalankan: node --test tests/crypto-alias-xno.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const axios = require('axios')

test('.crypto xno meminta id CoinGecko "nano" (sama seperti btc -> bitcoin)', async () => {
  const asked = []
  const realGet = axios.get
  axios.get = async (url, opts) => {
    asked.push(opts.params.ids)
    return { data: { [opts.params.ids]: { idr: 4000, usd: 0.25, usd_24h_change: 1.5 } } }
  }
  try {
    const handler = require('../plugins/tools/crypto.js')
    const replies = []
    const m = { reply: async (t) => replies.push(t) }
    await handler(m, { args: ['XNO'], usedPrefix: '.' })
    await handler(m, { args: ['btc'], usedPrefix: '.' })
    assert.deepEqual(asked, ['nano', 'bitcoin'])
    assert.match(replies[0], /\*NANO\*/)
  } finally {
    axios.get = realGet
  }
})

test('alias xno ada di semua peta koin (crypto, cryptoalert, hargakripto, zcrypto)', () => {
  const fs = require('fs')
  const path = require('path')
  for (const f of ['plugins/tools/crypto.js', 'plugins/tools/cryptoalert.js', 'plugins/search/kripto.js', 'plugins/search/zelInfo.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8')
    assert.match(src, /ltc: 'litecoin', xno: 'nano'/, f)
  }
})
