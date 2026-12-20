import test from 'node:test'
import assert from 'node:assert/strict'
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
