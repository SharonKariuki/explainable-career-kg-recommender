// Plain-language explanations of one recommendation, for the career page. Every
// sentence restates fields the API returns (skill_contributions, components,
// weights, proximity_paths, skills_gap); nothing is estimated here. The word
// thresholds are the engine's own (recommender/explanation.py), so these
// sentences agree with the technical explanation beneath them.

const SHOWN = 4 // skills named in a sentence before "and N more"

// similarity_phrase and proximity_phrase in recommender/explanation.py.
function similarityPhrase(value) {
  if (value >= 0.4) return 'closely match'
  if (value >= 0.25) return 'relate to'
  return 'only loosely relate to'
}

function proximityPhrase(value) {
  if (value >= 0.7) return 'close to'
  if (value >= 0.3) return 'within reach of'
  return 'some distance from'
}

export function listOf(items, limit = SHOWN) {
  if (items.length === 0) return ''
  const shown = items.slice(0, limit)
  const more = items.length - shown.length
  if (more > 0) return `${shown.join(', ')} and ${more} more`
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

// Your skills: which of them the career requires, grouped by how much it needs them.
export function skillsStory(career) {
  const skills = career.skill_contributions
  if (skills.length === 0) return `${career.title} does not directly require any of the skills you listed.`
  const by = (level) => skills.filter((s) => s.requirement === level).map((s) => s.skill_label)
  const core = by('Core requirement')
  const important = by('Important')
  const supporting = by('Supporting')
  const parts = []
  if (core.length) parts.push(`${count(core.length, 'is a core requirement', 'are core requirements')} for this career: ${listOf(core)}`)
  if (important.length) parts.push(`${count(important.length, 'is', 'are')} important to it: ${listOf(important)}`)
  if (supporting.length) parts.push(`${count(supporting.length, 'supports', 'support')} the work: ${listOf(supporting)}`)
  const unsure = skills.filter((s) => s.low_confidence).length
  const caution = unsure ? ` ${count(unsure, 'of these was', 'of these were')} an unsure reading of your wording, so ${unsure === 1 ? 'it counts' : 'they count'} for less.` : ''
  return `Of the skills you listed, ${parts.join('; ')}.${caution}`
}

// Your background: the background component, in words; null when no background was given.
export function backgroundStory(career) {
  if (career.weights.background == null) {
    return 'You have not added your education, interests or experience, so this match rests on your skills alone. Adding them to your profile can sharpen it.'
  }
  return `Your studies, interests and experience ${similarityPhrase(career.components.background_similarity)} how this career is described, and that is part of why it ranks where it does.`
}

// How your skills connect: graph proximity and the skills the graph walk passed through most.
export function connectionStory(career) {
  const via = career.proximity_paths.map((p) => p.skill_label)
  const where = `In the skills graph, which links careers to the skills they require, ${career.title} sits ${proximityPhrase(career.components.graph_proximity)} your profile`
  return via.length
    ? `${where}. The strongest links run through ${listOf(via, 3)}.`
    : `${where}, through skills that many careers share.`
}

// What to build next: the first skills in the gap, in the engine's order.
export function developStory(career, limit = 3) {
  const gap = career.skills_gap
  if (gap.length === 0) return 'Your profile already includes every skill this career requires.'
  const first = gap.slice(0, limit)
  const core = first.filter((g) => g.requirement === 'Core requirement').length
  const need = core === first.length ? 'all core requirements of this career' : core ? 'among what this career needs most' : 'skills this career asks for'
  return `Start with ${listOf(first.map((g) => g.label), limit)}: ${first.length === 1 ? 'it is' : 'they are'} not on your profile yet, ${need}, and more specific to it than skills most careers share. That is how the skills to build are ordered: how much the career needs each one, then how particular it is to this career.`
}

// Why one skill is in the plan, for its row.
export function gapReason(skill, position) {
  const need = { 'Core requirement': 'A core requirement', Important: 'An important skill', Supporting: 'A supporting skill' }[skill.requirement] ?? 'Required'
  return position && position <= 3 ? `${need}; one of your first priorities` : `${need} for this career`
}
