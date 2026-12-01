import { buildCuratedStage } from './curatedStage.js'

// Demo mode's stand-in for the Django API. It answers every request the app
// makes from responses recorded from the real engine (backend: python manage.py
// record_demo), and keeps the account, saved careers, progress and history in
// storage so the journey holds together across reloads.
//
// The recording has one stage per profile: 'empty' (no skills), 'general' (the
// demo profile's general skills) and 'specific' (with its specific tools). Saving
// a profile picks the stage from the skills entered and fills in the rest of
// that stage's skills, so the profile, matches and explanations always agree.

const STATE_KEY = 'ajiraguide.state.3'
const DETAIL_MISSING = 'That career is not among your recommendations.'

const ok = (data, status = 200) => ({ status, data })
const fail = (status, data) => ({ status, data })
const invalid = (data) => fail(400, data)
const notFound = (detail) => fail(404, { detail })
const now = () => new Date().toISOString()
const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)))

function emptyState() {
  return { account: null, token: null, stage: 'empty', background: null, extraSkills: [], profileAt: null, saved: [], progress: [], runs: [] }
}

// Django's password validators, the ones a person can trip in a demo.
function passwordErrors(password, username) {
  const errors = []
  if (password.length < 8) errors.push('This password is too short. It must contain at least 8 characters.')
  if (/^\d+$/.test(password)) errors.push('This password is entirely numeric.')
  if (username && password.toLowerCase().includes(username.toLowerCase())) errors.push('The password is too similar to the username.')
  return errors
}

// The claims inside a Google ID token (a JWT), or null when it is not one.
function googleClaims(credential) {
  try {
    const payload = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

// The password of the prepared demo account (see createDemoServer's `prepared`).
export const DEMO_PASSWORD = 'AjiraGuide2026'

const DAY = 24 * 60 * 60 * 1000

// prepared: a new demo starts with the recorded account already set up (full profile and one
// snapshot of its matches), rather than with no account.
// curated: ILLUSTRATIVE recommendations (src/demo/curated.js) that replace the engine's for the
// recording's 'specific' stage, the prepared demo profile.
export function createDemoServer(recording, storage, { prepared = false, curated = null } = {}) {
  const stages = curated
    ? { ...recording.stages, specific: buildCuratedStage(recording.stages.specific, curated, recording.skills) }
    : recording.stages
  const general = new Set(stages.general.profile.skills.map((s) => s.toLowerCase()))
  const specific = new Set(recording.specific_skills.map((s) => s.toLowerCase()))
  const skillLabels = new Map(recording.skills.map(([id, label]) => [id, label]))

  function startState() {
    if (!prepared) return emptyState()
    const at = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString()
    return {
      ...emptyState(),
      account: { ...recording.account, password: DEMO_PASSWORD, has_password: true, google: false, date_joined: at(3) },
      stage: 'specific',
      profileAt: at(1),
      runs: [{ id: 1, stage: 'specific', created_at: at(1) }],
    }
  }

  function load() {
    try {
      const saved = JSON.parse(storage?.getItem(STATE_KEY) ?? 'null')
      return saved ? { ...emptyState(), ...saved } : startState()
    } catch {
      return startState()
    }
  }

  let state = load()

  function persist() {
    try {
      storage?.setItem(STATE_KEY, JSON.stringify(state))
    } catch {
      // Storage unavailable: the demo lasts until reload.
    }
  }

  function reset() {
    state = startState()
    persist()
  }

  const stage = () => stages[state.stage]

  function account() {
    const { username, name, email, has_password: hasPassword, google, date_joined: joined } = state.account
    return { username, name, email, has_password: hasPassword, google, date_joined: joined }
  }

  function signIn(status = 200) {
    state.token = Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    persist()
    return ok({ token: state.token, username: state.account.username }, status)
  }

  function profile() {
    const recorded = stage().profile
    const background = state.background ?? {}
    const pick = (field) => background[field] || recorded[field] || ''
    const skills = [...recorded.skills, ...state.extraSkills.filter((s) => !recorded.skills.includes(s))]
    return {
      ...recorded,
      skills,
      education_level: pick('education_level'),
      field_of_study: pick('field_of_study'),
      interests: pick('interests'),
      experience: pick('experience'),
      updated_at: state.profileAt ?? recorded.updated_at,
    }
  }

  // Keeps every `saved` flag in a recorded response in step with the saved list.
  function withSaved(data) {
    const codes = new Set(state.saved.map((s) => s.career_code))
    const mark = (value) => {
      if (Array.isArray(value)) return value.map(mark)
      if (value && typeof value === 'object') {
        const out = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mark(v)]))
        if ('career_code' in out && 'saved' in out) out.saved = codes.has(out.career_code)
        return out
      }
      return value
    }
    return mark(clone(data))
  }

  function withSkills(data) {
    return data && 'skills' in data ? { ...data, skills: profile().skills } : data
  }

  function stageFor(skills) {
    const entered = skills.map((s) => s.trim().toLowerCase()).filter(Boolean)
    if (entered.length === 0) return 'empty'
    return entered.some((s) => specific.has(s)) ? 'specific' : 'general'
  }

  function saveProfile(body) {
    if (!body || typeof body !== 'object') return invalid({ detail: 'Some details need fixing.' })
    const skills = Array.isArray(body.skills) ? body.skills : profile().skills
    if (skills.length > 30) return invalid({ skills: ['Ensure this field has no more than 30 elements.'] })
    const next = stageFor(skills)
    const before = state.stage
    state.stage = next
    // The profile screen sends the background too; skills it sends beyond the recording are
    // dropped, as the stage fills in the rest. A plan's "I have this skill" sends skills only,
    // and the added skill is kept on the profile.
    const fields = ['education_level', 'field_of_study', 'interests', 'experience']
    const fromProfileScreen = fields.some((f) => f in body)
    const known = (s) => general.has(s.toLowerCase()) || specific.has(s.toLowerCase())
    state.extraSkills = next === 'empty' || fromProfileScreen ? [] : skills.map((s) => s.trim()).filter((s) => s && !known(s))
    if (fromProfileScreen) {
      state.background = Object.fromEntries(fields.map((f) => [f, typeof body[f] === 'string' ? body[f].trim() : (state.background?.[f] ?? '')]))
    }
    state.profileAt = now()
    if (next !== 'empty' && next !== before) state.runs.unshift({ id: (state.runs[0]?.id ?? 0) + 1, stage: next, created_at: state.profileAt })
    persist()
    return ok(profile())
  }

  function recommendations(query) {
    const top = Number(query.get('top') ?? 10)
    if (!Number.isInteger(top)) return invalid({ top: ['Must be a whole number.'] })
    if (top < 1 || top > 50) return invalid({ top: ['Must be between 1 and 50.'] })
    const recorded = stage().recommendations
    const data = recorded[top] ?? { ...recorded[10], recommendations: recorded[10].recommendations.slice(0, top) }
    return ok(withSaved(withSkills(data)))
  }

  function searchSkills(query) {
    const q = (query.get('q') ?? '').trim().toLowerCase()
    if (!q) return ok({ results: [] })
    const found = new Map()
    for (const [, label, careers] of recording.skills) {
      const position = label.toLowerCase().indexOf(q)
      if (position < 0) continue
      const key = label.toLowerCase()
      if (!found.has(key) || careers > found.get(key).careers) found.set(key, { label, careers, later: position !== 0 })
    }
    const order = (a, b) => a.later - b.later || b.careers - a.careers || a.label.length - b.label.length || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0)
    return ok({ results: [...found.values()].sort(order).slice(0, 8).map(({ label, careers }) => ({ label, careers })) })
  }

  function savedCareers() {
    const careers = new Map(stage().careers.careers.map((c) => [c.career_code, c]))
    const items = state.saved.filter((s) => careers.has(s.career_code))
      .map((s) => ({ ...careers.get(s.career_code), saved_at: s.saved_at }))
    return ok(withSaved({ careers: items }))
  }

  function setSaved(method, code) {
    if (!stage().career[code]) return notFound('There is no such career.')
    state.saved = state.saved.filter((s) => s.career_code !== code)
    if (method === 'PUT') state.saved.unshift({ career_code: code, saved_at: now() })
    persist()
    return method === 'PUT' ? ok({ career_code: code, saved: true }) : ok(null, 204)
  }

  function progress(method, body) {
    if (method === 'PUT') {
      const errors = {}
      if (!body?.skill_id) errors.skill_id = ['This field is required.']
      else if (!skillLabels.has(body.skill_id)) errors.skill_id = ['There is no such skill.']
      if (!['todo', 'learning', 'done'].includes(body?.status)) errors.status = [`"${body?.status ?? ''}" is not a valid choice.`]
      if (Object.keys(errors).length) return invalid(errors)
      state.progress = state.progress.filter((p) => p.skill_id !== body.skill_id)
      if (body.status !== 'todo') state.progress.unshift({ skill_id: body.skill_id, status: body.status, updated_at: now() })
      persist()
    }
    return ok({ skills: state.progress.map((p) => ({ ...p, label: skillLabels.get(p.skill_id) })) })
  }

  function runDetail(index) {
    const run = state.runs[index]
    const previous = state.runs[index + 1]
    const recorded = stages[run.stage].run
    const before = previous ? new Map(stages[previous.stage].run.recommendations.map((r) => [r.career_code, r.rank])) : new Map()
    const top = (r) => r.recommendations.slice(0, 3).map((x) => x.career_code).join()
    return {
      ...clone(recorded),
      id: run.id,
      created_at: run.created_at,
      changed: previous !== undefined && top(recorded) !== top(stages[previous.stage].run),
      previous_id: previous?.id ?? null,
      recommendations: recorded.recommendations.map((r) => ({ ...r, previous_rank: before.get(r.career_code) ?? null })),
    }
  }

  function history(id) {
    if (id === undefined) {
      return ok({
        runs: state.runs.map((_, i) => {
          const run = runDetail(i)
          return Object.fromEntries(['id', 'created_at', 'skills', 'has_background', 'top', 'changed'].map((k) => [k, run[k]]))
        }),
      })
    }
    const index = state.runs.findIndex((r) => String(r.id) === id)
    return index < 0 ? notFound('That snapshot was not found.') : ok(runDetail(index))
  }

  function register(body) {
    const username = (body?.username ?? '').trim()
    const errors = {}
    if (!username) errors.username = ['This field may not be blank.']
    else if (state.account && state.account.username.toLowerCase() === username.toLowerCase()) errors.username = ['That username is taken.']
    if (body?.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) errors.email = ['Enter a valid email address.']
    if (!body?.password) errors.password = ['This field may not be blank.']
    if (Object.keys(errors).length) return invalid(errors)
    const weak = passwordErrors(body.password, username)
    if (weak.length) return invalid({ password: weak })
    state = { ...emptyState(), account: { username, name: (body.name ?? '').trim(), email: (body.email ?? '').trim(), password: body.password, has_password: true, google: false, date_joined: now() } }
    return signIn(201)
  }

  function login(body) {
    const known = state.account && state.account.has_password && state.account.username === body?.username && state.account.password === body?.password
    return known ? signIn() : invalid({ non_field_errors: ['Incorrect username or password.'] })
  }

  // Like the backend: the Google account's subject id finds the account, and a new
  // one is named from the email's local part. The token's claims are read, not verified.
  function googleLogin(body) {
    const claims = googleClaims(body?.credential)
    if (!claims?.sub || !claims.email) return invalid({ non_field_errors: ['Google could not confirm that sign-in. Please try again.'] })
    if (claims.email_verified === false) return invalid({ non_field_errors: ['Your Google email address is not verified.'] })
    // Unlike the backend, which links by subject id only, the demo links its prepared
    // account to the Google account with the same email, so either sign-in reaches it.
    const sameEmail = state.account && !state.account.google_sub && state.account.email.toLowerCase() === claims.email.toLowerCase()
    if (sameEmail) Object.assign(state.account, { google: true, google_sub: claims.sub })
    else if (state.account?.google_sub !== claims.sub) {
      const username = claims.email.split('@')[0].replace(/[^\w.@+-]/g, '').slice(0, 140) || 'user'
      state = {
        ...emptyState(),
        account: { username, name: (claims.name ?? '').slice(0, 150), email: claims.email, password: null, has_password: false, google: true, google_sub: claims.sub, date_joined: now() },
      }
    }
    return signIn()
  }

  function me(method, body) {
    if (method === 'PATCH') {
      if (body?.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) return invalid({ email: ['Enter a valid email address.'] })
      for (const field of ['name', 'email']) if (typeof body?.[field] === 'string') state.account[field] = body[field].trim()
      persist()
    } else if (method === 'DELETE') {
      if (body?.confirm !== state.account.username) return invalid({ confirm: ['Type your username exactly to confirm.'] })
      state = emptyState()
      persist()
      return ok(null, 204)
    }
    return ok(account())
  }

  function changePassword(body) {
    if (state.account.has_password && body?.current_password !== state.account.password) {
      return invalid({ current_password: ['Your current password is incorrect.'] })
    }
    const weak = passwordErrors(body?.new_password ?? '', state.account.username)
    if (weak.length) return invalid({ new_password: weak })
    state.account.password = body.new_password
    state.account.has_password = true
    return signIn()
  }

  function route(method, path, body, token) {
    const url = new URL(path, 'http://demo')
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
    const [first, second] = parts
    const key = `${method} /${parts.join('/')}/`

    if (key === 'POST /auth/register/') return register(body)
    if (key === 'POST /auth/login/') return login(body)
    if (key === 'POST /auth/google/') return googleLogin(body)
    // No email leaves a demo, so a reset link can never be valid here.
    if (key === 'POST /auth/password/reset/') {
      return body?.login?.trim() ? ok({ detail: 'If an account matches, we have emailed it a link to choose a new password.' }) : invalid({ login: ['This field may not be blank.'] })
    }
    if (key === 'POST /auth/password/reset/confirm/') return invalid({ detail: 'This reset link is invalid or has expired. Ask for a new one.' })

    if (!state.account || !token || token !== state.token) {
      return fail(401, { detail: token ? 'Invalid token.' : 'Authentication credentials were not provided.' })
    }
    if (key === 'POST /auth/logout/') {
      state.token = null
      persist()
      return ok(null, 204)
    }
    if (key === 'POST /auth/password/') return changePassword(body)
    if (first === 'auth' && second === 'me' && parts.length === 2) return me(method, body)
    if (key === 'GET /profile/' ) return ok(profile())
    if (key === 'PUT /profile/') return saveProfile(body)
    if (key === 'GET /recommendations/') return recommendations(url.searchParams)
    if (method === 'GET' && first === 'recommendations' && parts.length === 2) {
      const detail = stage().recommendation[second]
      return detail ? ok(withSaved(detail)) : notFound(DETAIL_MISSING)
    }
    if (key === 'GET /careers/') return ok(withSaved(withSkills(stage().careers)))
    if (method === 'GET' && first === 'careers' && parts.length === 2) {
      const career = stage().career[second]
      return career ? ok(withSaved(career)) : notFound('There is no such career.')
    }
    if (key === 'GET /saved/') return savedCareers()
    if ((method === 'PUT' || method === 'DELETE') && first === 'saved' && parts.length === 2) return setSaved(method, second)
    if (key === 'GET /skills/') return ok(searchSkills(url.searchParams).data)
    if (first === 'progress' && parts.length === 1) return progress(method, body)
    if (method === 'GET' && first === 'history') return history(second)
    return notFound('Not found.')
  }

  return { route, reset, state: () => clone(state) }
}
