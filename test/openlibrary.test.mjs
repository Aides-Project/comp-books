import { test } from 'node:test'
import assert from 'node:assert/strict'
import source from '../component/connectors/openlibrary.json' with {type: 'json'}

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

test('Open Library starts idle and binds only explicit lookups to reviewed fields', async () => {
  const {default: view} = await import('../component/views/openlibrary.json', {with:{type:'json'}})
  assert.deepEqual(view.dataSources, [])
  assert.equal(view.actions.length, 1)
  const [action] = view.actions
  assert.equal(action.operation, lookup.id)
  assert.deepEqual(action.input, Object.fromEntries(Object.keys(lookup.input.properties).map(k => [k, '$state.'+k])))
  const picker = view.layout.find(x => x.id === 'mode')
  assert.deepEqual(picker.options, lookup.input.properties.mode.enum)
  assert.equal(view.layout.find(x => x.type === 'button').action, action.id)
  for (const key of ['items','summary']) {
    const block = view.layout.find(x => x.itemsKey === key)
    assert.equal(block.action, action.id)
    const projected = lookup.output.properties[key].items.properties
    for (const field of block.fields) {
      assert(Object.hasOwn(projected, field))
      assert.equal(block.columns[field].label, '@l10n:openlibrary.' + field)
    }
    if (key === 'items') {
      for (const field of ['work','edition','editionName','isbn','language','link']) assert(block.fields.includes(field))
    }
  }
})
