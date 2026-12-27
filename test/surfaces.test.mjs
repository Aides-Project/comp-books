import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import pkg from '../component/component.json' with {type:'json'}
import view from '../component/views/shelf.json' with {type:'json'}
import widget from '../component/widgets/current.json' with {type:'json'}
import english from '../component/locales/en.json' with {type:'json'}
import chinese from '../component/locales/zh-Hans.json' with {type:'json'}

test('Shelf, public search and remote changes stay in different grants and pages',()=>{
  assert.equal(pkg.id,'books')
  assert.equal(pkg.minAidesVersion,'0.8.6')
  assert.deepEqual(pkg.connectors.map(c=>c.id),['shelf','openlibrary','googlebooks','googlebookslibrary'])
  for(const entry of pkg.views) {
    assert.deepEqual(entry.requires,['connector:'+entry.id])
    const page=JSON.parse(readFileSync(new URL('../component/'+entry.entry,import.meta.url)))
    if(entry.id!=='shelf') assert.deepEqual(page.dataSources,[])
  }
  assert.deepEqual(pkg.skills[0].requires,['connector:shelf'])
  assert.deepEqual(pkg.widgets[0].requires,['connector:shelf'])
  assert.equal(widget.target,'shelf')
  assert.deepEqual(widget.dataSources.map(s=>s.operation),['current'])
  assert.equal(widget.actions,undefined)
})
test('Each write names the reviewed result, pinned revision or original version',()=>{
  const action=id=>view.actions.find(a=>a.id===id)
  assert.equal(action('create').input.id,'$new.id')
  assert.equal(action('update').input.id,'$row.id')
  assert.equal(action('update').input.version,'$row.version')
  assert.equal(action('update').input.revision,'$data.rows.revision')
  for(const mode of ['create','update']) {
    const save=action('save-'+mode)
    assert.equal(save.operation,'commit')
    assert.deepEqual(save.input,{records:mode==='update'?'$result.edits':'$result.records',revision:'$result.revision'})
  }
  assert.deepEqual(action('delete').input,{id:'$row.id',version:'$row.version',revision:'$data.rows.revision'})
})
test('Both languages explain the distribution gate and privacy consequences',()=>{
  assert.deepEqual(Object.keys(chinese).sort(),Object.keys(english).sort())
  for(const key of ['googlebooks.help','googlebookslibrary.help']){
    assert.match(english[key],/distribution review/)
    assert.match(chinese[key],/分发审核/)
  }
  assert.match(english['googlebookslibrary.notice'],/public/)
  assert.match(chinese['googlebookslibrary.notice'],/公开/)
})

test('Now reading previews one to three in-progress titles without a live shelf',()=>{
  const {version,variants,sample}=widget.widgetPresentation
  assert.equal(widget.size,'medium')
  assert.equal(version,1)
  assert.deepEqual(variants,{small:{maxRows:1},medium:{maxRows:2},large:{maxRows:3}})
  assert.equal(sample.rows.length,3)
  for(const dictionary of [english,chinese]) {
    const titles=new Set()
    for(const row of sample.rows) {
      assert.deepEqual(Object.keys(row).sort(),['detail','title','value'])
      for(const ref of Object.values(row)) assert.match(ref,/^@l10n:widget\.current\.sample\./)
      const title=dictionary[row.title.slice(6)]
      assert.ok(title?.trim())
      titles.add(title)
      assert.match(dictionary[row.value.slice(6)],/^[1-9][0-9]?%$/)
      assert.match(dictionary[row.detail.slice(6)],/\d\d:\d\d$/)
    }
    assert.equal(titles.size,3)
  }
})
