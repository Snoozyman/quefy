/**
 * Liveness check for Docker's HEALTHCHECK and monitoring. `app` lets the TV
 * app recognize a Quefy server when it searches the network.
 */
export default defineEventHandler(() => ({ ok: true, app: 'quefy' }))
