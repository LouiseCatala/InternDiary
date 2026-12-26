export function setupDiary() {
  const diary = document.querySelector('.diary3d')
  const control = diary.querySelector('.diary-control')
  const spread = diary.querySelector('.diary-spread')
  const right = diary.querySelector('.diary-right')
  const caption = diary.querySelector('.diary-saved-caption')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wait = ms => new Promise(resolve => setTimeout(resolve, reduced ? 0 : ms))
  const images = new Map()
  let index = -1
  let busy = false

  const loaded = fetch('/api/book-photo')
    .then(response => response.ok ? response.json() : null)
    .then(data => Array.isArray(data?.photos) ? data.photos : [])
    .catch(() => [])

  // Keep the decoded image element itself, so turning never swaps in an undecoded copy.
  const prepare = photo => {
    if (!photo) return Promise.resolve(null)
    if (!images.has(photo.photoUrl)) {
      const img = new Image()
      img.alt = 'OJT Gallery photo'
      img.decoding = 'async'
      img.src = photo.photoUrl
      images.set(photo.photoUrl, img.decode().then(() => img).catch(() => null))
    }
    return images.get(photo.photoUrl)
  }
  const setCaption = photo => {
    caption.textContent = photo.caption || ''
    caption.hidden = !photo.caption
  }
  const show = (photo, img) => {
    right.replaceChildren(img)
    setCaption(photo)
  }
  const turn = async (photo, img) => {
    if (reduced || !Element.prototype.animate) { show(photo, img); return }
    const leaf = document.createElement('div')
    leaf.className = 'diary-turning-leaf'
    leaf.setAttribute('aria-hidden', 'true')
    const front = document.createElement('div')
    front.className = 'diary-turning-front'
    const back = document.createElement('div')
    back.className = 'diary-turning-back'
    const note = document.createElement('div')
    note.className = 'diary-book-caption'
    const text = document.createElement('span')
    text.className = 'diary-saved-caption'
    text.textContent = photo.caption || ''
    note.append(text)
    back.append(note)
    leaf.append(front, back)
    spread.append(leaf)
    front.append(...right.childNodes)
    show(photo, img)
    try {
      await leaf.animate(
        [
          { transform: 'translateZ(18px) rotateY(0deg)' },
          { transform: 'translateZ(18px) rotateY(-180deg)' },
        ],
        { duration: 850, easing: 'cubic-bezier(.36,.08,.22,1)', fill: 'both' }
      ).finished
    } catch {
      // The next decoded page is already in place if motion is interrupted.
    } finally {
      leaf.remove()
    }
  }
  const close = async () => {
    diary.dataset.closing = 'true'
    diary.dataset.page = '0'
    control.setAttribute('aria-label', 'Open diary')
    index = -1
    await wait(850)
    right.replaceChildren()
    caption.textContent = ''
    caption.hidden = true
    spread.querySelectorAll('.diary-turning-leaf').forEach(leaf => leaf.remove())
    delete diary.dataset.closing
  }
  control.onclick = async () => {
    if (busy) return
    busy = true
    try {
      const photos = await loaded
      if (!diary.isConnected || !photos.length) return
      let next = index + 1
      let img = null
      while (next < photos.length && !img) {
        img = await prepare(photos[next])
        if (!img) next++
      }
      if (!diary.isConnected) return
      if (!img) {
        if (index >= 0) await close()
        return
      }
      if (index < 0) {
        show(photos[next], img)
        diary.dataset.page = '1'
        await wait(1300)
      } else {
        await turn(photos[next], img)
      }
      index = next
      control.setAttribute('aria-label', index + 1 < photos.length ? 'Turn to next photo' : 'Close diary')
      prepare(photos[index + 1])
    } finally {
      busy = false
    }
  }
}
