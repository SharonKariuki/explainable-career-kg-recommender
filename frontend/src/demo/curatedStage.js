// Builds the demo's curated profile stage from src/demo/curated.js (ILLUSTRATIVE data) in the
// exact response shapes of a recorded stage, so every page (matches, home, career pages, the
// skills plan, careers and history) reads the same curated source. Facts about the student's
// skills (which skill each typed name was read as) still come from the real recording.

const WEIGHT = { 'Core requirement': 1, Important: 0.6, Supporting: 0.35 }
const SOURCE = { tool: 'onet_tool', esco: 'esco', onet: 'onet_skill' }

// base: the recorded stage the curated careers describe; skills: the recording's
// [id, label, careers] skill index. Throws when the curated data names an unknown skill or career.
export function buildCuratedStage(base, curated, skills) {
  const idOf = new Map()
  for (const [id, label] of skills) if (!idOf.has(label)) idOf.set(label, id)
  const readings = new Map(base.recommendations[10].matches.map((m) => [m.query, m]))

  const summaries = []
  const details = {}
  curated.careers.forEach((c, i) => {
    const career = base.career[c.code]
    if (!career) throw new Error(`Curated career ${c.code} is not in the dataset`)
    const seen = new Set()
    const have = c.skills.map(([query, requirement]) => {
      const reading = readings.get(query)
      if (!reading) throw new Error(`Curated skill "${query}" is not on the demo profile`)
      // Two typed skills can be read as the same graph skill; keep each row's id unique.
      const id = seen.has(reading.skill_id) ? `${reading.skill_id}#${query}` : reading.skill_id
      seen.add(reading.skill_id)
      return { query, skill_id: id, requirement }
    })
    const develop = c.develop.map(([label, requirement, level, why]) => {
      const id = idOf.get(label)
      if (!id) throw new Error(`Curated skill to develop "${label}" is not in the dataset`)
      return {
        skill_id: id, label, skill_type: id.startsWith('tool:') ? 'tool' : 'skill', requirement, level, why,
        edge_weight: WEIGHT[requirement], sources: [SOURCE[id.split(':')[0]]],
      }
    })
    const summary = {
      rank: i + 1, career_code: c.code, title: career.title, domain: career.domain, score: null,
      fit: c.fit, fit_shown: c.fit, reason: c.reason, summary: c.reason, illustrative: true,
      matched_skills: have.map((s) => ({ skill_id: s.skill_id, label: s.query, query: s.query, requirement: s.requirement, low_confidence: false })),
    }
    summaries.push(summary)
    details[c.code] = {
      ...summary,
      skill_contributions: have.map((s) => ({
        query: s.query, skill_id: s.skill_id, skill_label: s.query, requirement: s.requirement, low_confidence: false, edge_weight: WEIGHT[s.requirement],
      })),
      skills_gap: develop,
      proximity_paths: [],
      story: c.story,
      explanation: [c.reason, c.story.skills, c.story.background, c.story.connection, c.story.develop],
      insufficient: false,
      evidence: base.recommendations[10].evidence,
    }
  })

  // Careers outside the curated ten keep the engine's order after them.
  const rankOf = new Map(summaries.map((s) => [s.career_code, s.rank]))
  const rest = base.careers.careers.filter((c) => c.match && !rankOf.has(c.career_code)).sort((a, b) => a.match.rank - b.match.rank)
  rest.forEach((c, i) => rankOf.set(c.career_code, summaries.length + i + 1))
  const withRank = (c) => (rankOf.has(c.career_code) ? { ...c, match: { rank: rankOf.get(c.career_code), score: null } } : c)

  const recommendations = Object.fromEntries(Object.keys(base.recommendations).map((top) => [top, {
    ...base.recommendations[top], recommendations: summaries.slice(0, Number(top)), insufficient: false, illustrative: true,
  }]))
  const recommendation = Object.fromEntries(Object.entries(base.recommendation).map(([code, r]) => [code, details[code] ?? { ...r, rank: rankOf.get(code) }]))

  return {
    profile: base.profile,
    recommendations,
    recommendation,
    careers: { ...base.careers, careers: base.careers.careers.map(withRank) },
    career: Object.fromEntries(Object.entries(base.career).map(([code, c]) => [code, withRank(c)])),
    run: {
      ...base.run,
      illustrative: true,
      top: summaries.slice(0, 3).map((s) => ({ career_code: s.career_code, title: s.title, score: null })),
      recommendations: summaries.map((s) => ({
        rank: s.rank, previous_rank: null, career_code: s.career_code, title: s.title, domain: s.domain, score: null, fit: s.fit,
        explanation: details[s.career_code].explanation,
        skill_gaps: details[s.career_code].skills_gap.map((g) => ({ label: g.label, requirement: g.requirement })),
      })),
    },
  }
}
