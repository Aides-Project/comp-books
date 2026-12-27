import test from 'node:test'
import assert from 'node:assert/strict'
import search from '../component/connectors/googlebooks.json' with {type:'json'}
import library from '../component/connectors/googlebookslibrary.json' with {type:'json'}

test('Google Books has separate public and private credentials and View-only operations', () => {
  for (const [id,c] of [['googlebooks',search],['googlebookslibrary',library]]) {
    assert.deepEqual(c.connections,[{id,origin:'https://books.googleapis.com'}])
    for (const op of c.operations) {
      assert.equal(op.connection,id)
      assert.equal(op.execution.profile.id,id)
      assert.deepEqual(op.availability,['view'])
      assert.equal(op.input.additionalProperties,false)
      assert.equal(op.output.additionalProperties,false)
      assert.deepEqual(op.effects,[['add','remove'].includes(op.id)?'update':'read','outbound'])
    }
  }
  assert.deepEqual(search.operations.map(o=>o.id),['search'])
  assert.deepEqual(Object.keys(search.operations[0].input.properties),['query','language','start'])
  assert.equal(search.resources,undefined)
  assert.deepEqual(library.operations.map(o=>o.id),['shelves','volumes','review','add','remove'])
})

test('shelf discovery reads metadata only and all other calls require a selection', () => {
  const [shelves,...scoped]=library.operations
  assert.deepEqual(shelves.input.properties,{})
  assert.equal(shelves.resources,undefined)
  assert.equal(shelves.output.properties.items.items.properties.volume,undefined)
  for (const op of scoped) {
    assert.deepEqual(op.resources,['shelf'])
    assert.equal(op.input.properties.resource.format,'resource')
    assert(op.input.required.includes('resource'))
    if (op.execution.action==='update') {
      assert.deepEqual(op.input.required,['resource','volume','visibility','shelf','revision'])
      assert.equal(op.input.properties.revision.minLength,64)
    }
  }
})

import publicPage from '../component/views/googlebooks.json' with {type:'json'}
import shelvesPage from '../component/views/googlebookslibrary.json' with {type:'json'}

test('editions need a user action, expose source links and never copy excerpts or local reviews', () => {
  for (const [page,op] of [[publicPage,'search'],[shelvesPage,'volumes']]) {
    assert.deepEqual(page.dataSources,[])
    assert.equal(page.chat,undefined)
    const results=page.layout.find(o=>o.type==='result' && o.action===op && o.itemsKey==='items')
    for (const key of ['isbn10','isbn13','volume','authors','language','publishedDate','publisher','link']) {
      assert(results.fields.includes(key))
    }
    assert.deepEqual(results.fields.filter(k=>['image','description','previewLink','review'].includes(k)),[])
  }
})

test('both edits require review of the selected shelf, public warning and a separate receipt', () => {
  const page=shelvesPage
  const byId=id=>page.actions.find(a=>a.id===id)
  assert.equal(page.configuration.properties.resource.format,'resource')
  assert.deepEqual(byId('review').input,{resource:'$state.resource',volume:'$state.volume'})
  const notice=page.layout.findIndex(o=>o.text==='@l10n:googlebookslibrary.notice')
  for (const id of ['add','remove']) {
    assert.deepEqual(byId(id).input,{...byId('review').input,shelf:'$result.shelf',
      visibility:'$result.visibility',revision:'$result.revision'})
    const buttons=page.layout.findIndex(o=>o.children?.some(b=>b.action===id))
    const receipt=page.layout.findIndex(o=>o.type==='result' && o.action===id && o.fields.includes('membership'))
    assert(notice>=0 && notice<buttons && buttons<receipt)
  }
})
