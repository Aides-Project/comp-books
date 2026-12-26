function main(input, sdk) {
  const {field, stage, page} = input
  const limit = 10, offset = (page - 1) * limit
  const where = []
  if (stage === 'reading') where.push({field:'progress',op:'gt',value:0},{field:'progress',op:'lt',value:100})
  if (stage === 'later' || stage === 'finished') where.push({field:'progress',op:'eq',value:stage === 'later' ? 0 : 100})
  const term = input.search.trim()
  if (term) {
    const value = field === 'aliases' ? term.replace(/[ -]/g,'').toUpperCase() : term
    if (!value) throw Error('Check search')
    where.push({field,op:'contains',value})
  }
  const {items, total, revision} = sdk.storage.query('books', {where, limit, offset, sort:'updated', descending:true})
  if (items.length !== Math.min(limit,Math.max(0,total-offset))) throw Error('Incomplete shelf')
  return {items, revision, page, pages:Math.max(1,Math.ceil(total/limit)), total}
}
