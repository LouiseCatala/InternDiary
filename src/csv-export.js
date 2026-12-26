export function exportEntriesCsv(entries, month, filename = 'internlog') {
  const dialog = document.createElement('dialog')
  dialog.className = 'admin-tool-dialog csv-confirm-dialog'
  dialog.setAttribute('aria-labelledby', 'csv-confirm-title')
  const [year, number] = month.split('-').map(Number)
  const label = new Date(year, number - 1, 1).toLocaleDateString('en-US', {
    month: 'long', year: 'numeric',
  })
  dialog.innerHTML = `<h2 id="csv-confirm-title">Export CSV?</h2>
    <p data-label></p>
    <div class="admin-tool-actions">
      <button type="button" data-cancel>Cancel</button>
      <button type="button" class="primary-button" data-confirm>Export CSV</button>
    </div>`
  dialog.querySelector('[data-label]').textContent = 'Download the report for ' + label + '?'
  document.body.append(dialog)
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close()
  dialog.querySelector('[data-confirm]').onclick = () => {
    dialog.close()
    downloadMonth(entries, month, filename)
  }
  dialog.onclose = () => dialog.remove()
  dialog.showModal()
  dialog.querySelector('[data-cancel]').focus()
}

function downloadMonth(entries, month, filename) {
  const [year, number] = month.split('-').map(Number)
  const days = new Date(year, number, 0).getDate()
  const byDate = new Map(entries.filter(e => e.entry_date.startsWith(month))
    .map(e => [e.entry_date, e]))
  const rows = [['Date', 'Hours', 'Tasks performed']]
  let total = 0
  for (let day = 1; day <= days; day++) {
    const date = month + '-' + String(day).padStart(2, '0')
    const weekday = new Date(year, number - 1, day).getDay()
    const name = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday]
    const entry = byDate.get(date)
    const weekend = weekday === 0 || weekday === 6
    if (entry) total += Number(entry.hours)
    rows.push([
      day + ' ' + name,
      entry ? Number(entry.hours) : '',
      entry?.activities || (!entry && weekend ? 'Weekend' : ''),
    ])
  }
  rows.push(['Total hours', Number(total.toFixed(2)), ''])
  const cell = value => {
    let text = String(value ?? '')
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text
    return '"' + text.replace(/"/g, '""') + '"'
  }
  const blob = new Blob(['\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n')],
    { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename + '-' + month + '.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
