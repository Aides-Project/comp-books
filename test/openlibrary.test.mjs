import { test } from 'node:test'
import assert from 'node:assert/strict'
import source from '../component/connector/openlibrary.json' with {type: 'json'}

const [lookup] = source.operations
test('Only an interactive, credential-free, human read can search Open Library', () => {
  assert.deepEqual(Object.keys(source), ['operations'])
  assert.equal(source.operations.length, 1)
  assert.equal(lookup.id, 'lookup')
  assert.deepEqual(lookup.availability, ['view'])
  assert.deepEqual(lookup.effects, ['read','outbound'])
  assert.deepEqual(lookup.execution, {
    adapter: 'host', version: 1, capability: 'service', action: 'read', profile: {id: 'openlibrary'}
  })
  assert.deepEqual(lookup.input.required, ['mode', 'query'])
  assert.deepEqual(Object.keys(lookup.input.properties).sort(), ['language','mode','page','publisher','query'])
  assert.deepEqual(lookup.input.properties.mode.enum, ['title','author','isbn','editions','edition'])
})

test('Separate work and edition metadata, without book content, covers or preview claims', () => {
  const {items, summary} = lookup.output.properties
  for (const schema of [lookup.input, lookup.output, summary.items, items.items]) {
    assert.equal(schema.additionalProperties, false)
  }
  assert.equal(items.maxItems, 8)
  assert.equal(summary.maxItems, 1)
  assert.deepEqual(items.items.required, ['id','provider','link','title'])
  assert.deepEqual(items.items.properties.provider.enum, ['Open Library'])
  assert.deepEqual(Object.keys(items.items.properties).sort(), [
    'authors','count','edition','editionName','editionTitle','firstYear','id','isbn','language',
    'link','provider','published','publisher','title','updated','work'
  ])
})
