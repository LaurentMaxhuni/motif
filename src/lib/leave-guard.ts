// One page at a time can hold unsaved work. In-app navigation asks before leaving it;
// the page's own beforeunload handler still covers reloads and closing the tab.
let guard: (() => string | null) | null = null

export function setLeaveGuard(check: () => string | null) {
  guard = check
  return () => { if (guard === check) guard = null }
}

export function confirmLeave() {
  const message = guard?.()
  return !message || window.confirm(message)
}
