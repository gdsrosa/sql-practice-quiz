export type DeviceType = 'mobile' | 'tablet' | 'desktop'

export interface PageContext {
  app_version: string
  device_type: DeviceType
  referrer_domain: string | null
  utm_source: string | null
  is_test: boolean
}

export function getPageContext(): PageContext {
  const params = new URLSearchParams(window.location.search)
  return {
    app_version: __APP_VERSION__,
    device_type: getDeviceType(),
    referrer_domain: getReferrerDomain(document.referrer, window.location.hostname),
    utm_source: cleanUtmSource(params.get('utm_source')),
    is_test: import.meta.env.DEV || params.get('test') === '1',
  }
}

/** Uses the main pointer and screen size, so the user agent is never read. */
function getDeviceType(): DeviceType {
  const isTouch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  if (!isTouch) return 'desktop'
  return Math.min(window.screen.width, window.screen.height) < 600 ? 'mobile' : 'tablet'
}

export function getReferrerDomain(referrer: string, ownHostname: string): string | null {
  try {
    const url = new URL(referrer)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.hostname === ownHostname ? null : url.hostname
  } catch {
    return null
  }
}

/** Anyone can put free text in a URL, so only short, simple tags are kept. */
export function cleanUtmSource(value: string | null): string | null {
  const cleaned = value?.trim().toLowerCase() ?? ''
  return /^[a-z0-9._-]{1,50}$/.test(cleaned) ? cleaned : null
}
