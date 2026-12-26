// No ISBN, author, ratings or notes in dashboard data.
function main(input, sdk) {
  const where = [{field:'progress',op:'gt',value:0},{field:'progress',op:'lt',value:100}]
  const fields = ['title','language','progress','updated']
  const {items} = sdk.storage.query('books', {fields,where,limit:3,sort:'updated',descending:true})
  return {items:items.map(({title,language,progress,updated})=>({title,language,progress,updated}))}
}
