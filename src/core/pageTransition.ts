// A rapid second navigation can hide the document before the snapshot is ready.
// The native navigation still completes. Surface unexpected transition failures.
function followTransition(event: PageSwapEvent | PageRevealEvent) {
  const transition = event.viewTransition
  if (!transition) return
  void transition.ready.catch((error: unknown) => {
    if (
      error instanceof DOMException &&
      (error.name === 'AbortError' ||
        (error.name === 'InvalidStateError' && (document.hidden || /skipped/i.test(error.message))))
    )
      return
    throw error
  })
}
window.addEventListener('pageswap', followTransition)
window.addEventListener('pagereveal', followTransition)
