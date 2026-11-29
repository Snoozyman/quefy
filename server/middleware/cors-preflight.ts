/**
 * Answer CORS preflight requests for the API. Route rules already add the
 * CORS headers (`/api/**` in nuxt.config), but the method-specific handlers
 * answer OPTIONS with 405, which browsers treat as a refusal. The TV app is
 * served from its own origin and needs this for its JSON requests.
 */
export default defineEventHandler((event) => {
  if (event.method !== 'OPTIONS' || !event.path.startsWith('/api/')) return
  setResponseStatus(event, 204)
  return ''
})
