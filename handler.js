let util = require('util')
let simple = require('./lib/simple')
let { MessageType } = require('./lib/wa/message-type')
let { resolveRoles, checkAccess } = require('./lib/permission')
let { createCooldown } = require('./lib/cooldown')
let { findParticipant, isAdminParticipant } = require('./lib/wa/jid')
let {
  createSettings,
  isFeatureEnabled,
  resolvePrefix,
  resolveLanguage,
  failMessage,
} = require('./lib/group-settings')

// Cooldown per perintah; direset saat handler dimuat ulang.
const cooldown = createCooldown()

const isNumber = x => typeof x === 'number' && !isNaN(x)
const delay = ms => isNumber(ms) && new Promise(resolve => setTimeout(resolve, ms))
module.exports = {
  async handler(chatUpdate) {
    // console.log(chatUpdate)
    if (!chatUpdate.hasNewMessage) return
    if (!chatUpdate.messages && !chatUpdate.count) return
    let m = chatUpdate.messages.all()[0]
    try {
      simple.smsg(this, m)
      // Debug per-plugin: simpan JID bot (malas) untuk masking nomor bot.
      try { if (this.user) require('./lib/plugin-debug').setBotJid(this.user.jid) } catch {}
      // Rekam pesan view-once (media) agar .rvo bisa membukanya — kutipan
      // WhatsApp tidak membawa medianya (lihat lib/viewonce-cache.js).
      try { require('./lib/viewonce-cache').record(m) } catch {}
      switch (m.mtype) {
        case MessageType.image:
        case MessageType.video:
        case MessageType.audio:
          if (!m.key.fromMe) await delay(1000)
          if (!m.msg.url) await this.updateMediaMessage(m)
          break
      }
      m.exp = 0
      m.limit = false
      try {
        let user = global.db.data.users[m.sender]
        if (typeof user !== 'object') global.db.data.users[m.sender] = {}
        if (user) {
          if (!isNumber(user.exp)) user.exp = 0
          if (!isNumber(user.limit)) user.limit = 10
          if (!isNumber(user.lastclaim)) user.lastclaim = 0
          if (!('registered' in user)) user.registered = false
          if (!user.registered) {
            if (!('name' in user)) user.name = this.getName(m.sender)
            if (!isNumber(user.age)) user.age = -1
            if (!isNumber(user.regTime)) user.regTime = -1
          }
          if (!isNumber(user.afk)) user.afk = -1
          if (!('afkReason' in user)) user.afkReason = ''
          if (!('banned' in user)) user.banned = false
          if (!isNumber(user.pc)) user.pc = 0
          if (!isNumber(user.level)) user.level = 0
          if (!user.role) user.role = 'Beginner'
          if (!('autolevelup' in user)) user.autolevelup = false
          if (!isNumber(user.money)) user.money = 0
          if (!isNumber(user.healt)) user.healt = 100
          if (!isNumber(user.potion)) user.potion = 0
          if (!isNumber(user.diamond)) user.diamond = 0
          if (!isNumber(user.common)) user.common = 0
          if (!isNumber(user.uncommon)) user.uncommon = 0
          if (!isNumber(user.mythic)) user.mythic = 0
          if (!isNumber(user.legendary)) user.legendary = 0
          if (!isNumber(user.pet)) user.pet = 0
          if (!isNumber(user.sampah)) user.sampah = 0
          if (!isNumber(user.armor)) user.armor = 0
          if (!isNumber(user.kucing)) user.kucing = 0
          if (!isNumber(user.kuda)) user.kuda = 0
          if (!isNumber(user.rubah)) user.rubah = 0
          if (!isNumber(user.anakkucing)) user.anakkucing = 0
          if (!isNumber(user.anakkuda)) user.anakkuda = 0
          if (!isNumber(user.anakrubah)) user.anakrubah = 0
          if (!isNumber(user.makananpet)) user.makananpet = 0
          if (!isNumber(user.kucinglastclaim)) user.kucinglastclaim = 0
          if (!isNumber(user.kudalastclaim)) user.kudalastclaim = 0
          if (!isNumber(user.rubahlastclaim)) user.rubahlastclaim = 0
          if (!isNumber(user.lastadventure)) user.lastadventure = 0
          if (!isNumber(user.lastweekly)) user.lastweekly = 0
          if (!isNumber(user.lastmonthly)) user.lastmonthly = 0
          if (!isNumber(user.warn)) user.warn = 0
        } else global.db.data.users[m.sender] = {
          exp: 0,
          limit: 10,
          lastclaim: 0,
          registered: false,
          name: this.getName(m.sender),
          age: -1,
          regTime: -1,
          afk: -1,
          afkReason: '',
          banned: false,
          pc: 0,
          level: 0,
          role: 'Beginner',
          autolevelup: false,
          money: 0,
          healt: 100,
          potion: 0,
          diamond: 0,
          common: 0,
          uncommon: 0,
          mythic: 0,
          legendary: 0,
          pet: 0,
          sampah: 0,
          armor: 0,
          kucing: 0,
          kuda: 0,
          rubah: 0,
          anakkucing: 0,
          anakkuda: 0,
          anakrubah: 0,
          makananpet: 0,
          kucinglastclaim: 0,
          kudalastclaim: 0,
          rubahlastclaim: 0,
          lastadventure: 0,
          lastweekly: 0,
          lastmonthly: 0,
          warn: 0,
        }

        let chat = global.db.data.chats[m.chat]
        if (typeof chat !== 'object') global.db.data.chats[m.chat] = {}
        if (chat) {
          if (!('isBanned' in chat)) chat.isBanned = false
          if (!('welcome' in chat)) chat.welcome = false
          if (!('detect' in chat)) chat.detect = false
          if (!('sWelcome' in chat)) chat.sWelcome = ''
          if (!('sBye' in chat)) chat.sBye = ''
          if (!('sPromote' in chat)) chat.sPromote = ''
          if (!('sDemote' in chat)) chat.sDemote = ''
          if (!('delete' in chat)) chat.delete = true
          if (!('antiLink' in chat)) chat.antiLink = false
          if (!('antiSticker' in chat)) chat.antiSticker = false
          if (!('getmsg' in chat)) chat.getmsg = false
          if (!('simi' in chat)) chat.simi = false
          if (!('viewonce' in chat)) chat.viewonce = false
        } else global.db.data.chats[m.chat] = {
          isBanned: false,
          welcome: false,
          detect: false,
          sWelcome: '',
          sBye: '',
          sPromote: '',
          sDemote: '',
          delete: true,
          antiLink: false,
          antiSticker: false,
          getmsg: false,
          simi: false,
          viewonce: false,
        }

        var setting = global.db.data.settings[this.user.jid]
        // Objek default harus juga ditugaskan ke `setting`, kalau tidak variabel
        // ini tetap undefined dan pemakaian di bawahnya melempar TypeError.
        if (typeof setting !== 'object' || setting === null) setting = global.db.data.settings[this.user.jid] = {}
        if (!('anticall' in setting)) setting.anticall = false
        if (!('autoread' in setting)) setting.autoread = false
        if (!('nyimak' in setting)) setting.nyimak = false
        if (!('restrict' in setting)) setting.restrict = false
        if (!('self' in setting)) setting.self = false
        if (!('pconly' in setting)) setting.pconly = false
        if (!('gconly' in setting)) setting.gconly = false
        if (!('jadibot' in setting)) setting.jadibot = false
      } catch (e) {
        console.error(e)
      }
      // Prefix, bahasa, dan saklar fitur per grup: dinormalkan sekali per pesan
      // lalu disimpan balik, jadi `chatSettings` dan `chat.settings` satu objek.
      let chat = global.db.data.chats[m.chat] || (global.db.data.chats[m.chat] = {})
      chat.settings = createSettings(chat.settings)
      let chatSettings = chat.settings
      if (setting.nyimak) return
      if (!m.fromMe && setting.self) return
      if (setting.pconly && m.chat.endsWith('g.us')) return
      if (setting.gconly && !m.chat.endsWith('g.us')) return
      if (typeof m.text !== 'string') m.text = ''
      for (let name in global.plugins) {
        let plugin = global.plugins[name]
        if (!plugin) continue
        if (plugin.disabled) continue
        if (plugin.feature && !isFeatureEnabled(chatSettings, plugin.feature)) continue
        if (!plugin.all) continue
        if (typeof plugin.all !== 'function') continue
        try {
          await plugin.all.call(this, m, chatUpdate)
        } catch (e) {
          if (typeof e === 'string') continue
          console.error(e)
        }
      }
      if (m.isBaileys) return
      m.exp += Math.ceil(Math.random() * 10)

      let usedPrefix
      let _user = global.db.data && global.db.data.users && global.db.data.users[m.sender]

      // Peran dihitung sekali per pesan: owner (config/bot/fromMe), staff, mods, premium.
      let roles = resolveRoles(m.sender, {
        owner: global.owner,
        staff: global.staff,
        mods: global.mods,
        prems: global.prems,
        user: _user,
        botJid: global.conn.user.jid,
        fromMe: m.fromMe,
      })
      let { isROwner, isOwner, isStaff, isMods, isPrems } = roles
      let antiSticker = (global.db.data.chats[m.chat] || {}).antiSticker
      let groupMetadata = m.isGroup ? this.chats.get(m.chat).metadata || await this.groupMetadata(m.chat) : {} || {}
      let participants = m.isGroup ? groupMetadata.participants : [] || []
      // Peserta dicari lewat helper JID: sebagian grup memakai alamat LID,
      // jadi `u.jid == m.sender` saja bisa tidak menemukan apa pun.
      let user = m.isGroup ? findParticipant(participants, m.sender) || {} : {}
      let bot = m.isGroup ? findParticipant(participants, this.user.jid) || {} : {}
      let isAdmin = user.isAdmin || user.isSuperAdmin || isAdminParticipant(user)
      let isBotAdmin = bot.isAdmin || bot.isSuperAdmin || isAdminParticipant(bot)
      let isBlocked = this.blocklist.map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter(v => v != this.user.jid).includes(m.sender) // Is User Blocked?
      for (let name in global.plugins) {
        let plugin = global.plugins[name]
        if (!plugin) continue
        if (plugin.disabled) continue
        if (plugin.feature && !isFeatureEnabled(chatSettings, plugin.feature)) continue
        if (!setting.restrict) if (plugin.tags && plugin.tags.includes('admin')) continue
        const str2Regex = str => str.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
        // Prefix bisa berbeda per grup; `multi` memakai prefix global.
        let _prefix = plugin.customPrefix ? plugin.customPrefix : m.isGroup ? resolvePrefix(chatSettings, conn.prefix || global.prefix) : conn.prefix ? conn.prefix : global.prefix
        let match = (_prefix instanceof RegExp ? // RegExp Mode?
          [[_prefix.exec(m.text), _prefix]] :
          Array.isArray(_prefix) ? // Array?
            _prefix.map(p => {
              let re = p instanceof RegExp ? // RegExp in Array?
                p :
                new RegExp(str2Regex(p))
              return [re.exec(m.text), re]
            }) :
            typeof _prefix === 'string' ? // String?
              [[new RegExp(str2Regex(_prefix)).exec(m.text), new RegExp(str2Regex(_prefix))]] :
              [[[], new RegExp]]
        ).find(p => p[1])
        if (typeof plugin.before === 'function') if (await plugin.before.call(this, m, {
          match,
          conn: this,
          participants,
          groupMetadata,
          user,
          bot,
          isROwner,
          isOwner,
          isAdmin,
          isBotAdmin,
          isPrems,
          isStaff,
          roles,
          antiSticker,
          chatUpdate,
          isBlocked,
        })) continue
        if (typeof plugin !== 'function') continue
        if ((usedPrefix = (match[0] || '')[0])) {
          let noPrefix = m.text.replace(usedPrefix, '')
          let [command, ...args] = noPrefix.trim().split` `.filter(v => v)
          args = args || []
          let _args = noPrefix.trim().split` `.slice(1)
          let text = _args.join` `
          command = (command || '').toLowerCase()
          let fail = plugin.fail || global.dfail // When failed
          let isAccept = plugin.command instanceof RegExp ? // RegExp Mode?
            plugin.command.test(command) :
            Array.isArray(plugin.command) ? // Array?
              plugin.command.some(cmd => cmd instanceof RegExp ? // RegExp in Array?
                cmd.test(command) :
                cmd === command
              ) :
              typeof plugin.command === 'string' ? // String?
                plugin.command === command :
                false

          if (!isAccept) continue
          m.plugin = name
          if (m.chat in global.db.data.chats || m.sender in global.db.data.users) {
            let chat = global.db.data.chats[m.chat]
            let user = global.db.data.users[m.sender]
            if (name != 'unbanchat.js' && chat && chat.isBanned) return // Except this
            if (name != 'unbanuser.js' && user && user.banned) return
          }
          // Pemeriksaan peran terpusat: rowner, owner, staff, mods, premium.
          let access = checkAccess(plugin, roles)
          if (!access.allowed) {
            fail(access.reason, m, this)
            continue
          }
          if (plugin.group && !m.isGroup) { // Group Only
            fail('group', m, this)
            continue
          } else if (plugin.botAdmin && !isBotAdmin) { // You Admin
            fail('botAdmin', m, this)
            continue
          } else if (plugin.admin && !isAdmin) { // User Admin
            fail('admin', m, this)
            continue
          }
          if (plugin.private && m.isGroup) { // Private Chat Only
            fail('private', m, this)
            continue
          }
          if (plugin.register == true && _user.registered == false) { // Butuh daftar?
            fail('unreg', m, this)
            continue
          }

          m.isCommand = true
          let xp = 'exp' in plugin ? parseInt(plugin.exp) : 17 // XP Earning per command
          if (xp > 200) m.reply('Ngecit -_-') // Hehehe
          else m.exp += xp
          if (!isPrems && plugin.limit && global.db.data.users[m.sender].limit < plugin.limit * 1) {
            this.send2Button(m.chat, `Limit anda habis, silahkan beli melalui *${usedPrefix}buy*`, '© wabot-aq', 'Buy', `${usedPrefix}buy`, 'Buy All', `${usedPrefix}buyall`, m)
            continue // Limit habis
          }
          if (plugin.level > _user.level) {
            this.reply(m.chat, `Diperlukan level *${plugin.level}* untuk menggunakan perintah ini. Level kamu ${_user.level}`, m)
            continue // If the level has not been reached
          }
          // Cooldown opsional per plugin (`handler.cooldown = 5000` = 5 detik).
          if (plugin.cooldown) {
            let gate = cooldown.hit(name + ':' + m.sender, { windowMs: plugin.cooldown })
            if (!gate.allowed) {
              this.reply(m.chat, `Tunggu ${(gate.remainingMs / 1000).toFixed(1)} detik sebelum memakai *${command}* lagi.`, m)
              continue
            }
          }
          let extra = {
            match,
            usedPrefix,
            noPrefix,
            _args,
            args,
            command,
            text,
            conn: this,
            participants,
            groupMetadata,
            user,
            bot,
            isROwner,
            isOwner,
            isAdmin,
            isBotAdmin,
            isPrems,
            isStaff,
            roles,
            chatUpdate,
            isBlocked,
          }
          const _t0 = Date.now()
          try {
            await plugin.call(this, m, extra)
            // Debug per-plugin: catat panggilan berhasil (durasi + status).
            // source dihitung dari nama file plugin (isLocal) karena modul
            // debug tidak menentukannya sendiri dari registry.
            try { const _dbg = require('./lib/plugin-debug'); _dbg.recordCall({ plugin: m.plugin || name, command, source: _dbg.isLocal(m.plugin || name) ? 'local' : 'foreign', durationMs: Date.now() - _t0, ok: true }) } catch {}
            // Stage 7 Batch B: catat pemakaian perintah untuk .topcmd/.riwayat
            // (lib/cmdstats.js, data/cmdstats.json). try/catch supaya pencatatan
            // tidak pernah mengganggu dispatch perintah.
            try { require('./lib/cmdstats').hit(command, m.sender) } catch {}
            if (!isPrems) m.limit = m.limit || plugin.limit || false
          } catch (e) {
            // Error occured
            m.error = e
            console.error(e)
            // Simpan ke logs/user-errors.jsonl untuk diperbaiki AI
            // (lib/error-log.js; tidak pernah throw, tidak mengganggu balasan).
            try { require('./lib/error-log').logUserError({ stage: 'command', command, text, sender: m.sender, chat: m.chat, plugin: m.plugin || name, error: e }) } catch {}
            // Debug per-plugin: catat panggilan gagal (durasi + error).
            try { const _dbg = require('./lib/plugin-debug'); _dbg.recordCall({ plugin: m.plugin || name, command, source: _dbg.isLocal(m.plugin || name) ? 'local' : 'foreign', durationMs: Date.now() - _t0, ok: false, error: e }) } catch {}
            if (e) {
              let text = util.format(e.message ? e.message : e)
              for (let key of Object.values(global.APIKeys))
                text = text.replace(new RegExp(key, 'g'), '#HIDDEN#')
              m.reply(text)
            }
          } finally {
            // m.reply(util.format(_user))
            if (typeof plugin.after === 'function') {
              try {
                await plugin.after.call(this, m, extra)
              } catch (e) {
                console.error(e)
              }
            }
            if (m.limit) m.reply(+ m.limit + ' Limit terpakai')
          }
          break
        }
      }
    } finally {
      //console.log(global.db.data.users[m.sender])
      let user, stats = global.db.data.stats
      if (m) {
        if (m.sender && (user = global.db.data.users[m.sender])) {
          user.exp += m.exp
          user.limit -= m.limit * 1
        }

        let stat
        if (m.plugin) {
          let now = + new Date
          if (m.plugin in stats) {
            stat = stats[m.plugin]
            if (!isNumber(stat.total)) stat.total = 1
            if (!isNumber(stat.success)) stat.success = m.error != null ? 0 : 1
            if (!isNumber(stat.last)) stat.last = now
            if (!isNumber(stat.lastSuccess)) stat.lastSuccess = m.error != null ? 0 : now
          } else stat = stats[m.plugin] = {
            total: 1,
            success: m.error != null ? 0 : 1,
            last: now,
            lastSuccess: m.error != null ? 0 : now
          }
          stat.total += 1
          stat.last = now
          if (m.error == null) {
            stat.success += 1
            stat.lastSuccess = now
          }
        }
      }

      try {
        require('./lib/print')(m, this)
      } catch (e) {
        console.log(m, m.quoted, e)
      }
      // Dijaga agar blok finally tidak menutupi error asli bila `setting` gagal disiapkan.
      if (setting && setting.autoread) await this.chatRead(m.chat).catch(() => { })
    }
  },
  async participantsUpdate({ jid, participants, action }) {
    let chat = global.db.data.chats[jid] || {}
    let text = ''
    switch (action) {
      case 'add':
      case 'remove':
        if (chat.welcome) {
          let groupMetadata = await this.groupMetadata(jid)
          for (let user of participants) {
            let pp = './src/avatar_contact.png'
            try {
              pp = await this.getProfilePicture(user)
            } catch (e) {
            } finally {
              text = (action === 'add' ? (chat.sWelcome || this.welcome || global.conn.welcome || 'Welcome, @user!').replace('@subject', this.getName(jid)).replace('@desc', groupMetadata.desc) :
                (chat.sBye || this.bye || global.conn.bye || 'Bye, @user!')).replace('@user', '@' + user.split('@')[0])
              this.sendFile(jid, pp, 'pp.jpg', text, null, false, {
                contextInfo: {
                  mentionedJid: [user]
                }
              })
            }
          }
        }
        break
      case 'promote':
        text = (chat.sPromote || this.spromote || global.conn.spromote || '@user ```is now Admin```')
      case 'demote':
        if (!text) text = (chat.sDemote || this.sdemote || global.conn.sdemote || '@user ```is no longer Admin```')
        text = text.replace('@user', '@' + participants[0].split('@')[0])
        if (chat.detect) await this.reply(jid, text)
        break
    }
  },
  async delete(m) {
    if (m.key.fromMe) return
    let chat = global.db.data.chats[m.key.remoteJid] || {}
    if (!chat.delete) return
    await this.sendButton(m.key.remoteJid, `
Terdeteksi @${m.participant.split`@`[0]} telah menghapus pesan

Untuk mematikan fitur ini, ketik
*.disable delete*
`.trim(), '© wabot-aq', 'Matikan', '.0 delete', m.message)
    this.copyNForward(m.key.remoteJid, m.message).catch(e => console.log(e, m))
  },
  async onCall(json) {
    let setting = global.db.data.settings[this.user.jid] || {}
    if (!setting.anticall) return
    let jid = json[2][0][1]['from']
    let isOffer = json[2][0][2][0][0] == 'offer'
    let users = global.db.data.users
    let user = users[jid] || {}
    if (user.whitelist) return
    if (jid && isOffer) {
      const tag = this.generateMessageTag()
      const nodePayload = ['action', 'call', ['call', {
        'from': this.user.jid,
        'to': `${jid.split`@`[0]}@s.whatsapp.net`,
        'id': tag
      }, [['reject', {
        'call-id': json[2][0][2][0][1]['call-id'],
        'call-creator': `${jid.split`@`[0]}@s.whatsapp.net`,
        'count': '0'
      }, null]]]]
      this.sendJSON(nodePayload, tag)
      this.reply(jid, 'Dimohon untuk tidak menelpon bot!')
    }
  }
}

global.dfail = (type, m) => {
  // Pesan gagal mengikuti bahasa yang dipilih untuk grup ini.
  let chats = global.db && global.db.data && global.db.data.chats
  let chat = chats && chats[m.chat]
  let msg = failMessage(type, resolveLanguage(chat && chat.settings))
  if (msg) return m.reply(msg)
}

let fs = require('fs')
let chalk = require('chalk')
let file = require.resolve(__filename)
fs.watchFile(file, () => {
  fs.unwatchFile(file)
  console.log(chalk.redBright("Update 'handler.js'"))
  delete require.cache[file]
  if (global.reloadHandler) console.log(global.reloadHandler())
})
