// Reveal the destination content while the navigation stays in place.
let swiping = false

export async function curtainSwipe(showPage) {
  if (swiping) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const render = () => {
    window.scrollTo(0, 0)
    showPage()
  }
  if (reduced) { render(); return }

  swiping = true
  try {
    if (document.startViewTransition) {
      const transition = document.startViewTransition(render)
      await transition.finished
    } else {
      render()
      const content = document.querySelector('.dashboard-main')
      if (content?.animate) {
        await content.animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          { duration: 700, easing: 'cubic-bezier(.4, 0, .2, 1)' }
        ).finished
      }
    }
  } finally {
    swiping = false
  }
}
