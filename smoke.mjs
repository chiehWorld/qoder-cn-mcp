import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import assert from 'node:assert/strict'
const client=new Client({name:'test',version:'1'})
await client.connect(new StdioClientTransport({command:process.execPath,args:[import.meta.dirname+'/bridge.mjs']}))
try {
console.log((await client.listTools()).tools.map(t=>t.name))
async function call(name,args){
 const r=await client.callTool({name:'qoder_'+name,arguments:args})
 if(r.isError)throw Error(r.content[0].text)
 const v=JSON.parse(r.content[0].text)
 console.log(name,v.status,v.text,v.error,v.canContinue)
 return v
}
const {id}=await call('run',{prompt:'不要调用工具或读写文件。记住代号 Oak-542。仅回复 OK'})
await call('status',{id})
async function answer(expected){
 let v
 do {v=await call('result',{id,waitSeconds:20})}while(v.status==='running')
 assert.equal(v.text.trim(),expected)
}
await answer('OK')
await call('continue',{id,prompt:'不要调用工具或读写文件。仅回复刚才的代号'})
await answer('Oak-542')
assert.equal((await call('cancel',{id})).canContinue,false)
} finally {await client.close()}
