import './leaderboard.css'

export function showLeaderboard({ app, logo, icon, db, escapeHtml, dashboard, signOut }) {
  app.innerHTML = `
    <div class="dashboard">
      <aside class="sidebar">
        <div class="brand">${logo}</div>
        <div class="sidebar-caption">YOUR WORKSPACE</div>
        <nav>
          <button id="leader-back">${icon('LayoutDashboard', 19)} Overview</button>
          <button class="nav-active">${icon('Trophy', 19)} Leaderboards</button>
        </nav>
        <div class="sidebar-grow"></div>
        <button class="sidebar-signout signout">${icon('LogOut', 18)} Sign out</button>
      </aside>
      <main class="dashboard-main">
        <div class="dashboard-content leaderboard-page">
          <button id="leader-mobile-back" class="admin-back">Back to overview</button>
          <header class="leader-heading">
            <h1>Leaderboards<span>.</span></h1>
            <p>Total hours since day one.</p>
          </header>
          <div id="leader-message" role="status">Loading rankings…</div>
          <section id="leader-podium" class="leader-podium" aria-label="Top three interns"></section>
          <section class="leader-list-section">
            <h2>All rankings</h2>
            <div id="leader-list"></div>
            <button id="leader-more" class="primary-button" hidden>Show more</button>
          </section>
        </div>
      </main>
    </div>`
  document.querySelector('#leader-back').onclick = dashboard
  document.querySelector('#leader-mobile-back').onclick = dashboard
  document.querySelector('.signout').onclick = signOut
  const podium = document.querySelector('#leader-podium')
  const list = document.querySelector('#leader-list')
  const message = document.querySelector('#leader-message')
  const more = document.querySelector('#leader-more')
  let page = 1
  const avatar = u => `<img class="leader-avatar"
    src="${escapeHtml(u.avatarUrl || '/mark.jpg')}" alt="">`
  const name = u => escapeHtml(u.name)
  const card = u => `<article class="leader-podium-card rank-${u.rank}">
    ${u.rank === 1 ? icon('Trophy', 23) : ''}
    ${avatar(u)}<strong>${name(u)}</strong>
    <span>${u.hours} hrs</span><b>#${u.rank}</b>
  </article>`
  const row = u => `<div class="leader-row">
    <b>#${u.rank}</b>${avatar(u)}<strong>${name(u)}</strong>
    <span>${u.hours} hrs</span>
  </div>`
  async function load() {
    more.disabled = true
    message.textContent = 'Loading rankings…'
    try {
      const { data: { session } } = await db.auth.getSession()
      const response = await fetch(`/api/leaderboard?page=${page}`, {
        headers: { Authorization: `Bearer ${session?.access_token || ''}` },
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not load rankings')
      if (page === 1) {
        const top = data.users.slice(0, 3)
        podium.innerHTML = [top[1], top[0], top[2]].filter(Boolean).map(card).join('')
        list.innerHTML = top.length ? '' : '<p>No users to rank yet.</p>'
      }
      list.insertAdjacentHTML('beforeend',
        data.users.filter(u => u.rank >= 4).map(row).join(''))
      more.hidden = !data.hasMore
      message.textContent = ''
    } catch (error) {
      message.textContent = error.message
      if (page > 1) { page--; more.hidden = false }
    } finally {
      more.disabled = false
    }
  }
  more.hidden = true
  more.onclick = () => { page++; load() }
  load()
}
