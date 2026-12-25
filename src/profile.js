export function openProfile({ db, session, avatarUrl, escapeHtml, onSaved, onSignOut }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'profile-dialog'
  const account = session.user.email === 'sysadmin@interndia.local' ? 'sysadmin' : session.user.email
  dialog.innerHTML = `<form id="profile-form"><div class="modal-top"><div><div class="eyebrow dark">YOUR ACCOUNT</div><h2>Edit profile</h2></div><button type="button" class="close-button" id="close-profile" aria-label="Close">×</button></div><div class="profile-photo-row"><img id="profile-preview" src="${escapeHtml(avatarUrl)}" alt="Current profile photo"><div><strong>Profile photo</strong><label class="photo-picker">Choose photo<input type="file" name="photo" accept="image/*"></label></div></div><label class="profile-field">Display name<input name="fullName" type="text" maxlength="60" autocomplete="name" value="${escapeHtml(session.user.user_metadata?.full_name || '')}" placeholder="Your name"></label><label class="profile-field">Account<input value="${escapeHtml(account || '')}" readonly></label><div class="modal-error" role="alert"></div><div class="profile-actions"><button type="button" class="delete-button" id="profile-signout">Sign out</button><button type="submit" class="primary-button">Save changes</button></div></form>`
  document.body.append(dialog)
  dialog.showModal()
  let previewUrl
  const close = () => { if (dialog.open) dialog.close(); dialog.remove(); if (previewUrl) URL.revokeObjectURL(previewUrl) }
  dialog.addEventListener('close', close, { once: true })
  const initialName = dialog.querySelector('[name="fullName"]').value
  const dismiss = () => { const form = dialog.querySelector('form'); if ((form.fullName.value !== initialName || form.photo.files.length) && !window.confirm('Discard unsaved profile changes?')) return; close() }
  dialog.querySelector('#close-profile').onclick = dismiss
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss() })
  dialog.querySelector('#profile-signout').onclick = async () => { const form = dialog.querySelector('form'); if ((form.fullName.value !== initialName || form.photo.files.length) && !window.confirm('Discard unsaved profile changes and sign out?')) return; close(); await onSignOut() }
  const form = dialog.querySelector('#profile-form')
  form.photo.onchange = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    const file = form.photo.files[0]
    previewUrl = file ? URL.createObjectURL(file) : null
    dialog.querySelector('#profile-preview').src = previewUrl || avatarUrl
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const error = form.querySelector('.modal-error'), button = form.querySelector('[type=submit]')
    error.textContent = ''; button.disabled = true
    try {
      const file = form.photo.files[0]
      if (file && (!file.type.startsWith('image/') || file.size > 5_000_000)) throw new Error('Choose an image smaller than 5 MB')
      const image = file ? await squareJpeg(file) : null
      const { data: { session: current } } = await db.auth.getSession()
      const response = await fetch('/api/profile', { method: 'POST', headers: { Authorization: `Bearer ${current?.access_token || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: form.fullName.value, image }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not save profile')
      close()
      await onSaved(data)
    } catch (reason) { error.textContent = reason.message; button.disabled = false }
  }
}

async function squareJpeg(file) {
  const bitmap = await createImageBitmap(file)
  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally { bitmap.close() }
}
