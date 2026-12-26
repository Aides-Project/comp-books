import test from 'node:test'
import assert from 'node:assert/strict'
import search from '../component/connector/googlebooks.json' with {type:'json'}
import library from '../component/connector/googlebookslibrary.json' with {type:'json'}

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
