import { mountMediaLibrary } from './media-library.js'
import { setupDiary } from './book-client.js'
import { createClient } from '@supabase/supabase-js'
import { createElement, icons } from 'lucide'
import './style.css'
import { exportMonthlyWorkbook } from './workbook-export.js'
import { showAdminPage } from './admin.js'
import { openProfile } from './profile.js'
import { showGallery } from './gallery.js'
import { showLeaderboard } from './leaderboard.js'

// HTML templates are formatted separately from JavaScript.
const html = (parts, ...values) =>
  parts.reduce((result, part, index) => result + part + (values[index] ?? ''), '')

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY
const db = url && anon ? createClient(url, anon) : null
const app = document.querySelector('#app')
const localDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const today = localDate()
let isAdmin = false,
  avatarUrl = '/mark.jpg',
  avatarRefreshAt = 0,
  session = null,
  entries = [],
  month = today.slice(0, 7),
  mode = 'signin',
  selectedDate = today
const icon = (name, size = 20) => {
  const el = createElement(icons[name], { size, 'stroke-width': 1.8 })
  return el.outerHTML
}
const escapeHtml = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
const dateLabel = (d) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const monthLabel = (m) =>
  new Date(`${m}-15T12:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
const adminRequest = async (method = 'GET', body, page = 1, check = false, query = {}) => {
  const {
    data: { session: current },
  } = await db.auth.getSession()
  const params = new URLSearchParams({ page: String(page), ...(check ? { check: '1' } : {}), ...query })
  const response = await fetch(`/api/admin?${params}`, {
    method,
    headers: {
      Authorization: `Bearer ${current?.access_token || ''}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Admin request failed')
  return data
}
const checkAdmin = async () => {
  try {
    const result = await adminRequest('GET', null, 1, true)
    isAdmin = result.isAdmin === true
  } catch {
    isAdmin = false
  }
}
const logo = html`
  <div class="logo-mark">
    <span></span>
    <span></span>
    <span></span>
  </div>
  <span>
    intern
    <span class="logo-light">diary.</span>
  </span>
`

async function loadProfileAvatar() {
  avatarRefreshAt = Date.now() + 60000
  if (!db || !session) {
    avatarUrl = '/mark.jpg'
    return
  }
  try {
    const {
      data: { session: current },
    } = await db.auth.getSession()
    const response = await fetch('/api/profile', {
      headers: { Authorization: `Bearer ${current?.access_token || ''}` },
    })
    if (response.ok) {
      const data = await response.json()
      avatarUrl = data.avatarUrl || '/mark.jpg'
      avatarRefreshAt = Date.now() + 3000000
      document.querySelector('.profile-trigger img')?.setAttribute('src', avatarUrl)
    }
  } catch {}
}
async function signOut() {
  await db.auth.signOut()
  session = null
  isAdmin = false
  avatarUrl = '/mark.jpg'
  avatarRefreshAt = 0
  entries = []
  authPage()
}
function authPage() {
  app.innerHTML = html`
    <main class="auth-page">
      <section class="auth-art">
        <div class="art-grain">
        </div>
        <header class="art-header">
          <div class="brand">${logo}</div>
          <span class="art-tag">YOUR INTERNSHIP, IN FOCUS</span>
        </header>
        <div class="art-copy">
          <div class="eyebrow">
            <span class="eyebrow-line">
            </span> THE WORK THAT SHAPES YOU</div>
          <h1>Little steps.<br>
            <em>Big becoming.</em>
          </h1>
        </div>
        <div class="scene"> 
          <div class="orbit orbit-one">
          </div>
          <div class="orbit orbit-two">
          </div>
          <div class="scene-star star-one">&#x2733;</div>
          <div class="scene-star star-two">&#x2726;</div>
          <div class="scene-star star-three">&#x2733;</div>
          <div class="float-card hours-card">
            <div class="float-icon">${icon('Clock3', 20)}</div>
            <small>HOURS LOGGED</small>
            <strong>520<span>  h</span>
            </strong>
            <div class="mini-bars">
              <i>
              </i>
              <i>
              </i>
              <i>
              </i>
              <i>
              </i>
              <i>
              </i>
              <i>
              </i>
              <i>
              </i>
            </div>
          </div>
          <div class="book-shadow">
          </div>
          <div class="diary3d" data-page="0">
            <div class="diary-spread">
              <div class="diary-left">
                <div class="diary-book-caption">
                  <span class="diary-saved-caption" hidden></span>
                </div>
              </div>
              <div class="diary-right">
              </div>
              <div class="diary-leaf">
                <div class="diary-front">
                  <span>&#x1F595;</span>
                  <small>Surprisee!!</small>
                </div>
                <div class="diary-back">
                  
                </div>
              </div>
              <div class="diary-cover">
                <small>CIAC Baddies</small>
                <strong>the<br>intern<br>
                  <i>diary.</i>
                </strong>
                <small>CLICK TO VIEW SURPRISE &#x2197;</small>
              </div>
              <button type="button" class="diary-control" aria-label="Open diary">
              </button>
            </div>
            <div class="float-card note-card">
              <span class="note-check">${icon('Check', 18)}</span>
              <div>
                <strong>Another day, done.</strong>
                <small>You're making it happen.</small>
              </div>
            </div>
          </div>
          <div class="art-footer">
            <span>MADE FOR THE MOMENTS IN BETWEEN</span>
            <span>&#x2733; &nbsp; KEEP GROWING</span>
          </div>
        </section>
        <section class="auth-panel">
          <div class="auth-mobile-brand brand">${logo}</div>
          <div class="auth-box">
            <div class="auth-kicker">YOUR SPACE TO GROW <span>&#x2733;</span>
            </div>
            <h2>${mode === 'signup' ? 'Begin your journey.' : 'Welcome yah.'}</h2>
            <p class="auth-subtitle">${mode === 'signup' ? 'Create your account and start capturing your progress.' : 'Pick up right where your story left off.'}</p>
            <form id="auth-form">
              <label>${mode === 'signup' ? 'Email address' : 'Email or username'}<input name="email" type="${mode === 'signup' ? 'email' : 'text'}" autocomplete="username" placeholder="${mode === 'signup' ? 'you@example.com' : 'Enter email or username'}" required>
              </label>
              <label>Password<input name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="6" placeholder="Enter your password" required>
              </label>
              <button class="primary-button" type="submit">${mode === 'signup' ? 'Create account' : 'Sign in'} <span>${icon('ArrowUpRight', 18)}</span>
              </button>
              <div class="form-message" role="alert"></div>
            </form>
            <div class="switch-copy">${mode === 'signup' ? 'Already have an account?' : 'New to Intern Diary?'} <button id="switch-auth">${mode === 'signup' ? 'Sign in' : 'Create an account'}</button>
            </div>${!db ? '<p class="config-note">Connect Supabase to enable accounts.</p>' : ''}</div>
        </section>
        <footer class="auth-footer">
          <strong>Intern Diary</strong>
          <p>This diary was created to record daily tasks, experiences, and lessons learned during the On-the-Job Training (OJT) program, making them easy to revisit anytime.</p>
          <span>Â© 2026 Intern Diary</span>
        </footer>
      </main>
  `
  setupDiary()
  document.querySelector('#switch-auth').onclick = () => {
    mode = mode === 'signup' ? 'signin' : 'signup'
    authPage()
  }
  document.querySelector('#auth-form').onsubmit = async (event) => {
    event.preventDefault()
    const form = event.target
    const message = form.querySelector('.form-message')
    const submitButton = form.querySelector('button[type=submit]')
    message.textContent = ''

    if (!db) {
      message.textContent = 'Login is not configured yet.'
      return
    }

    const input = form.email.value.trim()
    const email =
      mode === 'signin' && input.toLowerCase() === 'sysadmin'
        ? 'sysadmin@interndia.local'
        : input
    const password = form.password.value
    submitButton.disabled = true

    try {
      const result =
        mode === 'signup'
          ? await db.auth.signUp({ email, password })
          : await db.auth.signInWithPassword({ email, password })

      // Login errors appear in the red box below the submit button.
      if (result.error) {
        message.textContent =
          result.error.code === 'invalid_credentials' ||
          result.error.message === 'Invalid login credentials'
            ? 'Incorrect email or password. Tangengot yarn.'
            : result.error.message
        return
      }

      if (mode === 'signup' && !result.data.session) {
        message.textContent = 'Check your email to confirm your account, then sign in.'
        return
      }

      session = result.data.session
      await loadEntries()
      await checkAdmin()
      await loadProfileAvatar()
      if (isAdmin) openWorkspace('admin')
      else dashboard()
    } catch {
      message.textContent = 'Unable to sign in. Please try again.'
    } finally {
      submitButton.disabled = false
    }
  }
}

async function loadEntries() {
  if (!db || !session) return
  const loaded = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from('entries')
      .select('id,entry_date,activities,hours').eq('user_id', session.user.id)
      .order('entry_date', { ascending: false }).range(offset, offset + 999)
    if (error) { alert(error.message); return }
    loaded.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  entries = loaded
}
let cleanupMenuViewport = () => {}
function mountMobileMenu(sidebar) {
  cleanupMenuViewport()
  const mobileViewport = matchMedia('(max-width: 760px)')
  const menu = document.createElement('details')
  menu.className = 'workspace-menu'
  const toggle = document.createElement('summary')
  toggle.innerHTML = '<span class="menu-lines" aria-hidden="true"><i></i><i></i><i></i></span>'
  toggle.setAttribute('aria-label', 'Workspace menu')
  const items = document.createElement('div')
  items.className = 'workspace-menu-items'
  for (const child of [...sidebar.children]) {
    if (!child.classList.contains('brand')) items.append(child)
  }
  menu.append(toggle, items)
  sidebar.append(menu)
  const syncMenuViewport = () => { menu.open = !mobileViewport.matches }
  syncMenuViewport()
  mobileViewport.addEventListener('change', syncMenuViewport)
  cleanupMenuViewport = () => mobileViewport.removeEventListener('change', syncMenuViewport)
  items.addEventListener('click', event => {
    if (mobileViewport.matches && event.target.closest('button')) menu.open = false
  })
  menu.addEventListener('keydown', event => {
    if (mobileViewport.matches && event.key === 'Escape') { menu.open = false; toggle.focus() }
  })
}

function mountNavigation(active) {
  const sidebar = document.querySelector('.sidebar')
  if (!sidebar) return
  const navButton = (key, label, symbol) => html`
    <button type="button" data-workspace="${key}"
      class="${active === key ? 'nav-active' : ''}"
      ${active === key ? 'aria-current="page"' : ''}>
      ${icon(symbol, 19)} ${label}
    </button>`
  if (active.startsWith('admin')) {
    sidebar.innerHTML = html`
      <div class="brand">${logo}</div>
      <div class="sidebar-caption">ADMIN WORKSPACE</div>
      <nav aria-label="Admin navigation">
        ${navButton('admin', 'Admin panel', 'ShieldCheck')}
        
      </nav>
      <div class="sidebar-grow"></div>
      <button type="button" class="sidebar-motivation gallery-card" data-workspace="admin-gallery"
        ${active === 'admin-gallery' ? 'aria-current="page"' : ''}>
        <span>${icon('Image', 24)}</span><strong>OJT Gallery</strong><p>Manage uploaded photos.</p>
      </button>
      <button class="sidebar-signout signout">${icon('LogOut', 18)} Sign out</button>
    `
    sidebar.querySelectorAll('[data-workspace]').forEach(button => {
      button.onclick = () => openWorkspace(button.dataset.workspace)
    })
    sidebar.querySelector('.signout').onclick = signOut
    mountMobileMenu(sidebar)
    return
  }
  sidebar.innerHTML = html`
    <div class="brand">${logo}</div>
    <div class="sidebar-caption">YOUR WORKSPACE</div>
    <nav aria-label="Workspace">
      ${navButton('overview', 'Overview', 'LayoutDashboard')}
      ${navButton('entries', 'My entries', 'BookOpen')}
      ${navButton('leaderboard', 'Leaderboards', 'Trophy')}
      ${isAdmin ? navButton('admin', 'Admin panel', 'ShieldCheck') : ''}
    </nav>
    <div class="sidebar-grow"></div>
    <button type="button" class="sidebar-motivation gallery-card"
      data-workspace="gallery" ${active === 'gallery' ? 'aria-current="page"' : ''}>
      <span>${icon('Image', 24)}</span>
      <strong>OJT Gallery</strong>
      <p>View your internship photo.</p>
    </button>
    <button class="sidebar-signout signout">${icon('LogOut', 18)} Sign out</button>
  `
  sidebar.querySelectorAll('[data-workspace]').forEach(button => {
    button.onclick = () => openWorkspace(button.dataset.workspace)
  })
  sidebar.querySelector('.signout').onclick = signOut
    mountMobileMenu(sidebar)
}

function openWorkspace(page, id) {
  return curtainSwipe(() => renderWorkspace(page, id))
}

function renderWorkspace(page, id) {
  const options = {
    app, logo, icon, db, escapeHtml, adminRequest, dashboard, signOut, mountNavigation, openWorkspace, isAdmin,
  }
  if (page === 'overview' || page === 'entries') {
    dashboard()
    if (page === 'entries') document.querySelector('#recent')?.scrollIntoView({ behavior: 'smooth' })
  } else if (page === 'gallery') {
    showGallery(options)
    mountNavigation('gallery')
    mountMediaLibrary(document.querySelector('.gallery-layout'), document.querySelector('.gallery-grid'), options)
  } else if (page === 'leaderboard') {
    showLeaderboard(options)
    mountNavigation('leaderboard')
  } else if (isAdmin && ['admin', 'admin-gallery', 'admin-user'].includes(page)) {
    const view = page === 'admin-gallery' ? 'gallery' : page === 'admin-user' ? 'user' : 'users'
    showAdminPage(options, { view, page: 1, id })
  }
}

function dashboard() {
  if (avatarRefreshAt && Date.now() > avatarRefreshAt) loadProfileAvatar()
  const monthEntries = entries.filter((e) => e.entry_date.startsWith(month))
  const total = entries.reduce((n, e) => n + Number(e.hours), 0)
  const monthHours = monthEntries.reduce((n, e) => n + Number(e.hours), 0)
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
  const first = new Date(`${month}-01T12:00`).getDay()
  const cells =
    Array.from({ length: first }, () => '<div class="calendar-empty"></div>').join('') +
    Array.from({ length: days }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`,
        item = entries.find((e) => e.entry_date === date)
      return html`
        <button
          class="calendar-day ${item ? 'has-entry' : ''} ${date === today ? 'is-today' : ''} ${item && date === selectedDate ? 'is-selected' : ''}"
          data-date="${date}"
          aria-label="${escapeHtml(dateLabel(date))}${item ? `, ${Number(item.hours)} hours logged` : ''}"
        >
          <span class="day-number">${i + 1}</span>
          ${
            item
              ? html`
                  <span class="day-info">${escapeHtml(item.activities)}</span>
                  <span class="day-hours">${Number(item.hours)}h logged</span>
                `
              : '<span class="day-empty">No entry</span>'
          }
        </button>
      `
    }).join('')
  const recent = [...entries]
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
    .slice(0, 3)
  const selectedYear = Number(month.slice(0, 4)),
    selectedMonth = month.slice(5),
    yearOptions = Array.from({ length: 31 }, (_, i) => selectedYear - 15 + i)
      .map(
        (year) => html`
          <option value="${year}" ${year === selectedYear ? 'selected' : ''}>
            ${year}
          </option>
        `
      )
      .join(''),
    monthOptions = monthNames
      .map(
        (name, i) => html`
          <option
            value="${String(i + 1).padStart(2, '0')}"
            ${String(i + 1).padStart(2, '0') === selectedMonth ? 'selected' : ''}
          >
            ${name}
          </option>
        `
      )
      .join('')
  app.innerHTML = html`
    <div class="dashboard">
      <aside class="sidebar">
        <div class="brand">${logo}</div>
        <div class="sidebar-caption">YOUR WORKSPACE</div>
        <nav>
          <button class="nav-active">${icon('LayoutDashboard', 19)} Overview</button>
          <button id="jump-entries">${icon('BookOpen', 19)} My entries</button>
          <button id="leader-nav">${icon('Trophy', 19)} Leaderboards</button>
          ${
            isAdmin
              ? html`
                  <button id="admin-nav">${icon('Users', 19)} Users</button>
                `
              : ''
          }
        </nav>
        <div class="sidebar-grow"></div>
        <button type="button" id="gallery-nav" class="sidebar-motivation gallery-card">
          <span>${icon('Image', 24)}</span>
          <strong>OJT Gallery</strong>
          <p>Add Photo in the Diary!</p>
        </button>
        <button class="sidebar-signout signout">${icon('LogOut', 18)} Sign out</button>
      </aside>
      <main class="dashboard-main">
        <div class="profile-area">
          <button class="gallery-mobile" id="leader-mobile" type="button" aria-label="Leaderboards">
            ${icon('Trophy', 19)}
          </button>
          <button class="gallery-mobile" type="button" aria-label="OJT Gallery">
            ${icon('Image', 19)}
          </button>
          <button
            class="avatar profile-trigger"
            type="button"
            title="Edit profile"
            aria-label="Edit profile"
          >
            <img src="${escapeHtml(avatarUrl)}" alt="" />
          </button>
        </div>
        <div class="dashboard-content">
          <div class="greeting">
            <div>
              <div class="eyebrow dark">
                <span class="eyebrow-line"></span>
                YOUR STORY IN PROGRESS
              </div>
              <h1>
                Make today
                <em>count.</em>
              </h1>
              <p>Every day is a new page. What will you add to yours?</p>
            </div>
            <button class="primary-button add-top" id="new-entry">
              ${icon('Plus', 20)} Add entry
            </button>
          </div>
          <section class="stats">
            <div class="stat-card stat-orange">
              <div class="stat-head">
                <span>TOTAL HOURS</span>
                <span class="stat-icon">${icon('Clock3', 20)}</span>
              </div>
              <strong>
                ${Number(total.toFixed(2))}
                <small>hrs</small>
              </strong>
              <p>Total time spent from day one</p>
              <div class="stat-shape">&#x2733;</div>
            </div>
            <div class="stat-card stat-cream">
              <div class="stat-head">
                <span>DAYS LOGGED</span>
                <span class="stat-icon">${icon('CalendarDays', 20)}</span>
              </div>
              <strong>
                ${entries.length}
                <small>days</small>
              </strong>
              <p>One day at a time.</p>
              <div class="stat-shape">Ã¢â€”â€¢</div>
            </div>
            <div class="stat-card stat-lilac">
              <div class="stat-head">
                <span>THIS MONTH</span>
                <span class="stat-icon">${icon('TrendingUp', 20)}</span>
              </div>
              <strong>
                ${Number(monthHours.toFixed(2))}
                <small>hrs</small>
              </strong>
              <p>Total for the current month.</p>
              <div class="stat-shape">&#x2726;</div>
            </div>
          </section>
          <section class="surface calendar-surface">
            <div class="section-heading">
              <div>
                <div class="eyebrow dark"></div>
                <h2>Your calendar</h2>
              </div>
              <div class="calendar-controls">
                <label for="calendar-year" class="calendar-select-label">Year</label>
                <select id="calendar-year" aria-label="Year">
                  ${yearOptions}
                </select>
                <label for="calendar-month" class="calendar-select-label">Month</label>
                <select id="calendar-month" aria-label="Month">
                  ${monthOptions}
                </select>
              </div>
              <button type="button" class="csv-export" id="export-entries" title="Export the selected month as Excel">Export Excel</button>
            </div>
            <div class="calendar-scroll">
              <div class="weekdays">
                ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                  .map(
                    (d) => html`
                      <span>${d}</span>
                    `
                  )
                  .join('')}
              </div>
              <div class="calendar-grid">${cells}</div>
            </div>
            <div class="calendar-legend">
              <span>
                <i></i>
                Entry logged
              </span>
              <span class="legend-today">Ã¢â€”Â¯ Today</span>
            </div>
          </section>
          <section class="recent-section" id="recent">
            <div class="section-heading">
              <div>
                <div class="eyebrow dark">MOMENTS WORTH KEEPING</div>
                <h2>Recent entries</h2>
              </div>
              <span class="recent-count">${entries.length} TOTAL</span>
            </div>
            <div class="recent-list">
              ${
                recent.length
                  ? recent
                      .map(
                        (item) => html`
                          <button class="recent-item" data-date="${item.entry_date}">
                            <span class="recent-date">
                              <strong>
                                ${new Date(item.entry_date + 'T12:00').getDate()}
                              </strong>
                              <small>
                                ${new Date(item.entry_date + 'T12:00').toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
                              </small>
                            </span>
                            <span class="recent-body">
                              <strong>${escapeHtml(dateLabel(item.entry_date))}</strong>
                              <small>${escapeHtml(item.activities)}</small>
                            </span>
                            <span class="recent-hours">${Number(item.hours)}h</span>
                            <span class="recent-arrow">${icon('ArrowUpRight', 18)}</span>
                          </button>
                        `
                      )
                      .join('')
                  : '<div class="no-recent">Your journey starts with a single entry.</div>'
              }
            </div>
          </section>
        </div>
      </main>
    </div>
    <dialog id="focus-dialog" aria-label="Closer look">
      <div class="modal-top">
        <div>
          <div class="eyebrow dark">A CLOSER LOOK</div>
          <h2 id="focus-date"></h2>
        </div>
        <button type="button" class="close-button" id="close-focus" aria-label="Close">
          ${icon('X', 20)}
        </button>
      </div>
      <div id="focus-content"></div>
      <button type="button" class="primary-button" id="focus-action"></button>
    </dialog>
    <dialog id="entry-dialog">
      <form id="entry-form">
        <div class="modal-top">
          <div>
            <div class="eyebrow dark">CAPTURE THE MOMENT</div>
            <h2>Daily entry</h2>
          </div>
          <button type="button" class="close-button" id="close-dialog" aria-label="Close">
            ${icon('X', 20)}
          </button>
        </div>
        <label>
          Date
          <input type="date" name="date" required />
        </label>
        <label>
          What did you work on?
          <textarea
            name="activities"
            rows="6"
            maxlength="5000"
            placeholder="The tasks, discoveries, and little wins of the day..."
            required
          ></textarea>
        </label>
        <label>
          Hours worked
          <input
            type="number"
            name="hours"
            min="0"
            max="24"
            step="0.01"
            placeholder="e.g. 8"
            required
          />
        </label>
        <div class="modal-error" role="alert"></div>
        <div class="modal-actions">
          <button type="button" class="delete-button" id="delete-entry">
            Delete entry
          </button>
          <button type="submit" class="primary-button">
            Save entry ${icon('ArrowUpRight', 18)}
          </button>
        </div>
      </form>
    </dialog>
    <dialog
      id="confirm-delete-dialog"
      class="confirm-dialog"
      aria-labelledby="confirm-delete-title"
    >
      <div class="eyebrow dark">PLEASE CONFIRM</div>
      <h2 id="confirm-delete-title">Delete entry?</h2>
      <p>This entry will be permanently removed.</p>
      <div class="modal-error" role="alert"></div>
      <div class="confirm-actions">
        <button type="button" id="cancel-delete">Cancel</button>
        <button type="button" class="danger-button" id="confirm-delete">
          Delete entry
        </button>
      </div>
    </dialog>
  `
  mountNavigation('overview')
  document.querySelectorAll('.gallery-mobile').forEach(button => {
    button.onclick = () => openWorkspace(
      button.id === 'leader-mobile' ? 'leaderboard' : 'gallery'
    )
  })
  document.querySelector('.profile-trigger').onclick = () =>
    openProfile({
      db,
      session,
      avatarUrl,
      escapeHtml,
      onSaved: async (data) => {
        avatarUrl = data.avatarUrl || '/mark.jpg'
        avatarRefreshAt = Date.now() + 3000000
        const { data: refreshed } = await db.auth.refreshSession()
        session = refreshed.session || session
        dashboard()
      },
      onSignOut: signOut,
    })
  document.querySelector('#new-entry').onclick = () => openEditor(today)
  document.querySelector('#export-entries').onclick = () => exportMonthlyWorkbook(entries, month, session.user.email)
  document.querySelector('#calendar-year').onchange = (e) =>
    setCalendarMonth(Number(e.target.value), Number(month.slice(5)))
  document.querySelector('#calendar-month').onchange = (e) =>
    setCalendarMonth(Number(month.slice(0, 4)), Number(e.target.value))
  document
    .querySelectorAll('.calendar-day,.recent-item')
    .forEach((el) => (el.onclick = () => openFocus(el.dataset.date)))
  document.querySelector('#close-focus').onclick = () =>
    document.querySelector('#focus-dialog').close()
  document.querySelector('#close-dialog').onclick = () => dismissEntry()
  document.querySelector('#entry-dialog').oncancel = (e) => {
    e.preventDefault()
    dismissEntry()
  }
  document.querySelector('#entry-form').onsubmit = saveEntry
  document.querySelector('#delete-entry').onclick = () => {
    const dialog = document.querySelector('#confirm-delete-dialog')
    dialog.querySelector('#confirm-delete-title').textContent =
      `Delete ${dateLabel(document.querySelector('#entry-form').dataset.original)}?`
    dialog.querySelector('.modal-error').textContent = ''
    dialog.querySelector('#confirm-delete').disabled = false
    dialog.showModal()
  }
  document.querySelector('#cancel-delete').onclick = () =>
    document.querySelector('#confirm-delete-dialog').close()
  document.querySelector('#confirm-delete').onclick = deleteEntry
}
function openFocus(date) {
  selectedDate = date
  document
    .querySelectorAll('.calendar-day')
    .forEach((el) =>
      el.classList.toggle(
        'is-selected',
        el.classList.contains('has-entry') && el.dataset.date === date
      )
    )
  const item = entries.find((e) => e.entry_date === date),
    dialog = document.querySelector('#focus-dialog'),
    action = document.querySelector('#focus-action')
  document.querySelector('#focus-date').textContent = dateLabel(date)
  document.querySelector('#focus-content').innerHTML = item
    ? html`
        <span class="entry-hours">${Number(item.hours)} HOURS LOGGED</span>
        <p class="focus-activities">${escapeHtml(item.activities)}</p>
      `
    : html`
        <div class="focus-empty">
          <div class="empty-illustration">
            ${icon('NotebookPen', 34)}
            <span>&#x2726;</span>
          </div>
          <h3>A fresh page awaits.</h3>
          <p>Capture what you worked on, what you learned, and how you grew.</p>
        </div>
      `
  action.innerHTML = item
    ? `Edit this entry ${icon('ArrowUpRight', 17)}`
    : `Add an entry ${icon('ArrowUpRight', 17)}`
  action.onclick = () => {
    dialog.close()
    openEditor(date)
  }
  dialog.showModal()
}
function setCalendarMonth(year, monthNumber) {
  month = `${year}-${String(monthNumber).padStart(2, '0')}`
  selectedDate = month === today.slice(0, 7) ? today : `${month}-01`
  dashboard()
}
function dismissEntry() {
  const form = document.querySelector('#entry-form'),
    dirty =
      form.date.value !== form.dataset.original ||
      form.activities.value !== form.dataset.initialActivities ||
      form.hours.value !== form.dataset.initialHours
  if (dirty && !window.confirm('Discard unsaved entry changes?')) return
  document.querySelector('#entry-dialog').close()
}
function openEditor(date) {
  const item = entries.find((e) => e.entry_date === date),
    form = document.querySelector('#entry-form')
  form.date.value = date
  form.activities.value = item?.activities || ''
  form.hours.value = item?.hours ?? ''
  form.dataset.original = date
  form.dataset.initialActivities = form.activities.value
  form.dataset.initialHours = form.hours.value
  document.querySelector('#delete-entry').hidden = !item
  form.querySelector('.modal-error').textContent = ''
  document.querySelector('#entry-dialog').showModal()
}
async function saveEntry(e) {
  e.preventDefault()
  const form = e.target,
    date = form.date.value,
    activities = form.activities.value.trim(),
    hours = Number(form.hours.value),
    old = form.dataset.original,
    error = form.querySelector('.modal-error'),
    button = form.querySelector('[type=submit]')
  if (!activities || !Number.isFinite(hours) || hours < 0 || hours > 24) {
    error.textContent = 'Add an activity and hours between 0 and 24.'
    return
  }
  if (date !== old && entries.some((e) => e.entry_date === date)) {
    error.textContent = 'An entry already exists for that date.'
    return
  }
  button.disabled = true
  const prior = entries.find((e) => e.entry_date === old)
  if (prior) {
    const { error: err } = await db
      .from('entries')
      .update({
        entry_date: date,
        activities,
        hours,
        updated_at: new Date().toISOString(),
      })
      .eq('id', prior.id)
    if (err) {
      error.textContent = err.message
      button.disabled = false
      return
    }
  } else {
    const { error: err } = await db
      .from('entries')
      .insert({ user_id: session.user.id, entry_date: date, activities, hours })
    if (err) {
      error.textContent = err.message
      button.disabled = false
      return
    }
  }
  await loadEntries()
  selectedDate = date
  month = date.slice(0, 7)
  document.querySelector('#entry-dialog').close()
  dashboard()
}
async function deleteEntry() {
  const dialog = document.querySelector('#confirm-delete-dialog'),
    date = document.querySelector('#entry-form').dataset.original,
    item = entries.find((e) => e.entry_date === date),
    btn = document.querySelector('#confirm-delete')
  if (!item) {
    dialog.querySelector('.modal-error').textContent = 'This entry no longer exists.'
    return
  }
  btn.disabled = true
  const { error } = await db.from('entries').delete().eq('id', item.id)
  if (error) {
    dialog.querySelector('.modal-error').textContent = error.message
    btn.disabled = false
    return
  }
  await loadEntries()
  dialog.close()
  document.querySelector('#entry-dialog').close()
  dashboard()
}
if (db) {
  db.auth.getSession().then(async ({ data }) => {
    session = data.session
    if (session) {
      await loadEntries()
      await checkAdmin()
      await loadProfileAvatar()
      if (isAdmin) openWorkspace('admin')
      else dashboard()
    } else authPage()
  })
} else authPage()
import { curtainSwipe } from './curtain-swipe.js'
