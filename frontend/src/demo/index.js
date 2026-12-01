// Loaded only in demo builds (vite --mode demo): answers API calls from the recording.
import recording from './recording.json'
import { CURATED } from './curated.js'
import { createDemoServer } from './server.js'

let storage = null
try {
  storage = window.localStorage
} catch {
  // Private mode: the demo state lasts until reload.
}

const server = createDemoServer(recording, storage, { prepared: true, curated: CURATED })

// Opening the app with ?reset starts the demo again from the prepared account; the address
// is then cleaned, so nothing about it stays on screen.
const url = new URL(window.location.href)
if (url.searchParams.has('reset')) {
  server.reset()
  try {
    storage?.removeItem('ajiraguide.token')
  } catch {
    // Nothing stored.
  }
  url.searchParams.delete('reset')
  window.history.replaceState(null, '', url)
}

// About as long as the hosted API takes, longer for the calls that run the engine.
function delay(method, path) {
  const engine = method === 'PUT' && path.startsWith('/profile') ? 900 : path.startsWith('/recommendations') ? 500 : 0
  return 180 + engine + Math.random() * 320
}

export async function respond(method, path, body, token) {
  await new Promise((resolve) => setTimeout(resolve, delay(method, path)))
  return server.route(method, path, body === undefined ? undefined : JSON.parse(JSON.stringify(body)), token)
}
