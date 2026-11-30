export type SakugaComponent = 'button' | 'input' | 'tabs' | 'checkbox' | 'toggle' | 'progress'
const requests = new Map<SakugaComponent, Promise<void>>()

// Each upstream file stays standalone and is loaded as a classic same-origin script.
export function loadSakuga(name: SakugaComponent): Promise<void> {
  if (customElements.get(`sakuga-${name}`)) return Promise.resolve()
  const existing = requests.get(name)
  if (existing) return existing
  const request = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}sakuga-vfx/${name}.js`
    script.async = true
    const failed = () => { script.remove(); requests.delete(name); reject(new Error(`Could not load Sakuga ${name}`)) }
    script.onload = () => { if (customElements.get(`sakuga-${name}`)) resolve(); else failed() }
    script.onerror = failed
    document.head.append(script)
  })
  requests.set(name, request)
  return request
}
