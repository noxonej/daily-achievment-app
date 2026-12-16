import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/space-grotesk/latin-500.css'
import '@fontsource/space-grotesk/latin-600.css'
import '@fontsource/space-grotesk/latin-700.css'
import '@fontsource-variable/manrope'
import '@fontsource-variable/outfit'
import '@fontsource/space-grotesk/latin-ext-500.css'
import '@fontsource/space-grotesk/latin-ext-600.css'
import '@fontsource/space-grotesk/latin-ext-700.css'
import '@fontsource/jersey-15/latin-400.css'
// Lithuanian letters (ą č ę ė į š ų ū ž) live in the latin-ext subset. Each subset has its own
// unicode-range, so phones only download it when such a letter is on screen.
import '@fontsource/jersey-15/latin-ext-400.css'
import '@fontsource/silkscreen/latin-400.css'
// Silkscreen has no Lithuanian letters: Pixelify Sans fills those in, so labels stay pixel.
import '@fontsource/pixelify-sans/latin-ext-400.css'
// Russian (Cyrillic): Pixelify Sans keeps pixel labels and numbers pixel; Manrope covers body text.
import '@fontsource/pixelify-sans/cyrillic-400.css'
import './index.css'
import './lib/startupCleanup'
import './lib/install'
import { startClockGuard } from './lib/clock'
import { requestPersistentStorage } from './lib/persist'
import { guessLanguage } from './lib/i18n'
import { hasDict, loadDict, selectDict } from './lib/tr'
import App from './App.tsx'
import { AuthGate } from './components/AuthGate.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { AppCrash } from './components/AppCrash.tsx'

// Slower Android phones (few cores or little memory): drop the frosted-glass blurs, which have to be
// redrawn on every scroll frame there and were the main cause of scroll lag (2026-11-29).
try {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const android = /Android/i.test(navigator.userAgent)
  if (android && ((nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4)) document.documentElement.dataset.lite = '1'
} catch {
  // optional
}

// Errors nobody caught: written to the console (nothing is sent anywhere).
window.addEventListener('error', (e) => console.error('[Squzo] Uncaught error:', e.error ?? e.message))
window.addEventListener('unhandledrejection', (e) => console.error('[Squzo] Unhandled promise rejection:', e.reason))

// Long-press on a picture: no Save image / Copy menu (Android Chrome, desktop right-click).
// Text fields keep their normal menu so copy and paste still work.
document.addEventListener('contextmenu', (e) => {
  const t = e.target as Element | null
  if (t && t.closest && t.closest('img, svg, canvas, picture, video')) e.preventDefault()
})
document.addEventListener('dragstart', (e) => {
  const t = e.target as Element | null
  if (t && t.closest && t.closest('img, svg, canvas')) e.preventDefault()
})

// Rewards use server-checked time, so moving the phone's clock can't replay days (overhaul stage 1).
startClockGuard()
const render = () =>
  createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary name="App" fallback={() => <AppCrash />}>
      <AuthGate>
        <App />
      </AuthGate>
    </ErrorBoundary>
  </StrictMode>,
)

// The words of the language you use (beyond English and Lithuanian) are their own small file: fetch it
// before the first screen so the app doesn't flash English. Never wait more than 4 s (bad network).
const lang = guessLanguage()
// Before an account exists (sign-up screen) no Settings apply the language, so pick its words here.
selectDict(lang)
if (hasDict(lang)) void Promise.race([loadDict(lang), new Promise((r) => setTimeout(r, 4000))]).catch(() => undefined).finally(render)
else render()

// Ask the browser not to clear Squzo's data when it's short on space (Safari can otherwise).
void requestPersistentStorage()

// Offline support + Android notifications. Only in the built app, so local development never caches stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined)
  })
}
