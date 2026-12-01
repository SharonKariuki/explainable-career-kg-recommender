// Demo mode answers the whole journey from the recording, consistently.
// Run with `npm test`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { DEMO_PASSWORD, createDemoServer } from '../src/demo/server.js'

const recording = JSON.parse(readFileSync(new URL('../src/demo/recording.json', import.meta.url), 'utf8'))

function memoryStorage() {
  const items = new Map()
  return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, String(v)), removeItem: (k) => items.delete(k) }
}

function session(storage = memoryStorage(), options = {}) {
  const server = createDemoServer(recording, storage, options)
  let token = null
  const call = (method, path, body) => {
    const response = server.route(method, path, body, token)
    if (response.data?.token) token = response.data.token
    if (path === '/auth/logout/') token = null
    return response
  }
  return { call, storage, server }
}

const register = (call) => call('POST', '/auth/register/', { username: 'sharon.kariuki', password: 'Strathmore-2026', email: 'sharon.kariuki@strathmore.edu', name: 'Sharon Mugure Kariuki' })
const background = { education_level: 'bachelor', field_of_study: 'Computer Science', interests: 'Building software', experience: '' }
const titles = (response) => response.data.recommendations.map((r) => r.title)

test('a new account has no profile, matches or history', () => {
  const { call } = session()
  assert.equal(register(call).status, 201)
  assert.equal(call('GET', '/auth/me/').data.name, 'Sharon Mugure Kariuki')
  assert.deepEqual(call('GET', '/profile/').data.skills, [])
  assert.deepEqual(call('GET', '/recommendations/?top=10').data.recommendations, [])
  assert.deepEqual(call('GET', '/history/').data.runs, [])
})

test('requests without a valid token are refused', () => {
  const { call } = session()
  assert.equal(call('GET', '/profile/').status, 401)
})

test('general skills fill the profile and return the recorded general matches with the warning', () => {
  const { call } = session()
  register(call)
  const profile = call('PUT', '/profile/', { skills: ['SQL', 'HTML', 'Python'], ...background }).data
  assert.deepEqual(profile.skills, recording.stages.general.profile.skills)
  assert.equal(profile.interests, 'Building software')
  assert.equal(profile.experience, recording.stages.general.profile.experience)
  const matches = call('GET', '/recommendations/?top=10')
  assert.equal(matches.data.insufficient, true)
  assert.deepEqual(titles(matches), titles({ data: recording.stages.general.recommendations[10] }))
})

test('adding a specific tool moves to the specific matches and records a changed snapshot', () => {
  const { call } = session()
  register(call)
  call('PUT', '/profile/', { skills: ['SQL'], ...background })
  call('PUT', '/profile/', { skills: ['SQL', 'pandas'], ...background })
  const matches = call('GET', '/recommendations/?top=4')
  assert.equal(matches.data.insufficient, false)
  assert.equal(matches.data.recommendations.length, 4)
  assert.equal(matches.data.recommendations[0].title, 'Data Scientists')

  const runs = call('GET', '/history/').data.runs
  assert.equal(runs.length, 2)
  assert.equal(runs[0].changed, true)
  assert.equal(runs[1].changed, false)
  const detail = call('GET', `/history/${runs[0].id}/`).data
  assert.equal(detail.previous_id, runs[1].id)
  assert.ok(detail.recommendations.some((r) => r.previous_rank !== null))
})

test('saving the same stage again adds no snapshot', () => {
  const { call } = session()
  register(call)
  call('PUT', '/profile/', { skills: ['SQL'], ...background })
  call('PUT', '/profile/', { skills: ['SQL', 'HTML'], ...background })
  assert.equal(call('GET', '/history/').data.runs.length, 1)
})

test('saved careers are flagged everywhere they appear', () => {
  const { call } = session()
  register(call)
  call('PUT', '/profile/', { skills: ['pandas'], ...background })
  assert.equal(call('PUT', '/saved/15-2051.00/').data.saved, true)
  assert.equal(call('GET', '/careers/15-2051.00/').data.saved, true)
  assert.equal(call('GET', '/careers/').data.careers.find((c) => c.career_code === '15-2051.00').saved, true)
  assert.deepEqual(call('GET', '/saved/').data.careers.map((c) => c.career_code), ['15-2051.00'])
  assert.equal(call('DELETE', '/saved/15-2051.00/').status, 204)
  assert.deepEqual(call('GET', '/saved/').data.careers, [])
})

test('progress keeps statuses and refuses unknown skills', () => {
  const { call } = session()
  register(call)
  const [skillId, label] = recording.skills[0]
  const items = call('PUT', '/progress/', { skill_id: skillId, status: 'learning' }).data.skills
  assert.deepEqual(items.map((p) => [p.skill_id, p.label, p.status]), [[skillId, label, 'learning']])
  assert.deepEqual(call('PUT', '/progress/', { skill_id: skillId, status: 'todo' }).data.skills, [])
  assert.equal(call('PUT', '/progress/', { skill_id: 'nope', status: 'done' }).status, 400)
})

test('skill search puts names starting with the query first', () => {
  const { call } = session()
  register(call)
  const results = call('GET', '/skills/?q=pyth').data.results
  assert.ok(results.length > 0 && results.length <= 8)
  assert.ok(results[0].label.toLowerCase().startsWith('pyth'))
})

test('the account survives a reload, signs out, and signs back in', () => {
  const first = session()
  register(first.call)
  first.call('PUT', '/profile/', { skills: ['pandas'], ...background })
  first.call('POST', '/auth/logout/')
  const { call } = session(first.storage)
  assert.equal(call('POST', '/auth/login/', { username: 'sharon.kariuki', password: 'wrong' }).status, 400)
  assert.equal(call('POST', '/auth/login/', { username: 'sharon.kariuki', password: 'Strathmore-2026' }).status, 200)
  assert.equal(call('GET', '/recommendations/?top=3').data.recommendations[0].title, 'Data Scientists')
})

test('registration refuses weak passwords and deleting the account starts over', () => {
  const { call } = session()
  assert.equal(call('POST', '/auth/register/', { username: 'sharon', password: '1234' }).status, 400)
  register(call)
  assert.equal(call('DELETE', '/auth/me/', { confirm: 'someone' }).status, 400)
  assert.equal(call('DELETE', '/auth/me/', { confirm: 'sharon.kariuki' }).status, 204)
  assert.equal(register(call).status, 201)
})

test('Google sign-in names the account from the Google token and finds it again', () => {
  const { call } = session()
  const token = (claims) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`
  const sharon = { sub: '123', email: 'sharon.kariuki@strathmore.edu', email_verified: true, name: 'Sharon Mugure Kariuki' }
  assert.equal(call('POST', '/auth/google/', { credential: token(sharon) }).data.username, 'sharon.kariuki')
  const account = call('GET', '/auth/me/').data
  assert.deepEqual([account.name, account.email, account.google, account.has_password], [sharon.name, sharon.email, true, false])
  call('PUT', '/profile/', { skills: ['pandas'], ...background })
  call('POST', '/auth/logout/')
  call('POST', '/auth/google/', { credential: token(sharon) })
  assert.equal(call('GET', '/profile/').data.skills.length, recording.stages.specific.profile.skills.length)
  assert.equal(call('POST', '/auth/google/', { credential: 'not-a-token' }).status, 400)
})

test('a prepared demo starts signed out with the full profile and both snapshots', () => {
  const { call } = session(memoryStorage(), { prepared: true })
  assert.equal(call('GET', '/profile/').status, 401)
  assert.equal(call('POST', '/auth/login/', { username: 'sharon.kariuki', password: DEMO_PASSWORD }).status, 200)
  const account = call('GET', '/auth/me/').data
  assert.deepEqual([account.name, account.email], ['Sharon Mugure Kariuki', 'sharon.kariuki@strathmore.edu'])
  const profile = call('GET', '/profile/').data
  assert.deepEqual(profile.skills, recording.stages.specific.profile.skills)
  assert.equal(profile.interests, recording.stages.specific.profile.interests)
  assert.equal(call('GET', '/recommendations/?top=10').data.recommendations[0].title, 'Data Scientists')
  const runs = call('GET', '/history/').data.runs
  assert.equal(runs.length, 2)
  assert.ok(runs[0].changed && runs[0].created_at > runs[1].created_at)
  assert.equal(call('POST', '/auth/register/', { username: 'sharon.kariuki', password: 'Another-pass-2026' }).status, 400)
})

test('Google sign-in with the prepared account email reaches the prepared account', () => {
  const { call } = session(memoryStorage(), { prepared: true })
  const credential = `h.${Buffer.from(JSON.stringify({ sub: '9', email: 'Sharon.Kariuki@strathmore.edu', name: 'Sharon' })).toString('base64url')}.s`
  assert.equal(call('POST', '/auth/google/', { credential }).data.username, 'sharon.kariuki')
  assert.equal(call('GET', '/history/').data.runs.length, 2)
})

test('resetting a prepared demo returns to the prepared account, and deleting empties it', () => {
  const { call, server } = session(memoryStorage(), { prepared: true })
  call('POST', '/auth/login/', { username: 'sharon.kariuki', password: DEMO_PASSWORD })
  call('PUT', '/saved/15-2051.00/')
  server.reset()
  assert.equal(server.state().saved.length, 0)
  assert.equal(server.state().account.username, 'sharon.kariuki')
  assert.equal(server.state().token, null)
  call('POST', '/auth/login/', { username: 'sharon.kariuki', password: DEMO_PASSWORD })
  assert.equal(call('DELETE', '/auth/me/', { confirm: 'sharon.kariuki' }).status, 204)
  assert.equal(server.state().account, null)
})
