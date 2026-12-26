export function setupDiary() {
  const diary = document.querySelector('.diary3d')
  const control = diary.querySelector('.diary-control')
  const right = diary.querySelector('.diary-right')
  const caption = diary.querySelector('.diary-saved-caption')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wait = ms => new Promise(resolve => setTimeout(resolve, reduced ? 0 : ms))
  let index = -1
  let busy = false
  const loaded = fetch('/api/book-photo')
    .then(response => response.ok ? response.json() : null)
    .then(data => Array.isArray(data?.photos) ? data.photos : [])
    .catch(() => [])

  const showCaption = photo => {
    caption.textContent = photo.caption || ''
    caption.hidden = !photo.caption
  }
  const show = (photo, updateCaption = true) => {
    const img = document.createElement('img')
    img.alt = 'OJT Gallery photo'
    img.src = photo.photoUrl
    right.replaceChildren(img)
    if (updateCaption) showCaption(photo)
  }
  const preload = photo => {
    if (!photo) return Promise.resolve(false)
    const img = new Image()
    img.src = photo.photoUrl
    return img.decode().then(() => true).catch(() => false)
  }
  const turn = async nextPhoto => {
    if (reduced || !Element.prototype.animate) { show(nextPhoto); return }
    const leaf = document.createElement('div')
    leaf.className = 'diary-turning-leaf'
    const front = document.createElement('div')
    front.className = 'diary-turning-front'
    const img = right.querySelector('img')?.cloneNode()
    if (img) { img.alt = ''; front.append(img) }
    const back = document.createElement('div')
    back.className = 'diary-turning-back'
    leaf.append(front, back)
    diary.querySelector('.diary-spread').append(leaf)
    show(nextPhoto, false)
    try {
      await leaf.animate(
        [
          { transform: 'translateZ(16px) rotateY(0) skewY(0)', offset: 0 },
          { transform: 'translateZ(22px) rotateY(-70deg) skewY(-1deg)', offset: .4 },
          { transform: 'translateZ(22px) rotateY(-120deg) skewY(1deg)', offset: .65 },
          { transform: 'translateZ(16px) rotateY(-180deg) skewY(0)', offset: 1 },
        ],
        { duration: 950, easing: 'cubic-bezier(.35,.04,.16,1)', fill: 'forwards' }
      ).finished
    } catch {
      // Keep the next page visible if the browser cancels the animation.
    } finally {
      showCaption(nextPhoto)
      leaf.remove()
    }
  }
  control.onclick = async () => {
    if (busy) return
    busy = true
    try {
      const photos = await loaded
      if (!diary.isConnected || !photos.length) return
      if (index < 0) {
        if (!await preload(photos[0])) return
        index = 0
        show(photos[index])
        diary.dataset.page = '1'
        control.setAttribute('aria-label', photos.length > 1 ? 'Turn to next photo' : 'Close diary')
        preload(photos[1])
        await wait(1300)
      } else if (index + 1 < photos.length) {
        let next = index + 1
        while (next < photos.length && !await preload(photos[next])) next++
        if (next < photos.length) {
          await turn(photos[next])
          index = next
          control.setAttribute('aria-label', index + 1 < photos.length ? 'Turn to next photo' : 'Close diary')
          preload(photos[index + 1])
        } else {
          diary.dataset.closing = 'true'
          diary.dataset.page = '0'
          index = -1
          control.setAttribute('aria-label', 'Open diary')
          await wait(550)
        }
      } else {
        diary.dataset.closing = 'true'
        diary.dataset.page = '0'
        index = -1
        control.setAttribute('aria-label', 'Open diary')
        await wait(550)
      }
    } finally {
      delete diary.dataset.closing
      busy = false
    }
  }
}
