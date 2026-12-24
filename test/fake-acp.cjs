// Minimal ACP peer used by offline tests. Never starts Qoder or calls a tool.
const {createInterface}=require('node:readline')
const modeIndex=process.argv.indexOf('--permission-mode')
const mode={default:'default',auto:'auto',accept_edits:'acceptEdits',bypass_permissions:'yolo'}[process.argv[modeIndex+1]]
const sessionId='test'
const send=m=>console.log(JSON.stringify({jsonrpc:'2.0',...m}))
let pending
createInterface({input:process.stdin}).on('line',line=>{
  const {id,method,params,result}=JSON.parse(line)
  if(method==='initialize') send({id,result:{}})
  if(method==='session/new') send({id,result:{
    sessionId,models:{availableModels:[]},
    modes:{currentModeId:require('node:fs').existsSync('../../mismatch')?'unknown':mode}
  }})
  if(method==='session/prompt'){
    const scenario=params.prompt[0].text
    pending=id
    const options=[{kind:'allow_always',optionId:'persist'}]
    if(scenario!=='persistent-only') options.push({kind:'allow_once',optionId:'once-123'})
    if(scenario==='mode-change'){
      send({method:'session/update',params:{sessionId,update:{sessionUpdate:'current_mode_update',currentModeId:'yolo'}}})
    }
    send({id:100,method:'session/request_permission',params:{
      sessionId:scenario==='foreign'?'other':sessionId,options
    }})
  }
  if(id===100){
    send({method:'session/update',params:{sessionId,update:{
      sessionUpdate:'agent_message_chunk',content:{type:'text',text:JSON.stringify(result.outcome)}
    }}})
    send({id:pending,result:{stopReason:'end_turn'}})
  }
})
