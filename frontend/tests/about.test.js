// "About this career": general O*NET and ESCO information, with secondary details collapsed.
// Run with `npm test`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const { AboutCareer } = (await runnerImport('./src/screens/CareerDetailScreen.jsx', { root, logLevel: 'error' })).module
const data = JSON.parse(readFileSync(new URL('../../data/processed/career_about.json', import.meta.url), 'utf-8'))

const about = {
  ...data['15-1252.00'],
  related: [{ career_code: '15-1299.08', title: 'Computer Systems Engineers/Architects' }],
  sources: 'O*NET 31.0 and ESCO v1.1.0',
}
const render = (props) => renderToStaticMarkup(createElement(AboutCareer, { description: 'Research, design and develop software.', ...props }))
const text = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#x27;', "'").replace(/\s+/g, ' ')

test('five core tasks show, and the rest wait behind a disclosure', () => {
  const html = render({ about })
  const visible = html.slice(0, html.indexOf('<details'))
  const tasks = about.tasks.map((t) => t.task)
  for (const task of tasks.slice(0, 5)) assert.ok(text(visible).includes(task))
  for (const task of tasks.slice(5)) assert.ok(!text(visible).includes(task))
  assert.match(text(html), new RegExp(`Show all ${tasks.length} tasks`))
})

test('job titles and typical preparation show, worded as typical', () => {
  const shown = text(render({ about }))
  assert.match(shown, /Job titles in this field/)
  assert.ok(shown.includes('Application Developer'))
  assert.match(shown, /Most of these occupations require a four-year bachelor's degree, but some do not\./)
  assert.match(shown, /Requirements vary by employer and country\./)
})

test('knowledge and related careers are collapsed, with related careers linked', () => {
  const html = render({ about })
  const more = html.slice(html.indexOf('More about this career'))
  assert.match(more, /Computers and Electronics/)
  assert.match(more, /<a href="#\/careers\/15-1299\.08">Computer Systems Engineers\/Architects<\/a>/)
  assert.match(text(html), /Source: O\*NET 31\.0 and ESCO v1\.1\.0/)
})

test('a career without the information still shows its description', () => {
  const html = render({ about: null })
  assert.match(html, /About this career/)
  assert.match(text(html), /Research, design and develop software\./)
  assert.doesNotMatch(html, /What they do/)
})
