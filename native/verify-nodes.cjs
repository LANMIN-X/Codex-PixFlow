// Verify the public envelope against the definitions actually staged into the app.
const fs = require('node:fs')
const crypto = require('node:crypto')
const [file, pub, channel, version] = process.argv.slice(2)
const pack = JSON.parse(fs.readFileSync(file))
const expected = fs.readFileSync(0, 'utf8')
if (pack.channel !== channel || pack.version !== version || pack.api !== 1 || pack.source !== expected)
  throw Error('Bundled node version, channel or definitions differ from the update package')
const key = crypto.createPublicKey({format:'der',type:'spki',key:Buffer.concat([
  Buffer.from('302a300506032b6570032100','hex'),Buffer.from(fs.readFileSync(pub,'utf8').trim(),'base64')
])})
const message = [ 'Codex PixFlow nodes', pack.channel, pack.api, pack.version, pack.source ].join('\n')
if (!crypto.verify(null,Buffer.from(message),key,Buffer.from(pack.signature,'base64')))
  throw Error('Node resource signature mismatch')
