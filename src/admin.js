export async function showAdminPage(options, state = { view: 'users', page: 1 }) {
  const { app, icon, escapeHtml, adminRequest, mountNavigation, openWorkspace } = options
  const { view, page = 1, id } = state
  const root = document.createElement('div')
  root.className = 'dashboard'
  root.innerHTML = `
    <aside class="sidebar"></aside>
    <main class="dashboard-main">
      <div class="dashboard-content admin-workspace gallery-layout">
        <header class="admin-workspace-heading"></header>
        <div class="admin-workspace-body" role="status">Loading…</div>
      </div>
    </main>
    <dialog class="admin-tool-dialog" id="admin-edit-photo">
      <form>
        <h2>Edit gallery photo</h2>
        <label>Replace image (optional)<input type="file" name="photo" accept="image/*"></label>
        <label>Caption<textarea name="caption" maxlength="240" rows="4"></textarea></label>
        <p class="modal-error" role="alert"></p>
        <div class="admin-tool-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" class="primary-button">Review changes</button>
        </div>
      </form>
    </dialog>
    <dialog class="admin-tool-dialog" id="admin-confirm">
      <h2>Confirm change</h2><p data-description></p>
      <div class="admin-tool-actions">
        <button type="button" data-no>Cancel</button>
        <button type="button" class="primary-button" data-yes>Confirm</button>
      </div>
    </dialog>`
  app.replaceChildren(root)
  mountNavigation(view === 'gallery' ? 'admin-gallery' : 'admin')
  const heading = root.querySelector('.admin-workspace-heading')
  const body = root.querySelector('.admin-workspace-body')
  const title = view === 'gallery' ? 'OJT Gallery' : view === 'user' ? 'User overview' : 'Admin panel'
  heading.classList.add('gallery-heading')
  heading.innerHTML = `<div class="eyebrow dark">${view === 'gallery' ? 'ADMIN COLLECTION' : 'ADMIN WORKSPACE'}</div>
    <h1>${title}<span>.</span></h1>`
  if (view === 'user') {
    const back = document.createElement('button')
    back.textContent = 'Back to users'
    back.className = 'admin-tool-back'
    back.onclick = () => openWorkspace('admin')
    heading.append(back)
  }
  const request = (method, payload, query = {}) => adminRequest(
    method, payload, page, false, view === 'users' ? {} : { view, ...query }
  )
  const confirm = description => new Promise(resolve => {
    const dialog = root.querySelector('#admin-confirm')
    dialog.querySelector('[data-description]').textContent = description
    const finish = value => { dialog.close(); resolve(value) }
    dialog.querySelector('[data-no]').onclick = () => finish(false)
    dialog.querySelector('[data-yes]').onclick = () => finish(true)
    dialog.oncancel = event => { event.preventDefault(); finish(false) }
    dialog.showModal()
  })
  const jpeg = async file => {
    if (!file) return undefined
    if (file.size > 10000000) throw new Error('Choose an image under 10 MB')
    const bitmap = await createImageBitmap(file)
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of [.7, .5, .3, .15]) {
        const image = canvas.toDataURL('image/jpeg', quality)
        if (image.length <= 349000) return image
      }
      throw new Error('Image is too large')
    } finally { bitmap.close() }
  }
  const editPhoto = photo => {
    const dialog = root.querySelector('#admin-edit-photo')
    const form = dialog.querySelector('form')
    form.reset()
    form.caption.value = photo.caption
    form.querySelector('.modal-error').textContent = ''
    form.querySelector('[data-cancel]').onclick = () => dialog.close()
    form.onsubmit = async event => {
      event.preventDefault()
      const error = form.querySelector('.modal-error')
      try {
        const image = await jpeg(form.photo.files[0])
        if (!await confirm('Save changes to this user’s gallery photo and caption?')) return
        await request('POST', { action: 'edit', userId: photo.id, caption: form.caption.value, image })
        dialog.close()
        showAdminPage(options, state)
      } catch (reason) { error.textContent = reason.message }
    }
    dialog.showModal()
  }
  const deletePhoto = async photo => {
    if (!await confirm('Permanently delete this user’s gallery photo and its shared book copy?')) return
    try {
      await request('POST', { action: 'delete', userId: photo.id })
      showAdminPage(options, state)
    } catch (error) { body.textContent = error.message }
  }
  const pager = hasMore => {
    const controls = document.createElement('div')
    controls.className = 'admin-pager'
    controls.innerHTML = '<button data-prev>Previous</button><span></span><button data-next>Next</button>'
    controls.querySelector('span').textContent = `Page ${page}`
    controls.querySelector('[data-prev]').disabled = page <= 1
    controls.querySelector('[data-next]').disabled = !hasMore
    controls.querySelector('[data-prev]').onclick = () => showAdminPage(options, { view, page: page - 1 })
    controls.querySelector('[data-next]').onclick = () => showAdminPage(options, { view, page: page + 1 })
    body.append(controls)
  }
  try {
    const data = await request('GET', null, view === 'user' ? { id } : {})
    if (!root.isConnected) return
    body.replaceChildren()
    if (view === 'gallery') {
      const grid = document.createElement('div')
      grid.className = 'admin-gallery-grid'
      body.append(grid)
      for (const photo of data.photos) {
        const card = document.createElement('article')
        card.className = 'gallery-frame admin-gallery-frame'
        card.innerHTML = `<div class="gallery-frame-top"><span>OJT PHOTO</span><span>ACCOUNT COLLECTION</span></div>
          <div class="gallery-memory">
            <div class="gallery-frame-caption"><span>CAPTION</span>
              <strong>${escapeHtml(photo.caption || 'No caption')}</strong>
              <span>${escapeHtml(photo.name)}</span></div>
            <div class="gallery-display"><img src="${escapeHtml(photo.photoUrl)}" alt="OJT photo"></div>
          </div>
          <div class="admin-tool-actions"><button data-edit>Edit photo</button><button data-delete>Delete</button></div>`
        card.querySelector('[data-edit]').onclick = () => editPhoto(photo)
        card.querySelector('[data-delete]').onclick = () => deletePhoto(photo)
        grid.append(card)
      }
      if (!data.photos.length) grid.textContent = 'No photos on this page.'
      pager(data.hasMore)
    } else if (view === 'user') {
      const user = data.user
      body.innerHTML = `<section class="surface admin-user-detail">
        <img class="leader-avatar" src="${escapeHtml(user.avatarUrl || '/mark.jpg')}" alt="">
        <h2>${escapeHtml(user.name)}</h2><p>${escapeHtml(user.email || '')}</p>
        <div class="admin-detail-stats"><strong>${data.hours} total hours</strong>
          <strong>${data.entries.length} days logged</strong></div>
        <h3>Daily entries</h3>
        ${data.entries.length ? data.entries.map(entry => `<article class="admin-entry">
          <strong>${escapeHtml(entry.entry_date)} · ${Number(entry.hours)} hrs</strong>
          <p>${escapeHtml(entry.activities)}</p></article>`).join('') : '<p>No entries yet.</p>'}
      </section>`
    } else {
      body.innerHTML = '<section class="surface admin-surface"><h2>Users</h2><div class="admin-user-list"></div></section>'
      const list = body.querySelector('.admin-user-list')
      for (const user of data.users) {
        const row = document.createElement('div')
        row.className = 'admin-user'
        row.innerHTML = `<button class="admin-user-open"><strong>${escapeHtml(user.email || 'User')}</strong>
          <small>Joined ${escapeHtml(new Date(user.created_at).toLocaleDateString())}</small></button>
          <button data-password>Set password</button>`
        row.querySelector('.admin-user-open').onclick = () => openWorkspace('admin-user', user.id)
        row.querySelector('[data-password]').onclick = () => {
          openPassword(user)
        }
        list.append(row)
      }
      if (!data.users.length) list.textContent = 'No users on this page.'
      pager(data.hasMore)
    }
  } catch (error) { if (root.isConnected) body.textContent = error.message }

  function openPassword(user) {
    const dialog = document.createElement('dialog')
    dialog.className = 'admin-tool-dialog'
    dialog.innerHTML = `<form><h2>Set password</h2>
      <label>New password<input name="password" type="password" minlength="12" maxlength="72" required autocomplete="new-password"></label>
      <p class="modal-error" role="alert"></p>
      <div class="admin-tool-actions"><button type="button" data-cancel>Cancel</button>
      <button class="primary-button" type="submit">Review change</button></div></form>`
    root.append(dialog)
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close()
    dialog.onclose = () => dialog.remove()
    dialog.querySelector('form').onsubmit = async event => {
      event.preventDefault()
      if (!await confirm(`Change the password for ${user.email || 'this user'}?`)) return
      try {
        await adminRequest('POST', { userId: user.id, password: event.target.password.value })
        dialog.close()
      } catch (error) { dialog.querySelector('.modal-error').textContent = error.message }
    }
    dialog.showModal()
  }
}
