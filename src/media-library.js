import './media-library.css'
import { curtainSwipe } from './curtain-swipe.js'

export function mountMediaLibrary(parent, original, { db, escapeHtml: esc, isAdmin = false }) {
  const tabs = document.createElement('div')
  tabs.className = 'gallery-tabs'
  tabs.innerHTML = '<button type="button" aria-pressed="true">Media Library</button><button type="button" aria-pressed="false">Diary Book</button>'
  if (isAdmin) tabs.lastChild.textContent = 'Gallery management'
  const panel = document.createElement('section')
  panel.className = 'media-library'
  panel.hidden = false
  panel.innerHTML = '<header class="media-toolbar"><button class="primary-button" data-upload>Upload photos</button></header><p data-status role="status"></p><div class="media-grid"></div><button data-more hidden>Load more</button>'
  const heading = parent.querySelector('.gallery-heading, .admin-workspace-heading')
  if (heading) {
    const top = document.createElement('div')
    top.className = 'gallery-page-top'
    heading.before(top)
    top.append(heading, tabs)
  } else original.before(tabs)
  original.after(panel)
  const grid = panel.querySelector('.media-grid')
  const status = panel.querySelector('[data-status]')
  const more = panel.querySelector('[data-more]')
  const bucket = db.storage.from('media-library')
  let viewer, cursor = 0, loading = false, initialized = false
  const message = error => {
    const text = String(error?.message || error || 'Please try again.')
    if (/schema cache|does not exist|bucket not found/i.test(text))
      return 'Media Library setup is pending. Run scripts/media-library.sql in Supabase SQL Editor.'
    return text
  }
  function dialog(html) {
    const el = document.createElement('dialog')
    el.className = 'admin-tool-dialog media-dialog'
    el.innerHTML = html
    document.body.append(el)
    el.onclose = () => el.remove()
    el.showModal()
    return el
  }
  function confirmAction(text) {
    return new Promise(resolve => {
      const el = dialog('<h2>Confirm change</h2><p></p><div class="admin-tool-actions"><button data-no>Cancel</button><button class="primary-button" data-yes>Confirm</button></div>')
      el.querySelector('p').textContent = text
      el.querySelector('[data-no]').onclick = () => el.close()
      el.querySelector('[data-yes]').onclick = () => { resolve(true); el.close() }
      el.onclose = () => { el.remove(); resolve(false) }
    })
  }
  async function download(photo, button) {
    button.disabled = true
    try {
      const { data, error } = await bucket.download(photo.storage_path)
      if (error) throw error
      const url = URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url
      a.download = photo.original_filename.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
      document.body.append(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) { status.textContent = message(error) }
    finally { button.disabled = false }
  }
  function edit(photo) {
    const el = dialog('<form><h2>Edit caption</h2><textarea maxlength="500" rows="5" aria-label="Caption"></textarea><p role="alert"></p><div class="admin-tool-actions"><button type="button">Cancel</button><button type="submit" class="primary-button">Save caption</button></div></form>')
    el.querySelector('textarea').value = photo.caption
    el.querySelector('[type=button]').onclick = () => el.close()
    el.querySelector('form').onsubmit = async event => {
      event.preventDefault()
      if (!await confirmAction('Save this photo’s caption?')) return
      const button = el.querySelector('[type=submit]')
      button.disabled = true
      try {
        const { data, error } = await db.from('media_library').update({ caption: el.querySelector('textarea').value.trim() }).eq('id', photo.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('This photo is no longer available to edit.')
        el.close(); await load(true)
      } catch (error) { el.querySelector('[role=alert]').textContent = message(error) }
      finally { button.disabled = false }
    }
  }
  async function remove(photo, button) {
    if (!await confirmAction('Delete this photo from the shared library? Everyone will lose access to it.')) return
    button.disabled = true
    try {
      const { error } = await bucket.remove([photo.storage_path])
      if (error) throw error
      const result = await db.from('media_library').delete().eq('id', photo.id).select('id')
      if (result.error) throw result.error
      if (!result.data?.length) throw new Error('Could not remove the photo record. Refresh and try again.')
      await load(true)
    } catch (error) { status.textContent = message(error) }
    finally { button.disabled = false }
  }
  async function preview(photo) {
    const el = dialog('<button class="media-close" aria-label="Close preview">Close</button><div data-photo></div><h2></h2><p data-caption></p><button class="primary-button" data-download>Download original</button>')
    el.querySelector('.media-close').onclick = () => el.close()
    el.querySelector('h2').textContent = photo.uploader_name
    el.querySelector('[data-caption]').textContent = photo.caption
    el.querySelector('[data-download]').onclick = event => download(photo, event.currentTarget)
    const { data, error } = await bucket.createSignedUrl(photo.storage_path, 3600)
    if (!el.isConnected) return
    if (error) { el.querySelector('[data-photo]').textContent = message(error); return }
    const image = new Image()
    image.alt = photo.caption || photo.original_filename
    image.src = data.signedUrl
    el.querySelector('[data-photo]').append(image)
  }
  async function load(reset = false) {
    if (loading) return
    loading = true; more.disabled = true
    if (reset) { cursor = 0; grid.replaceChildren() }
    status.textContent = 'Loading photos…'
    try {
      const { data: auth } = await db.auth.getUser()
      viewer = auth.user?.id
      const { data: photos, error } = await db.from('media_library').select('*')
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(cursor, cursor + 23)
      if (error) throw error
      const signed = photos.length ? await bucket.createSignedUrls(photos.map(p => p.storage_path), 3600) : { data: [] }
      if (signed.error) throw signed.error
      if (!parent.isConnected) return
      photos.forEach((photo, i) => {
        const card = document.createElement('article')
        card.className = 'media-card'
        card.innerHTML = '<button class="media-photo" aria-label="Open photo"></button><div class="media-card-body"><strong>' + esc(photo.uploader_name) + '</strong><small>' + esc(new Date(photo.created_at).toLocaleDateString()) + '</small><p>' + esc(photo.caption) + '</p><div class="media-actions"><button data-download>Download</button></div></div>'
        const url = signed.data?.[i]?.signedUrl
        if (url) {
          const img = new Image(); img.loading = 'lazy'; img.src = url
          img.alt = photo.caption || photo.original_filename
          card.querySelector('.media-photo').append(img)
        } else card.querySelector('.media-photo').textContent = 'Preview unavailable'
        card.querySelector('.media-photo').onclick = () => preview(photo)
        card.querySelector('[data-download]').onclick = event => download(photo, event.currentTarget)
        if (photo.uploaded_by === viewer || isAdmin) {
          const actions = card.querySelector('.media-actions')
          const editButton = document.createElement('button'); editButton.textContent = 'Edit'
          editButton.onclick = () => edit(photo)
          const deleteButton = document.createElement('button'); deleteButton.textContent = 'Delete'
          deleteButton.onclick = () => remove(photo, deleteButton)
          actions.append(editButton, deleteButton)
        }
        grid.append(card)
      })
      cursor += photos.length
      panel.classList.toggle('has-photos', cursor > 0)
      more.hidden = photos.length < 24
      status.textContent = cursor ? '' : 'No shared photos yet. Add the first moment.'
    } catch (error) { status.textContent = message(error) }
    finally { loading = false; more.disabled = false }
  }
  panel.querySelector('[data-upload]').onclick = () => {
    const el = dialog('<form><h2>Share your OJT photos</h2><p>this shit was made so that u dont have to remind someone to send a photo</p><input type="file" multiple hidden accept="image/jpeg,image/png,image/webp" aria-label="Choose photos"><div class="media-upload-previews"></div><p role="alert"></p><div class="admin-tool-actions"><button type="button">Cancel</button><button type="submit" class="primary-button">Upload photos</button></div></form>')
    const picker = el.querySelector('input'), previews = el.querySelector('.media-upload-previews')
    const errorBox = el.querySelector('[role=alert]')
    let selected = [], working = false
    const release = () => selected.forEach(item => URL.revokeObjectURL(item.url))
    el.onclose = () => { release(); el.remove() }
    el.oncancel = event => { if (working) event.preventDefault() }
    el.querySelector('[type=button]').onclick = () => { if (!working) el.close() }
    picker.onchange = () => {
      release(); selected = []; previews.replaceChildren(); errorBox.textContent = ''
      const files = [...picker.files]
      if (files.length > 10 || files.some(file => !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10485760 || !file.size)) {
        errorBox.textContent = 'Choose up to 10 JPEG, PNG or WebP photos, each under 10 MB.'; return
      }
      files.forEach(file => {
        const url = URL.createObjectURL(file)
        const row = document.createElement('label')
        const img = new Image(); img.src = url; img.alt = file.name
        row.append(img); previews.append(row)
        selected.push({ file, url })
      })
    }
    el.querySelector('form').onsubmit = async event => {
      event.preventDefault()
      if (!selected.length) { picker.click(); return }
      working = true
      el.querySelectorAll('button,input,textarea').forEach(e => e.disabled = true)
      try {
        const { data: { user } } = await db.auth.getUser()
        if (!user) throw new Error('Sign in to upload photos.')
        for (const item of selected.filter(item => !item.saved)) {
          const id = crypto.randomUUID()
          const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[item.file.type]
          const path = user.id + '/' + id + ext
          errorBox.textContent = 'Uploading ' + item.file.name + '…'
          const upload = await bucket.upload(path, item.file, { contentType: item.file.type, upsert: false })
          if (upload.error) throw upload.error
          const record = await db.from('media_library').insert({
            id, uploaded_by: user.id, storage_path: path,
            original_filename: item.file.name.slice(0, 200), caption: '',
            mime_type: item.file.type, file_size: item.file.size,
          })
          if (record.error) {
            await bucket.remove([path])
            throw record.error
          }
          item.saved = true
        }
        el.close(); await load(true)
        const { data: { session } } = await db.auth.getSession()
        const galleryResponse = await fetch('/api/gallery', {
          headers: { Authorization: 'Bearer ' + (session?.access_token || '') },
        }).catch(() => null)
        const gallery = galleryResponse?.ok ? await galleryResponse.json() : null
        if (gallery && !gallery.photoUrl && parent.isConnected) {
          const prompt = dialog('<h2>Want to add a photo in Diary Book?</h2><div class="admin-tool-actions"><button data-no>No</button><button class="primary-button" data-yes>Yes</button></div>')
          prompt.querySelector('[data-no]').onclick = () => prompt.close()
          prompt.querySelector('[data-yes]').onclick = () => {
            prompt.close()
            tabs.querySelectorAll('button')[1].click()
          }
        }
      } catch (error) {
        errorBox.textContent = message(error) + (selected.some(i => i.saved) ? ' Completed uploads are saved. Retry to upload the remaining photos.' : '')
      } finally {
        working = false
        el.querySelectorAll('button,input,textarea').forEach(e => e.disabled = false)
      }
    }
  }
  let activeTab = 0
  const selectTab = index => {
      activeTab = index
      tabs.querySelectorAll('button').forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)))
      original.hidden = index === 0; panel.hidden = index === 1
      if (index === 0 && !initialized) { initialized = true; load() }
  }
  tabs.querySelectorAll('button').forEach((button, index) => {
    button.onclick = () => { if (index !== activeTab) curtainSwipe(() => selectTab(index)) }
  })
  more.onclick = () => load()
  selectTab(0)
}
