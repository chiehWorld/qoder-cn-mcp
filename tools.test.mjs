import test from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

test('MCP exposes the nine Qoder tools', async () => {
  const client = new Client({name:'offline-test',version:'1'})
  try {
    await client.connect(new StdioClientTransport({
      command:process.execPath, args:[import.meta.dirname+'/bridge.mjs']
    }))
    const {tools} = await client.listTools()
    assert.deepEqual(tools.map(t=>t.name).sort(),
      ['cancel','continue','get_config','list_models','reset_config','result','run','set_config','status'].map(s=>'qoder_'+s))
  } finally {
    await client.close()
  }
})

test('permissions stay scoped to the requested task and verified ACP mode', async () => {
  const work=join(import.meta.dirname,'work')
  mkdirSync(work,{recursive:true})
  const dir=mkdtempSync(join(work,'test-'))
  const client=new Client({name:'permissions-test',version:'1'})
  const bridge=join(dir,'bridge.mjs')
  const bundle=join(dir,'node_modules/@qodercn-ai/qoderclicn/bundle')
  async function call(tool,args={}){
    const r=await client.callTool({name:'qoder_'+tool,arguments:args})
    if(r.isError) throw Error(r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  async function turn(options={},prompt='normal'){
    const {id}=await call(options.id?'continue':'run',{...options,prompt})
    return call('result',{id,waitSeconds:5})
  }
  try {
    copyFileSync(join(import.meta.dirname,'bridge.mjs'),bridge)
    mkdirSync(bundle,{recursive:true})
    copyFileSync(join(import.meta.dirname,'test/fake-acp.cjs'),join(bundle,'qoderclicn.js'))
    writeFileSync(join(dir,'config.json'),'{"maxConcurrent":4}')
    await client.connect(new StdioClientTransport({command:process.execPath,args:[bridge]}))
    const cancelled={outcome:'cancelled'}
    const allowed={outcome:'selected',optionId:'once-123'}
    assert.equal((await call('get_config')).config.permissionMode,'restricted')
    await assert.rejects(call('run',{prompt:'test',permissionMode:'invalid'}))
    for(const [permissionMode,acpMode] of Object.entries({restricted:'default',accept_edits:'acceptEdits',auto:'auto',full:'yolo'})){
      const task=await turn({permissionMode})
      assert.equal(task.actual.acpMode,acpMode)
      assert.deepEqual(JSON.parse(task.text),permissionMode==='full'?allowed:cancelled)
      if(permissionMode==='full'){
        const {id}=task
        assert.deepEqual(JSON.parse((await turn({id})).text),allowed)
        for(const scenario of ['foreign','persistent-only'])
          assert.deepEqual(JSON.parse((await turn({id},scenario)).text),cancelled)
      }
      await call('cancel',{id:task.id})
    }
    const next=await turn()
    assert.equal(next.actual.permissionMode,'restricted')
    assert.deepEqual(JSON.parse(next.text),cancelled)
    const changed=await turn({id:next.id},'mode-change')
    assert.equal(changed.status,'failed')
    assert.match(changed.error,/mode change/)
    await call('set_config',{permissionMode:'auto'})
    assert.equal((await turn()).actual.permissionMode,'auto')
    assert.equal((await call('reset_config')).permissionMode,'restricted')
    writeFileSync(join(dir,'mismatch'),'')
    await assert.rejects(call('set_config',{permissionMode:'full'}),/permission mode mismatch/)
    const failed=await turn({permissionMode:'full'})
    assert.equal(failed.status,'failed')
    assert.equal(failed.text,'')
    assert.equal(JSON.parse(readFileSync(join(dir,'config.json'),'utf8')).permissionMode,'restricted')
  } finally {
    await client.close()
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})
