const crypto = require('node:crypto')
const fs = require('node:fs')
const [target, pub, mode] = process.argv.slice(2)
const pack = JSON.parse(fs.readFileSync(0, 'utf8'))
const {channel, api, version, source} = pack
if (channel !== 'pixflow-windows-1' || api !== 1) throw Error('Wrong Windows channel')
let privateKey, publicKey
if (mode === 'release') {
  const dir = require('node:os').homedir() + '/Library/Application Support/Codex PixFlow Windows Signing'
  const key = dir + '/nodes.key'
  if (!fs.lstatSync(key).isFile() || (fs.statSync(key).mode & 0o077)) throw Error('Check Windows key permissions')
  privateKey = crypto.createPrivateKey(fs.readFileSync(key))
  publicKey = crypto.createPublicKey(privateKey)
  const pin = fs.readFileSync(__dirname + '/update.pub', 'utf8').trim()
  if (privateKey.asymmetricKeyType !== 'ed25519' ||
      publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64') !== pin ||
      pin === fs.readFileSync(__dirname + '/../update.pub', 'utf8').trim()) throw Error('Wrong Windows signing key')
} else if (mode === 'preview') {
  ;({privateKey, publicKey} = crypto.generateKeyPairSync('ed25519'))
} else throw Error('Missing Windows build mode')
const payload = Buffer.from(['Codex PixFlow nodes', channel, api, version, source].join('\n'))
pack.signature = crypto.sign(null, payload, privateKey).toString('base64')
fs.writeFileSync(target, JSON.stringify(pack) + '\n')
fs.writeFileSync(pub, publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64') + '\n')
const saved = JSON.parse(fs.readFileSync(target))
if (saved.source !== source || !crypto.verify(null, payload, publicKey, Buffer.from(saved.signature, 'base64')))
  throw Error('Invalid Windows node signature')
