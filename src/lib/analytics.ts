// Cookieless analytics via Umami Cloud (https://umami.is).
// Active only when VITE_UMAMI_WEBSITE_ID is set (Netlify environment variable).
// Tracks page views (incl. the steps /schritt/1 to /schritt/4) and a few
// anonymous events. Never pass personal or financial data to track().

const SCRIPT_SRC = 'https://cloud.umami.is/script.js'

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number | boolean>) => void }
  }
}

export function initAnalytics(): void {
  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID
  if (!websiteId || typeof document === 'undefined') return
  if (document.querySelector(`script[src="${SCRIPT_SRC}"]`)) return

  const s = document.createElement('script')
  s.defer = true
  s.src = SCRIPT_SRC
  s.dataset.websiteId = websiteId
  s.dataset.domains = 'wealthwise.ch,www.wealthwise.ch'
  s.dataset.excludeSearch = 'true'
  s.dataset.excludeHash = 'true'
  document.head.appendChild(s)
}

export function track(event: string, data?: Record<string, string | number | boolean>): void {
  try {
    window.umami?.track(event, data)
  } catch {
    // analytics must never break the app
  }
}
