// Theme is the only preference this site stores.
const root = document.documentElement
const themeKey = 'motif-site-theme'
const systemTheme = matchMedia('(prefers-color-scheme: dark)')
try {
  const saved = localStorage.getItem(themeKey)
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved
} catch {
  // The site also works when storage is unavailable.
}

document.addEventListener('DOMContentLoaded', () => {
  const themeButton = document.querySelector('.theme-toggle')
  const currentTheme = () => root.dataset.theme || (systemTheme.matches ? 'dark' : 'light')
  const syncThemeButton = () => {
    const isDark = currentTheme() === 'dark'
    themeButton.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme')
    themeButton.querySelector('.sun').toggleAttribute('hidden', isDark)
    themeButton.querySelector('.moon').toggleAttribute('hidden', !isDark)
  }
  syncThemeButton()
  themeButton.hidden = false
  systemTheme.addEventListener('change', syncThemeButton)
  themeButton.addEventListener('click', () => {
    root.dataset.theme = currentTheme() === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(themeKey, root.dataset.theme) } catch { /* Keep the current choice. */ }
    syncThemeButton()
  })

  const menu = document.querySelector('.menu-toggle')
  const nav = menu.closest('nav')
  const mobile = matchMedia('(max-width: 760px)')
  const isOpen = () => menu.getAttribute('aria-expanded') === 'true'
  const setOpen = open => menu.setAttribute('aria-expanded', String(open))
  const syncMenu = () => {
    const focusWasInLinks = nav.querySelector('.nav-links').contains(document.activeElement)
    setOpen(false)
    menu.hidden = !mobile.matches
    if (mobile.matches && focusWasInLinks) menu.focus()
  }
  syncMenu()
  mobile.addEventListener('change', syncMenu)
  menu.addEventListener('click', () => setOpen(!isOpen()))
  nav.addEventListener('focusout', event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false)
  })
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) setOpen(false)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false)
      menu.focus()
    }
  })

  document.querySelectorAll('[data-copy]').forEach(button => {
    const target = document.getElementById(button.dataset.copy)
    const text = target.textContent.trim()
    const status = document.createElement('span')
    status.className = 'copy-status'
    status.setAttribute('role', 'status')
    button.before(status)
    button.hidden = false
    button.setAttribute('aria-label', 'Copy ' + target.dataset.label)
    button.addEventListener('click', async () => {
      status.textContent = ''
      try {
        await navigator.clipboard.writeText(text)
        status.textContent = 'Copied'
      } catch {
        status.textContent = 'Select the commands and copy them manually.'
      }
    })
  })
})
