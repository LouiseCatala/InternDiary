export async function showAdminPage({ app, logo, icon, escapeHtml, adminRequest, dashboard, signOut, mountNavigation }, page = 1) {
  app.innerHTML = `<div class="dashboard"><aside class="sidebar"><div class="brand">${logo}</div><div class="sidebar-caption">ADMIN</div><nav><button id="back-dashboard">${icon('ArrowLeft',19)} Overview</button><button class="nav-active">${icon('Users',19)} Users</button></nav><div class="sidebar-grow"></div><button class="sidebar-signout signout">${icon('LogOut',18)} Sign out</button></aside><main class="dashboard-main"><header class="dash-top"><div class="dash-mobile-brand brand">${logo}</div><div class="top-label">ADMIN <span>/</span> USERS</div><button id="back-mobile" class="admin-back">Back to overview</button></header><div class="dashboard-content"><div class="greeting"><div><div class="eyebrow dark">ACCOUNT MANAGEMENT</div><h1>Admin panel.</h1><p>Manage user accounts and reset passwords.</p></div></div><section class="surface admin-surface"><h2>Users</h2><div id="admin-message" role="status">Loading users…</div><div id="admin-users"></div><div class="admin-pager"><button id="admin-prev" type="button">Previous</button><span id="admin-page"></span><button id="admin-next" type="button">Next</button></div></section></div></main></div><dialog id="password-dialog"><form id="password-form"><div class="modal-top"><div><div class="eyebrow dark">ACCOUNT MANAGEMENT</div><h2>Set password</h2></div><button type="button" class="close-button" id="close-password" aria-label="Close">${icon('X',20)}</button></div><p id="password-user"></p><label>New password<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="72" required></label><div class="modal-error" role="alert"></div><button type="submit" class="primary-button">Save new password</button></form></dialog>`
  document.querySelector('#back-dashboard').onclick = dashboard
  document.querySelector('#back-mobile').onclick = dashboard
  document.querySelector('.signout').onclick = signOut
  document.querySelector('#close-password').onclick = () => document.querySelector('#password-dialog').close()
  mountNavigation?.('admin')
  const message = document.querySelector('#admin-message')
  try {
    const data = await adminRequest('GET', null, page)
    message.textContent = data.users.length ? '' : 'No users on this page.'
    document.querySelector('#admin-users').innerHTML = data.users.map(u => `<div class="admin-user"><div><strong>${escapeHtml(u.email || 'No email')}</strong><small>Joined ${new Date(u.created_at).toLocaleDateString()} · ${u.last_sign_in_at ? 'Last sign in ' + new Date(u.last_sign_in_at).toLocaleDateString() : 'Never signed in'}</small></div><button type="button" data-id="${u.id}" data-email="${escapeHtml(u.email || '')}">Set password</button></div>`).join('')
    document.querySelector('#admin-page').textContent = `Page ${page}`
    const prev = document.querySelector('#admin-prev'), next = document.querySelector('#admin-next')
    prev.disabled = page === 1; next.disabled = !data.hasMore
    prev.onclick = () => showAdminPage({ app, logo, icon, escapeHtml, adminRequest, dashboard, signOut, mountNavigation }, page - 1)
    next.onclick = () => showAdminPage({ app, logo, icon, escapeHtml, adminRequest, dashboard, signOut, mountNavigation }, page + 1)
    document.querySelectorAll('.admin-user button').forEach(button => button.onclick = () => {
      const form = document.querySelector('#password-form')
      form.reset(); form.dataset.userId = button.dataset.id
      document.querySelector('#password-user').textContent = button.dataset.email
      form.querySelector('.modal-error').textContent = ''
      document.querySelector('#password-dialog').showModal()
    })
  } catch (error) { message.textContent = error.message }
  document.querySelector('#password-form').onsubmit = async e => {
    e.preventDefault()
    if (!window.confirm(`Change the password for ${document.querySelector('#password-user').textContent}?`)) return
    const form = e.target, button = form.querySelector('[type=submit]'), error = form.querySelector('.modal-error')
    button.disabled = true; error.textContent = ''
    try { await adminRequest('POST', { userId: form.dataset.userId, password: form.password.value }); document.querySelector('#password-dialog').close(); message.textContent = 'Password updated.' }
    catch (reason) { error.textContent = reason.message }
    finally { button.disabled = false }
  }
}
