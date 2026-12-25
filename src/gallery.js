import './gallery.css'

export function showGallery({ app, logo, icon, db, dashboard, signOut }) {
  app.innerHTML = `<div class="dashboard"><aside class="sidebar"><div class="brand">${logo}</div><div class="sidebar-caption">YOUR WORKSPACE</div><nav><button id="gallery-back">${icon('LayoutDashboard',19)} Overview</button></nav><div class="sidebar-grow"></div><button type="button" class="sidebar-motivation gallery-card" aria-current="page"><span>${icon('Image',24)}</span><strong>OJT Gallery</strong><p>View your internship photo.</p></button><button class="sidebar-signout signout">${icon('LogOut',18)} Sign out</button></aside><main class="dashboard-main"><div class="dashboard-content gallery-layout"><button id="gallery-mobile-back" class="admin-back">Back to overview</button><header class="gallery-heading"><div class="eyebrow dark">YOUR MEMORY SPACE</div><h1>OJT Gallery<span>.</span></h1><p>Keep one photo from your internship close at hand.</p></header><div class="gallery-grid"><section class="gallery-frame" aria-label="Photo display"><div class="gallery-frame-top"><span>PHOTO 01</span><span>PERSONAL COLLECTION</span></div><div id="gallery-preview" class="gallery-display"></div><div class="gallery-frame-caption"><strong>My OJT memory</strong><span>One photo per account</span></div></section><section class="gallery-controls"><div class="gallery-control-icon">${icon('Image',24)}</div><div class="eyebrow dark">PHOTO SETTINGS</div><h2>Update your photo</h2><p>Choose an image to add to your gallery. Saving a new photo replaces the previous one.</p><button id="gallery-edit" class="primary-button" type="button" hidden>Edit photo</button><form id="gallery-form" hidden><label class="gallery-picker"><span>Choose image</span><input name="photo" type="file" accept="image/*"></label><div class="gallery-file-name">No file selected</div><div class="modal-error" role="alert"></div><div class="gallery-actions"><button id="gallery-rotate" type="button" disabled>Rotate</button><button id="gallery-cancel" type="button">Cancel</button></div><button class="primary-button" type="submit">Save photo</button></form></section></div></div></main></div>`
  document.querySelector('#gallery-back').onclick = dashboard
  document.querySelector('#gallery-mobile-back').onclick = dashboard
  document.querySelector('.signout').onclick = signOut
  const preview = document.querySelector('#gallery-preview'), form = document.querySelector('#gallery-form')
  const edit = document.querySelector('#gallery-edit'), cancel = document.querySelector('#gallery-cancel'), rotate = document.querySelector('#gallery-rotate')
  const message = form.querySelector('.modal-error'), filename = form.querySelector('.gallery-file-name')
  let savedUrl = null, source = null, turns = 0
  const display = url => {
    preview.replaceChildren()
    if (url) { const img = document.createElement('img'); img.src = url; img.alt = 'Your OJT photo'; preview.append(img) }
    else { const empty = document.createElement('div'); empty.className = 'gallery-empty'; empty.innerHTML = `${icon('Image',32)}<strong>Your photo goes here</strong><span>Add a memory using the photo settings.</span>`; preview.append(empty) }
  }
  const request = async image => {
    const { data: { session } } = await db.auth.getSession()
    const response = await fetch('/api/gallery', { method: image ? 'POST' : 'GET', headers: { Authorization: `Bearer ${session?.access_token || ''}`, ...(image ? { 'Content-Type': 'application/json' } : {}) }, body: image ? JSON.stringify({ image }) : undefined })
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Gallery service is unavailable. Restart the local dev server.')
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Gallery request failed')
    return data.photoUrl
  }
  const release = () => { if (source?.startsWith('blob:')) URL.revokeObjectURL(source); source = null }
  const finish = () => {
    release(); turns = 0; form.reset(); form.hidden = true; edit.hidden = false
    edit.textContent = savedUrl ? 'Edit photo' : 'Add photo'
    filename.textContent = 'No file selected'; message.textContent = ''; display(savedUrl)
  }
  const previewRotation = async () => {
    if (!source) return
    const img = new Image()
    img.crossOrigin = 'anonymous'; img.src = source
    await img.decode()
    const canvas = document.createElement('canvas'), scale = Math.min(1, 900 / Math.max(img.width, img.height))
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale))
    canvas.width = turns % 2 ? h : w; canvas.height = turns % 2 ? w : h
    const ctx = canvas.getContext('2d')
    ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(turns * Math.PI / 2)
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    return canvas.toDataURL('image/jpeg', 0.7)
  }
  display(null); edit.hidden = true
  request().then(url => { savedUrl = url; finish() }).catch(error => { edit.hidden = true; preview.textContent = error.message })
  edit.onclick = () => {
    edit.hidden = true; form.hidden = false; source = savedUrl; turns = 0
    rotate.disabled = !source; message.textContent = ''
  }
  cancel.onclick = finish
  form.photo.onchange = () => {
    const file = form.photo.files[0]
    if (!file) return
    if (file.size > 10000000) { message.textContent = 'Choose an image under 10 MB'; form.photo.value = ''; return }
    release(); source = URL.createObjectURL(file); turns = 0; rotate.disabled = false
    filename.textContent = file.name; message.textContent = ''; display(source)
  }
  rotate.onclick = async () => {
    try { turns = (turns + 1) % 4; display(await previewRotation()); message.textContent = '' }
    catch { message.textContent = 'Could not edit this image. Choose a replacement photo.' }
  }
  form.onsubmit = async event => {
    event.preventDefault(); message.textContent = ''
    const button = form.querySelector('[type="submit"]')
    if (!source) { message.textContent = 'Choose a photo first.'; return }
    button.disabled = true
    try {
      let image = await previewRotation()
      if (image.length > 349000) {
        const img = new Image(); img.src = image; await img.decode()
        const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height
        canvas.getContext('2d').drawImage(img, 0, 0)
        for (const quality of [0.5, 0.3, 0.15]) { image = canvas.toDataURL('image/jpeg', quality); if (image.length <= 349000) break }
      }
      if (image.length > 349000) throw new Error('Photo is too large. Choose a smaller image.')
      const url = await request(image)
      if (!url) throw new Error('Photo saved but could not be loaded. Refresh the page.')
      savedUrl = url; finish(); edit.textContent = 'Photo saved · Edit photo'
    } catch (error) { message.textContent = error.message }
    finally { button.disabled = false }
  }
}
