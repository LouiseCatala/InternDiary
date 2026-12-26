export function exportMonthlyWorkbook(entries, month, email = '') {
  const dialog = document.createElement('dialog')
  dialog.className = 'admin-tool-dialog csv-confirm-dialog'
  dialog.setAttribute('aria-labelledby', 'workbook-confirm-title')
  const [year, number] = month.split('-').map(Number)
  const label = new Date(year, number - 1, 1).toLocaleDateString('en-US', {
    month: 'long', year: 'numeric',
  })
  dialog.innerHTML = '<h2 id="workbook-confirm-title">Export Excel?</h2>' +
    '<p data-label></p><p data-error role="alert"></p>' +
    '<div class="admin-tool-actions"><button type="button" data-cancel>Cancel</button>' +
    '<button type="button" class="primary-button" data-confirm>Export Excel</button></div>'
  dialog.querySelector('[data-label]').textContent = 'Download the formatted report for ' + label + '?'
  const cancel = dialog.querySelector('[data-cancel]')
  const confirm = dialog.querySelector('[data-confirm]')
  const error = dialog.querySelector('[data-error]')
  let working = false
  cancel.onclick = () => dialog.close()
  dialog.oncancel = event => { if (working) event.preventDefault() }
  confirm.onclick = async () => {
    working = true
    cancel.disabled = confirm.disabled = true
    confirm.textContent = 'Preparing…'
    error.textContent = ''
    try {
      await downloadWorkbook(entries, month, email, label)
      dialog.close()
    } catch {
      error.textContent = 'Could not create the Excel report. Please try again.'
    } finally {
      working = false
      cancel.disabled = confirm.disabled = false
      confirm.textContent = 'Export Excel'
    }
  }
  dialog.onclose = () => dialog.remove()
  document.body.append(dialog)
  dialog.showModal()
  cancel.focus()
}

async function downloadWorkbook(entries, month, email, label) {
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'InternLog'
  const sheet = workbook.addWorksheet('Monthly report', {
    views: [{ state: 'frozen', ySplit: 4 }],
    properties: { defaultRowHeight: 23 },
  })
  sheet.columns = [
    { key: 'date', width: 20 },
    { key: 'hours', width: 14 },
    { key: 'tasks', width: 74 },
  ]
  const fill = color => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: color } })
  const border = { bottom: { style: 'thin', color: { argb: 'FF414342' } } }
  sheet.mergeCells('A1:C1')
  sheet.getCell('A1').value = 'InternLog | Monthly report'
  sheet.getCell('A1').font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FFFFF1D2' } }
  sheet.getCell('A1').fill = fill('FF252A26')
  sheet.getCell('A1').alignment = { vertical: 'middle', indent: 1 }
  sheet.getRow(1).height = 36
  sheet.mergeCells('A2:C2')
  sheet.getCell('A2').value = label
  sheet.getCell('A2').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF354A30' } }
  sheet.getCell('A2').fill = fill('FFDCE7D4')
  sheet.getCell('A2').alignment = { vertical: 'middle', indent: 1 }
  sheet.getRow(2).height = 26
  sheet.getRow(4).values = ['Date', 'Hours', 'Tasks performed']
  sheet.getRow(4).height = 28
  sheet.getRow(4).eachCell(cell => {
    cell.fill = fill('FFE5A17C')
    cell.font = { name: 'Calibri', bold: true, size: 12, color: { argb: 'FF222222' } }
    cell.alignment = { vertical: 'middle', indent: 1 }
    cell.border = border
  })
  const [year, number] = month.split('-').map(Number)
  const byDate = new Map(entries.filter(e => e.entry_date.startsWith(month)).map(e => [e.entry_date, e]))
  const days = new Date(year, number, 0).getDate()
  let total = 0
  for (let day = 1; day <= days; day++) {
    const key = month + '-' + String(day).padStart(2, '0')
    const entry = byDate.get(key)
    const date = new Date(Date.UTC(year, number - 1, day))
    const weekend = [0, 6].includes(date.getUTCDay())
    const hours = entry ? Number(entry.hours) : null
    total += hours || 0
    const tasks = entry?.activities || (weekend ? 'Weekend' : '')
    const row = sheet.getRow(day + 4)
    row.values = [date, hours, tasks]
    row.getCell(1).numFmt = 'd ddd'
    row.getCell(2).numFmt = '0.##'
    row.height = Math.min(110, Math.max(24, Math.ceil(tasks.length / 70) * 17 + 7))
    for (let col = 1; col <= 3; col++) {
      const cell = row.getCell(col)
      cell.fill = fill(weekend && !entry ? 'FF303231' : day % 2 ? 'FF222423' : 'FF282A29')
      cell.font = { name: 'Calibri', size: 11, color: { argb: weekend && !entry ? 'FFAAB2A8' : 'FFF5F3EB' } }
      cell.alignment = { vertical: 'middle', horizontal: col === 2 ? 'center' : 'left', wrapText: true, indent: col === 2 ? 0 : 1 }
      cell.border = border
    }
  }
  const totalRow = sheet.getRow(days + 6)
  totalRow.values = ['Total hours', Number(total.toFixed(2)), '']
  totalRow.height = 30
  for (let col = 1; col <= 3; col++) {
    const cell = totalRow.getCell(col)
    cell.fill = fill('FFDCE7D4')
    cell.font = { name: 'Calibri', bold: true, size: 12, color: { argb: 'FF263626' } }
    cell.alignment = { vertical: 'middle', horizontal: col === 2 ? 'center' : 'left' }
    cell.border = { top: { style: 'medium', color: { argb: 'FF829B75' } } }
  }
  totalRow.getCell(2).numFmt = '0.##'
  sheet.autoFilter = { from: 'A4', to: 'C' + (days + 4) }
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const [fileYear, fileMonth] = month.split('-').map(Number)
  const monthName = new Date(fileYear, fileMonth - 1, 1).toLocaleDateString('en-US', { month: 'long' })
  const account = String(email || 'account').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
  link.download = account + ' internlog-' + fileYear + '-' + monthName + '.xlsx'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
