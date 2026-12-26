// Normalize an edition to ISBN-13, retaining its ISBN-10 search alias for 978.
// A correct checksum does not imply registration or a particular translation.
function numbers(raw) {
  if (!raw.trim()) return {isbn:'', aliases:''}
  const digits = raw.toUpperCase().replace(/[ -]/g, '')
  const invalid = Error('Check ISBN digits')
  function check10(base) {
    const n = (11 - [...base].reduce((sum, d, i) => sum + Number(d) * (10-i), 0) % 11) % 11
    return n === 10 ? 'X' : String(n)
  }
  function check13(base) {
    return String((10 - [...base].reduce((sum, d, i) => sum + Number(d) * (i%2 ? 3 : 1), 0) % 10) % 10)
  }
  let isbn
  if (/^\d{9}[0-9X]$/.test(digits)) {
    const base = digits.slice(0,9)
    if (base === '000000000' || digits[9] !== check10(base)) throw invalid
    isbn = '978'+base+check13('978'+base)
  } else {
    if (!/^97[89]\d{10}$/.test(digits) || digits[12] !== check13(digits.slice(0,12))) throw invalid
    isbn = digits
  }
  const base = isbn.slice(3,12)
  if (isbn.startsWith('9790') || (isbn.startsWith('978') && base === '000000000')) throw invalid
  return {isbn, aliases:isbn.startsWith('978') ? isbn+' '+base+check10(base) : isbn}
}

function main(input, sdk) {
  const {id, revision, version, progress, rating, pages, mode} = input
  if (!['create','update'].includes(mode) || !input.title.trim() ||
      !Number.isInteger(progress) || progress < 0 || progress > 100 ||
      !Number.isInteger(rating) || rating < 0 || rating > 5 ||
      !Number.isInteger(pages) || pages < 0 || pages > 100000) throw Error('Check book details')
  const {isbn, aliases} = numbers(input.isbn)
  const key = isbn || 'manual-'+id
  const record = {id, key, isbn, aliases, progress, rating, pages, updated:sdk.context.now}
  for (const field of ['title','author','language','edition','publisher','published','review']) {
    const text = input[field].trim()
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text) ||
        (field !== 'review' && /[\r\n\t]/.test(text))) throw Error('Check text')
    record[field] = text
  }

  // Do not expose another edition's comments to resolve collisions.
  function lookup(selector) {
    const page = sdk.storage.query('books', {revision, ...selector, fields:['id','version'], limit:1})
    if (page.revision !== revision || page.partial || page.items.length !== page.total)
      throw Error('Reload shelf')
    return page.items[0]
  }
  const current = lookup({ids:[id]})
  if (mode === 'update') {
    if (!current || current.id !== id || current.version !== version) throw Error('Reload edition')
    record.version = version
  } else if (current || version !== undefined) throw Error('Reload shelf')
  const same = lookup({filter:{key}})
  if (same && same.id !== id) throw Error('ISBN already on shelf')
  return {revision, [mode === 'update' ? 'edits' : 'records']:[record]}
}
