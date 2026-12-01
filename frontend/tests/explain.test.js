// The plain-language explanations restate API fields with the engine's own word thresholds.
// Run with `npm test`.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { backgroundStory, connectionStory, developStory, gapReason, listOf, skillsStory } from '../src/explain.js'

const skill = (label, requirement, unsure = false) => ({ skill_label: label, requirement, low_confidence: unsure })
const career = (changes = {}) => ({
  title: 'Data Scientists',
  skill_contributions: [skill('pandas', 'Core requirement'), skill('SQL', 'Core requirement', true), skill('Power BI', 'Important')],
  components: { coverage: 0.4, profile_similarity: 0.4, graph_proximity: 1, background_similarity: 0.48 },
  weights: { coverage: 0.7, profile_similarity: 0.1, graph_proximity: 0.2, background: 0.4 },
  proximity_paths: [{ skill_label: 'pandas' }, { skill_label: 'Scikit-learn' }],
  skills_gap: [
    { label: 'NumPy', requirement: 'Core requirement' },
    { label: 'R', requirement: 'Core requirement' },
    { label: 'Apache Spark', requirement: 'Important' },
    { label: 'SAS', requirement: 'Core requirement' },
  ],
  ...changes,
})

test('lists name a few items and count the rest', () => {
  assert.equal(listOf(['a']), 'a')
  assert.equal(listOf(['a', 'b', 'c']), 'a, b and c')
  assert.equal(listOf(['a', 'b', 'c', 'd', 'e', 'f']), 'a, b, c, d and 2 more')
})

test('the skills story groups skills by requirement and flags unsure readings', () => {
  const story = skillsStory(career())
  assert.match(story, /2 are core requirements for this career: pandas and SQL; 1 is important to it: Power BI\./)
  assert.match(story, /1 of these was an unsure reading of your wording, so it counts for less\./)
  assert.match(skillsStory(career({ skill_contributions: [] })), /does not directly require/)
})

test('the background story uses the engine thresholds, and says when there is no background', () => {
  const at = (value) => backgroundStory(career({ components: { ...career().components, background_similarity: value } }))
  assert.match(at(0.48), /closely match/)
  assert.match(at(0.3), / relate to/)
  assert.match(at(0.1), /only loosely relate to/)
  assert.match(backgroundStory(career({ weights: { ...career().weights, background: null } })), /skills alone/)
})

test('the connection story names the graph links', () => {
  assert.match(connectionStory(career()), /sits close to your profile\. The strongest links run through pandas and Scikit-learn\./)
  const far = career({ components: { ...career().components, graph_proximity: 0.1 }, proximity_paths: [] })
  assert.match(connectionStory(far), /some distance from your profile, through skills that many careers share\./)
})

test('the development story names the first skills in the engine order', () => {
  assert.match(developStory(career()), /^Start with NumPy, R and Apache Spark: they are not on your profile yet, among what this career needs most/)
  assert.match(developStory(career({ skills_gap: [] })), /already includes every skill/)
  assert.equal(gapReason({ requirement: 'Core requirement' }, 1), 'A core requirement; one of your first priorities')
  assert.equal(gapReason({ requirement: 'Important' }, 5), 'An important skill for this career')
})
