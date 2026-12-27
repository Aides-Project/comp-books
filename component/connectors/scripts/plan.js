// One reviewed turn covers at most four unfinished editions. Never read notes.
function main(input, sdk) {
  const {days, revision:pin, offset=0, title=''} = input
  const where = [{field:'progress',op:'lt',value:100}]
  if (title.trim()) where.push({field:'title',op:'contains',value:title.trim()})
  if (!Number.isInteger(days) || days < 1 || days > 365 ||
      (offset > 0 && pin === undefined)) throw Error('Check days or revision')
  const fields = ['title','language','edition','isbn','progress','pages','updated']
  const page = sdk.storage.query('books', {fields,where,offset,limit:4,sort:'progress',descending:true,
    ...(pin === undefined ? {} : {revision:pin})})
  const {total,revision} = page
  if ((pin !== undefined && revision !== pin) ||
      page.items.length !== Math.min(4,Math.max(0,total-offset))) throw Error('Reload shelf')
  const items = page.items.map(({title,language,edition,isbn,progress,pages,updated})=>{
    const remaining = 100-progress
    const row = {title,language,edition,isbn,progress,updated,remaining}
    if (pages > 0) {
      row.pagesLeft = Math.ceil(pages * remaining / 100)
      row.dailyPages = Math.ceil(row.pagesLeft / days)
    }
    return row
  })
  const output = {items,total,revision,offset,days,more:offset+items.length<total}
  // One composed character can contain many Unicode scalars. Check UTF-8
  // bytes independently of schema character counts before returning it.
  let bytes = 0
  for (const char of JSON.stringify(output)) {
    const cp = char.codePointAt(0)
    bytes += cp <= 127 ? 1 : cp <= 2047 ? 2 : cp <= 65535 ? 3 : 4
    if (bytes > 8192) throw Error('Narrow the title filter')
  }
  return output
}
