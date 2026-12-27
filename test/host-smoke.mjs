// Run explicitly with the pinned CLI and debug server. Only disposable loopback
// storage is used. No account, directory binding, device data or remote service.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {execFileSync,spawn} from 'node:child_process'
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,isAbsolute,join} from 'node:path'
import {createServer} from 'node:net'
import {setTimeout as delay} from 'node:timers/promises'
import fixture from './fixtures/host.json' with {type:'json'}

const {AIDES_COMPONENT_CLI:cli,AIDES_DEBUG_SERVER:binary}=process.env
assert.ok(isAbsolute(cli) && isAbsolute(binary))
const {manageRequest,planWidgetPlacement,checkWidgetPlacement}=await import(join(dirname(cli),'lib/isolated.mts'))
const zip=process.argv[2]
const verified=JSON.parse(execFileSync(process.execPath,[cli,'verify',zip,zip+'.sha256']))
assert.equal(verified.id,'books')
const socket=createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const port=String(socket.address().port)
socket.close()
await once(socket,'close')
const dir=realpathSync(mkdtempSync(join(tmpdir(),'n20-isolated-')))
const data=join(dir,'workspace'), env={HOME:dir,TMPDIR:dir,AIDES_DATA_DIR:data,AIDES_TEST_COMPONENT_ROOT:data,
 AIDES_HOST:'127.0.0.1',AIDES_PORT:port,AIDES_MODEL_CACHE_DIR:join(dir,'weights'),PATH:'/usr/bin:/bin:/usr/sbin:/sbin'}
const child=spawn(binary,['serve'],{cwd:dir,env,stdio:'ignore'})
const stopped=once(child,'exit')
let token
async function request(path,body) {
  const response=await fetch('http://127.0.0.1:'+port+'/api/v1/'+path,{
    redirect:'error',signal:AbortSignal.timeout(10000),method:body?'POST':'GET',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})
  if (response.status===403 || response.status===409) {
    await response.body?.cancel()
    throw Object.assign(Error([path,body?.action,body?.operation,response.status].join(' ')),{status:response.status})
  }
  assert.ok(response.ok,[path,body?.action,body?.operation,response.status].join(' '))
  return response.json()
}
try {
  for(let n=0;n<100;n++) {
    assert.ok(child.pid && child.exitCode===null && child.signalCode===null)
    if(await request('health').then(result=>result.status==='ok',()=>false)) break
    await delay(100)
  }
  const code=execFileSync(binary,['invite'],{cwd:dir,env,encoding:'utf8'}).trim()
  token=(await request('pair',{code,name:'Synthetic book smoke'})).token
  assert.ok(token)
  const area=randomUUID().toUpperCase()
  await request('areas',{id:area,name:'Disposable books',icon:'book'})
  const call=(action,fields)=>request('components/manage',manageRequest(action,fields,{ecosystemServices:2}))
  const catalog=()=>call('catalog',{area})
  const edit=async(action,fields)=>call(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations}=await catalog()
  assert.ok(workspaceID && !installations.length)
  const {installation,generation}=await edit('install',{zip:readFileSync(zip,'base64')})
  const base={workspaceID,installation,generation,area}
  await edit('join',base)
  const {dataset}=await edit('createDataset',{area,installation,entry:'shelf',name:'Synthetic books'})
  const bind=async(kind,extra,entry='shelf')=>{
    await edit('bind',{binding:{area,installation,entry,kind,enabled:true,...extra}})
    const snapshot=await catalog()
    const binding=snapshot.bindings.find(b=>b.kind===kind && b.entry===entry)
    assert.ok(binding)
    return {binding,snapshot}
  }
  const {binding:grant}=await bind('connector',{dataset,operations:['books','browse','commit','review','delete','current','plan']})
  const {binding:surface}=await bind('view',{connector:grant.id})
  const {binding:widget,snapshot}=await bind('widget',{connector:grant.id},'current')
  const widgetScope={area,binding:widget.id,version:widget.version,presentationVersion:4}
  const dashboard=async()=>{
    const result=await call('invoke',{...widgetScope,
      operation:'current',input:{},readOnly:true,locale:'zh-Hans',timeZone:'UTC',requestID:randomUUID().toUpperCase()})
    assert.equal(result.status,'ok')
    return result.data.items
  }
  const needsPlacement=widget.widgetLayout?.hidden===true
  if(needsPlacement) {
    const placement=planWidgetPlacement(snapshot,widget,randomUUID().toUpperCase())
    assert.ok(placement)
    await assert.rejects(call('page',widgetScope),{status:403})
    await assert.rejects(dashboard(),{status:403})
    const receipt=await call('widgetLayout',placement)
    checkWidgetPlacement(await catalog(),placement,receipt)
    assert.equal((await call('page',widgetScope)).page.target,'shelf')
    assert.deepEqual(await dashboard(),[])
  }
  const scope={area,binding:surface.id,version:surface.version,presentationVersion:4}
  const invoke=(operation,input,readOnly=false)=>call('invoke',{...scope,operation,input,readOnly,locale:'en',timeZone:'UTC',requestID:randomUUID().toUpperCase()})
  const read=async(filter={})=>{
    const result=await invoke('browse',{...fixture.input,...filter},true)
    assert.equal(result.status,'ok')
    return result.data
  }
  const review=async fields=>{
    const result=await invoke('review',{...fields,revision:(await read()).revision})
    assert.equal(result.status,'ok')
    return result.data
  }
  const apply=async(operation,input,allow=true)=>{
    const result=await invoke(operation,input)
    assert.equal(result.status,'waiting')
    const decision=await call('approve',{...scope,approval:result.approval,allow})
    assert.equal(decision.status,allow?'ok':'denied')
  }
  const save=(draft,allow)=>apply('commit',{revision:draft.revision,records:draft.records??draft.edits},allow)
  const id=randomUUID().toUpperCase()
  const draft={id,mode:'create',title:'Edition test',language:'English',author:'Example',edition:'Second',
    publisher:'Example Press',published:'2002',isbn:'0-306-40615-2',progress:0,pages:200,rating:0,review:''}
  assert.equal((await read()).total,0)
  await save(await review(draft),false)
  assert.equal((await read()).total,0)
  await save(await review(draft))
  const original=(await read({field:'aliases',search:'9780306406157',stage:'later'})).items[0]
  assert.equal(original.id,id)
  assert.equal(original.isbn,'9780306406157')
  assert.deepEqual(await dashboard(),[])
  const stale=await review({...draft,mode:'update',version:original.version,progress:25})
  const second={...draft,id:randomUUID().toUpperCase(),language:'中文',isbn:''}
  await save(await review(second))
  assert.equal((await read({field:'author',search:'example'})).total,2)
  const old=await invoke('commit',{revision:stale.revision,records:stale.edits})
  assert.equal(old.status,'waiting')
  await assert.rejects(call('approve',{...scope,approval:old.approval,allow:true}),{status:409})
  assert.equal((await read({stage:'later'})).total,2)
  await save(await review({...draft,mode:'update',version:original.version,progress:55,rating:4,review:'My synthetic note'}))
  assert.equal((await read({stage:'reading'})).items[0].review,'My synthetic note')
  const [reading]=await dashboard()
  assert.equal(reading.progress,55)
  assert.deepEqual(Object.keys(reading).sort(),['language','progress','title','updated'])
  const remaining=await read({field:'language',search:'中文'})
  const selected=remaining.items[0]
  assert.equal(selected.id,second.id)
  await apply('delete',{id:selected.id,version:selected.version,revision:remaining.revision})
  const last=await read()
  assert.equal(last.total,1)
  assert.equal(last.items[0].review,'My synthetic note')
  await edit('remove',{binding:widget.id})
  await edit('remove',{binding:surface.id})
  await edit('leave',base)
  await edit('uninstall',{installation})
  const final=await catalog()
  assert.equal(final.installations.length,0)
  assert.ok(final.datasets.some(d=>d.id===dataset))
  console.log(JSON.stringify({sha256:verified.sha256,deniedUnchanged:true,created:true,isbn:true,
    separateTranslations:true,staleBlocked:true,widget:true,widgetPlaced:needsPlacement,filtered:true,edited:true,deleted:true,retained:true,uninstalled:true}))
}finally{
  if(child.exitCode===null && child.signalCode===null)child.kill('SIGTERM')
  const timer=setTimeout(()=>child.kill('SIGKILL'),5000)
  await stopped
  clearTimeout(timer)
  rmSync(dir,{recursive:true,force:true})
}
