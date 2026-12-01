// Regression tests for the matches list and career page, rendered to HTML on
// the server from a fixture the real engine produced (see fixtures/).
// Run with `npm test`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/recommendations.json', import.meta.url), 'utf-8'))

async function load(path) {
  return (await runnerImport(path, { root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error' })).module
}

const { MatchCard, SkillReading } = await load('./src/screens/RecommendationsScreen.jsx')
const { MatchDetail } = await load('./src/screens/CareerDetailScreen.jsx')

const render = (component, props) => renderToStaticMarkup(createElement(component, props))
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

function detail(changes = {}) {
  return render(MatchDetail, { career: { ...fixture.detail, ...changes } })
}

test('a match card shows the label and reason without any score', () => {
  const match = fixture.recommendations[0]
  const html = render(MatchCard, { match })
  assert.match(text(html), /Good match/)
  assert.ok(text(html).includes(match.reason))
  assert.doesNotMatch(text(html), /Match score|\b0\.\d\d\b|Coverage|Similarity|Proximity|%/)
})

test('a match card labels its rank and lists the matched skills', () => {
  const match = fixture.recommendations[0]
  const html = render(MatchCard, { match })
  assert.match(html, /<span class="visually-hidden">Rank <\/span>1/)
  assert.match(html, /<ul class="chips skill-chips" aria-label="Your skills this career uses">/)
  for (const s of match.matched_skills) assert.ok(text(html).includes(s.label))
})

test('an uncertain skill is marked in words on the card', () => {
  const match = structuredClone(fixture.recommendations[0])
  match.matched_skills[0].low_confidence = true
  assert.match(text(render(MatchCard, { match })), /unsure match/)
})

test('uncertain skill readings are named outside the collapsed list', () => {
  const html = render(SkillReading, { matches: fixture.matches })
  const visible = text(html.slice(0, html.indexOf('<details')))
  assert.match(visible, /“playing guitar” was read as/)
})

test('the career page leads with the match and uses real headings', () => {
  const html = detail()
  assert.match(html, /<section class="hero-card" aria-labelledby="match-heading">/)
  for (const heading of ['Why it suits you', 'What this match is based on', 'Skills you already have', 'Skills to develop']) {
    assert.match(html, new RegExp(`<h2[^>]*>(<i[^>]*></i>)?${heading}</h2>`))
  }
  assert.ok(html.indexOf('Skills you already have') < html.indexOf('How we arrived at this recommendation'))
  assert.ok(html.indexOf('How we arrived at this recommendation') < html.indexOf('Technical details'))
})

test('three skills to develop come first and the rest keep their order', () => {
  const page = detail()
  const html = page.slice(page.indexOf('id="develop-heading"'))
  const before = text(html.slice(0, html.indexOf('Show 7 more')))
  const gap = fixture.detail.skills_gap.map((g) => g.label)
  for (const label of gap.slice(0, 3)) assert.ok(before.includes(label))
  for (const label of gap.slice(3)) assert.ok(!before.includes(label))
  const order = gap.map((label) => html.indexOf(`<b>${label}</b>`))
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  assert.match(html, /<span class="visually-hidden">Priority <\/span>4/)
})

test('the technical evidence is kept, collapsed, with the score limitations', () => {
  const html = detail()
  const technical = html.slice(html.indexOf('<details class="disclosure technical"'))
  assert.match(html, /<details class="disclosure technical" id="how-calculated">/)
  assert.ok(text(technical).includes(`= ${fixture.detail.score.toFixed(2)}`))
  for (const sentence of fixture.detail.explanation) assert.ok(text(technical).includes(sentence))
  assert.match(text(technical), /not a percentage/)
  assert.match(technical, /Coverage: .*weight 70%/)
  assert.match(technical, /Similarity: .*weight 10%/)
  assert.match(technical, /Proximity: .*weight 20%/)
  assert.match(text(technical), /O\*NET|ESCO/)
})

test('an uncertain skill stays visible outside the technical section', () => {
  const skills = structuredClone(fixture.detail.skill_contributions)
  skills[0].low_confidence = true
  const html = detail({ skill_contributions: skills })
  const visible = text(html.slice(0, html.indexOf('<details class="disclosure technical"')))
  assert.match(visible, new RegExp(`Unsure match for your “${skills[0].query}”`))
})

test('a match card shows the evidence-limited label when the API limits it', () => {
  const match = { ...fixture.recommendations[0], fit: 'strong', fit_shown: 'possible' }
  const html = text(render(MatchCard, { match }))
  assert.match(html, /Possible match/)
  assert.doesNotMatch(html, /Strong match/)
})

test('a match card falls back to the fit label for responses without fit_shown', () => {
  const match = { ...fixture.recommendations[0], fit: 'good' }
  delete match.fit_shown
  assert.match(text(render(MatchCard, { match })), /Good match/)
})

test('the career page headline uses the shown label', () => {
  assert.match(text(detail({ fit: 'strong', fit_shown: 'possible' })), /Possible match/)
})

const beforeTechnical = (html) => text(html.slice(0, html.indexOf('<details class="disclosure technical"')))

test('outside the technical details the career page shows no raw scores', () => {
  const shown = beforeTechnical(detail()).replace(/#\d+ of your matches/, '')
  assert.doesNotMatch(shown, /\b[01]\.\d\d\b|score/i)
})

test('why it fits explains skills, background, graph connections and skills to build', () => {
  const html = detail()
  const story = text(html.slice(html.indexOf('What this match is based on'), html.indexOf('Skills you already have')))
  for (const heading of ['Your skills', 'Your background', 'How your skills connect to this career', 'What to build next, and why']) {
    assert.ok(story.includes(heading), heading)
  }
  assert.match(story, /2 are core requirements for this career: statistics and Python/)
  assert.match(story, /not added your education/)
  assert.match(story, /close to your profile\. The strongest links run through machine learning, statistics and Python/)
  assert.match(story, /Start with NumPy, Scikit-learn and pandas/)
  assert.match(story, /How to read this map of the skills graph/)
  assert.match(html.slice(html.indexOf('What this match is based on')), /<svg[^>]+role="img"/)
})

test('how we arrived at this recommendation explains the method without numbers', () => {
  const html = detail()
  const method = text(html.slice(html.indexOf('How we arrived at this recommendation'), html.indexOf('Technical details')))
  assert.match(method, /O\*NET/)
  assert.match(method, /not a measure of how qualified you are/)
  assert.doesNotMatch(method, /\d\.\d|%/)
})
