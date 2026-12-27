import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import shelf from '../component/connectors/shelf.json' with {type:'json'}

function script(id) {
  const op = shelf.operations.find(o=>o.id===id)
  const source=readFileSync(new URL('../component/'+op.execution.script,import.meta.url),'utf8')
  return Function(source+'\nreturn main')()
}
const review=script('review'), browse=script('browse'), current=script('current'), plan=script('plan')
const draft={id:'a',mode:'create',title:'The lantern',author:'Example',edition:'Second',language:'English',publisher:'Local',published:'1999',isbn:'0-306-40615-2',progress:20,pages:200,rating:4,review:'Private note',revision:3}
const now='2026-12-25T10:00:00Z'
function memory(rows=[], revision=3) {
  return {context:{now},storage:{query(collection,input) {
    assert.equal(collection,'books')
    if (input.revision!==undefined && input.revision!==revision) throw Error('conflict')
    let found=rows.filter(row=>(!input.ids || input.ids.includes(row.id)) &&
      Object.entries(input.filter||{}).every(([key,value])=>row[key]===value))
    for(const {field,op,value} of input.where||[]) found=found.filter(row=>
      op==='eq'?row[field]===value:op==='gt'?row[field]>value:op==='lt'?row[field]<value:
      row[field].toLowerCase().includes(value.toLowerCase()))
    if(input.sort) found.sort((a,b)=>Math.sign(b[input.sort]-a[input.sort])||0)
    const {offset=0,limit=10,fields}=input
    const items=found.slice(offset,offset+limit).map(row=>fields?Object.fromEntries(fields.map(k=>[k,row[k]])):row)
    return {items,revision,total:found.length,partial:found.length>items.length}
  }}}
}
const book=(overrides={})=>({...review({...draft,...overrides},memory()).records[0],version:1})
test('Both check digits, X, 979, wrong prefix, ISMN and manual books',()=>{
  assert.equal(book().isbn,'9780306406157')
  assert.equal(book({isbn:'0 8044 2957 x'}).isbn,'9780804429573')
  assert.equal(book({isbn:'9791090636071'}).aliases,'9791090636071')
  for(const isbn of ['123','0306406151','9780306406158','0000000000','03064X6152','4006381333931','9790060115615',' - ','9780306406157a'])
    assert.throws(()=>book({isbn}),/ISBN/)
  assert.notEqual(book({isbn:''}).key,book({id:'b',isbn:''}).key)
})
test('One edition per canonical ISBN. Translations and records without a cover remain separate',()=>{
  const first=book(), second=book({id:'b',isbn:'080442957X',language:'中文',progress:0}), sdk=memory([first,second])
  assert.throws(()=>review({...draft,id:'c',isbn:first.isbn},sdk),/already/)
  const filter={page:1,field:'title',search:'lantern',stage:'all'}
  assert.equal(browse(filter,sdk).total,2)
  for(const [field,search] of Object.entries({author:'example',published:'1999',publisher:'Loc',edition:'Second',language:'English',aliases:'0-306-40615-2'}))
    assert.deepEqual(browse({...filter,field,search,stage:'reading'},sdk).items,[first])
  assert.deepEqual(browse({...filter,stage:'later'},sdk).items,[second])
})
test('Review never overwrites another row or stale draft',()=>{
  const sdk=memory([book()])
  const edit={...draft,mode:'update',version:1,progress:60,review:'Revised'}
  assert.deepEqual(review(edit,sdk).edits,[book({progress:60,review:'Revised'})])
  for(const overrides of [{mode:'create'},{version:3},{id:'b'},{revision:2},{progress:101},{progress:-1},{rating:6},{rating:0.5},{pages:-1},{title:'  '},{author:'bad\nfield'}])
    assert.throws(()=>review({...edit,...overrides},sdk))
  assert.throws(()=>review(edit,memory([])))
  assert.throws(()=>review(edit,{storage:{query(){throw Error('denied')}},context:{now}}),/denied/)
})
test('Widget and Agent projections exclude notes, ratings and finished books',()=>{
  const sdk=memory([book(),book({id:'b',isbn:'',progress:0,pages:0}),book({id:'c',isbn:'',progress:100})])
  assert.deepEqual(current({},sdk).items,[{title:draft.title,language:'English',progress:20,updated:now}])
  const summary=plan({days:7},sdk)
  assert.equal(summary.items.length,2)
  assert.equal(summary.items[0].dailyPages,23)
  assert.equal(summary.items[0].pagesLeft,160)
  assert.equal(summary.items[1].dailyPages,undefined)
  assert.doesNotMatch(JSON.stringify(summary),/Private note|rating|author|publisher/)
  assert.deepEqual(current({},memory()).items,[])
  assert.equal(plan({days:2},memory()).total,0)
})
test('Plan pages pin a revision. Latest title filter is applied before pagination',()=>{
  const sdk=memory(Array.from({length:11},(_,i)=>book({id:String(i),isbn:'',title:'Book '+i})))
  const first=plan({days:5},sdk)
  assert.ok(first.more)
  assert.equal(first.items.length,4)
  assert.equal(plan({days:5,revision:first.revision,offset:8},sdk).items.length,3)
  assert.equal(plan({days:5,title:'Book 1'},sdk).total,2)
  for(const params of [{days:0},{days:366},{days:1,offset:2},{days:1,offset:2,revision:0}])
    assert.throws(()=>plan(params,sdk))
  assert.equal(browse({stage:'all',field:'title',page:2,search:''},sdk).items.length,1)
})
test('Only the plan is available to Agent, only current to Widget. No service or write proposals',()=>{
  for(const [caller,id] of [['agent','plan'],['widget','current']])
    assert.deepEqual(shelf.operations.filter(op=>op.availability.includes(caller)).map(op=>op.id),[id])
  for(const {execution,effects,availability} of shelf.operations) {
    assert.ok(['javascript','storage'].includes(execution.adapter))
    assert.equal(execution.proposes,undefined)
    if(!effects.includes('read')) assert.deepEqual(availability,['view'])
  }
})
test('Projection enforces its UTF-8 byte limit even with very long composed clusters',()=>{
  const unusual = {...book(),title:'a'+'\u0301'.repeat(4100)}
  assert.throws(()=>plan({days:5},memory([unusual])),/Narrow/)
  const rows = Array.from({length:4},(_,i)=>book({id:'b'+i,title:'图'.repeat(140),language:'语'.repeat(24),edition:'版'.repeat(60)}))
  assert.ok(Buffer.byteLength(JSON.stringify(plan({days:5},memory(rows))))<8192)
})
