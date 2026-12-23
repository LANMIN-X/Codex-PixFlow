// The preview never accepts a live node update. Use an ephemeral test key to
// exercise the channel envelope without accessing any production signing key.
const crypto = require('node:crypto')
const fs = require('node:fs')
const [target, pub] = process.argv.slice(2)
const pack = JSON.parse(fs.readFileSync(0, 'utf8'))
const {channel, api, version, source} = pack
if (channel !== 'pixflow-windows-1' || api !== 1) throw Error('Wrong preview channel')
const {publicKey, privateKey} = crypto.generateKeyPairSync('ed25519')
const payload = Buffer.from(['Codex PixFlow nodes', channel, api, version, source].join('\n'))
pack.signature = crypto.sign(null, payload, privateKey).toString('base64')
fs.writeFileSync(target, JSON.stringify(pack) + '\n')
fs.writeFileSync(pub, publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64') + '\n')
const saved = JSON.parse(fs.readFileSync(target))
if (saved.source !== source || !crypto.verify(null, payload, publicKey, Buffer.from(saved.signature, 'base64')))
  throw Error('Invalid Windows preview signature')
