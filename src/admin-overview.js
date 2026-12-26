import { exportMonthlyWorkbook } from './workbook-export.js'

export function renderUserOverview(container, data, { icon, escapeHtml }) {
  const { user, entries } = data
  const esc = escapeHtml
  const now = new Date()
  const monthKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  let month = monthKey(now)
  const byDate = new Map(entries.map(entry => [entry.entry_date, entry]))
  const total = entries.reduce((sum, entry) => sum + Number(entry.hours), 0)
  const formatHours = n => Number(n.toFixed(2))
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' }))

  function draw() {
    const [year, m] = month.split('-').map(Number)
    const first = new Date(year, m - 1, 1).getDay()
    const days = new Date(year, m, 0).getDate()
    const monthHours = entries.filter(e => e.entry_date.startsWith(month))
      .reduce((sum, e) => sum + Number(e.hours), 0)
    const years = Array.from({ length: 31 }, (_, i) => year - 15 + i)
    const cells = Array.from({ length: first }, () => '<div class="calendar-empty"></div>').join('') +
      Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`
        const entry = byDate.get(date)
        return `<button class="calendar-day ${entry ? 'has-entry' : ''}" data-admin-date="${date}">
          <span class="day-number">${i + 1}</span>
          ${entry ? `<span class="day-info">${esc(entry.activities)}</span>
            <span class="day-hours">${Number(entry.hours)}h logged</span>` :
            '<span class="day-empty">No entry</span>'}
        </button>`
      }).join('')
    container.innerHTML = `
      <div class="admin-overview-person">
        <img class="leader-avatar" src="${esc(user.avatarUrl || '/mark.jpg')}" alt="">
        <div><strong>${esc(user.name)}</strong><p>${esc(user.email || '')}</p></div>
        <span>Read only</span>
      </div>
      <section class="stats">
        ${[
          ['TOTAL HOURS', formatHours(total), 'hrs', 'Total time spent from day one', 'stat-orange', 'Clock3'],
          ['DAYS LOGGED', entries.length, 'days', 'One day at a time.', 'stat-cream', 'CalendarDays'],
          ['SELECTED MONTH', formatHours(monthHours), 'hrs', `${monthNames[m - 1]} at a glance.`, 'stat-lilac', 'TrendingUp'],
        ].map(([label, value, unit, note, color, symbol]) => `
          <div class="stat-card ${color}"><div class="stat-head"><span>${label}</span>
          <span class="stat-icon">${icon(symbol, 20)}</span></div>
          <strong>${value} <small>${unit}</small></strong><p>${note}</p></div>`).join('')}
      </section>
      <section class="surface calendar-surface">
        <div class="section-heading"><h2>User calendar</h2>
          <div class="calendar-controls">
            <select data-year aria-label="Year">${years.map(y =>
              `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
            <select data-month aria-label="Month">${monthNames.map((name, i) =>
              `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${name}</option>`).join('')}</select>
          </div>
          <button type="button" class="csv-export" data-export title="Export this user’s selected month as Excel">Export Excel</button>
        </div>
        <div class="calendar-scroll"><div class="weekdays">
          ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<span>${d}</span>`).join('')}
        </div><div class="calendar-grid">${cells}</div></div>
        <div class="calendar-legend"><span><i></i> Entry logged</span></div>
      </section>
      <section class="recent-section"><div class="section-heading"><h2>Recent entries</h2>
        <span class="recent-count">${entries.length} TOTAL</span></div>
        <div class="recent-list">${entries.slice(0, 3).map(e => `
          <button class="recent-item" data-admin-date="${esc(e.entry_date)}">
            <span class="recent-body"><strong>${esc(e.entry_date)}</strong>
              <small>${esc(e.activities)}</small></span>
            <span class="recent-hours">${Number(e.hours)}h</span>
          </button>`).join('') || '<div class="no-recent">No entries yet.</div>'}</div>
      </section>`
    container.querySelector('[data-export]').onclick = () =>
      exportMonthlyWorkbook(entries, month, user.email)
    const changeMonth = () => {
      const y = container.querySelector('[data-year]').value
      const n = container.querySelector('[data-month]').value
      month = `${y}-${String(n).padStart(2, '0')}`
      draw()
    }
    container.querySelector('[data-year]').onchange = changeMonth
    container.querySelector('[data-month]').onchange = changeMonth
    container.querySelectorAll('[data-admin-date]').forEach(button => {
      button.onclick = () => {
        const date = button.dataset.adminDate
        const entry = byDate.get(date)
        const dialog = document.createElement('dialog')
        dialog.className = 'admin-tool-dialog'
        dialog.innerHTML = `<h2>${esc(date)}</h2>
          <p style="white-space:pre-wrap">${entry ? esc(entry.activities) : 'No entry for this date.'}</p>
          ${entry ? `<p>${Number(entry.hours)} hours</p>` : ''}
          <div class="admin-tool-actions"><button type="button">Close</button></div>`
        container.append(dialog)
        dialog.querySelector('button').onclick = () => dialog.close()
        dialog.onclose = () => dialog.remove()
        dialog.showModal()
      }
    })
  }
  draw()
}
