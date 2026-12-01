import { useEffect, useState } from 'react'

import { getCareer, getRecommendation } from '../api.js'
import CareerGraph from '../CareerGraph.jsx'
import CareerPlan from '../CareerPlan.jsx'
import { Disclosure, Meter, Notice, PageHeader, Pill, SaveButton, Status } from '../components.jsx'
import { backgroundStory, connectionStory, developStory, skillsStory } from '../explain.js'
import { CAREER_TABS, LEVELS, capitalise, fitLabel, sourceNames, shownFit } from '../format.js'
import { Icon } from '../icons.jsx'

// The skills to develop shown before "show more"; the rest keep their order.
const NEXT_STEPS = 3
const ABOUT_TASKS = 5
const TECHNICAL_ID = 'how-calculated'

// tab: 'fit', 'plan' or nothing for the overview; each has its own address.
export default function CareerDetailScreen({ code, tab = 'overview' }) {
  const [profile, setProfile] = useState(null)
  const [career, setCareer] = useState(null)
  const [error, setError] = useState(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    // App keys this screen by career code, so state starts fresh for each career.
    let current = true
    getCareer(code)
      .then(async (result) => {
        // Only a career linked to the user's skills has an explained match.
        const match = result.match ? await getRecommendation(code) : null
        if (!current) return
        setProfile(result)
        setCareer(match)
      })
      .catch((err) => current && setError(err.message))
    return () => {
      current = false
    }
  }, [code, reload])

  const back = profile?.match
    ? { href: '#/matches', label: 'All my matches' }
    : { href: '#/careers', label: 'All careers' }

  if (!profile) {
    return (
      <>
        <PageHeader title="Career" back={back} />
        <Status loading={!error} error={error} />
      </>
    )
  }

  const subtitle = career
    ? `Match #${career.rank} · ${capitalise(profile.domain)}`
    : `${capitalise(profile.domain)} · not linked to your skills yet`

  return (
    <>
      <PageHeader title={profile.title} subtitle={subtitle} back={back}>
        <SaveButton code={code} saved={profile.saved} />
      </PageHeader>

      <nav className="filters page-tabs" aria-label="Sections of this career">
        {CAREER_TABS.map((t) => (
          <a
            key={t.value}
            href={`#/careers/${code}${t.suffix}`}
            className={t.value === tab ? 'filter on' : 'filter glass'}
            aria-current={t.value === tab ? 'page' : undefined}
          >
            {t.label}
          </a>
        ))}
      </nav>

      {tab === 'overview' && <Overview profile={profile} career={career} />}
      {tab === 'fit' && (career ? <MatchDetail career={career} /> : <NotLinked />)}
      {tab === 'plan' && (
        <CareerPlan
          title={profile.title}
          code={code}
          have={career ? career.skill_contributions : []}
          gap={career ? career.skills_gap : profile.requirements}
          matched={Boolean(career)}
          onProfileChanged={() => setReload((n) => n + 1)}
        />
      )}
    </>
  )
}

function NotLinked() {
  return (
    <Notice icon="bulb" title="None of your skills link to this career yet" action={{ href: '#/profile', label: 'Edit skills' }}>
      Add skills this career requires that you already have, and it will be ranked and explained for you.
    </Notice>
  )
}

export function MatchDetail({ career }) {
  return (
    <>
      <section className="hero-card" aria-labelledby="match-heading">
        <h2 className="mono" id="match-heading"><i aria-hidden="true" />Why it suits you</h2>
        <p className="hero-figure">{fitLabel(shownFit(career))}</p>
        <p className="hero-sub">
          #{career.rank} of your matches
          {career.illustrative && <span className="illustrative"> · Illustrative example</span>}
        </p>
        <p className="hero-reason">{career.reason}</p>
      </section>

      <WhyItFits career={career} />

      <div className="split-2">
        <SkillsYouHave skills={career.skill_contributions} />
        <SkillsToDevelop gap={career.skills_gap} code={career.career_code} />
      </div>

      <HowWeArrived />
      {/* Illustrative demo matches have no engine scores to show. */}
      {!career.illustrative && <TechnicalExplanation career={career} />}
    </>
  )
}

// The four parts of the match in plain language, each restating what the API returned.
function WhyItFits({ career }) {
  return (
    <section className="card panel why-fits" aria-labelledby="why-heading">
      <h2 id="why-heading">What this match is based on</h2>
      <div className="why-part">
        <h3><Icon name="check" size={16} />Your skills</h3>
        <p>{career.story?.skills ?? skillsStory(career)}</p>
      </div>
      <div className="why-part">
        <h3><Icon name="user" size={16} />Your background</h3>
        <p>{career.story?.background ?? backgroundStory(career)}</p>
      </div>
      <div className="why-part">
        <h3><Icon name="graph" size={16} />How your skills connect to this career</h3>
        <p>{career.story?.connection ?? connectionStory(career)}</p>
        <CareerGraph career={career} />
      </div>
      <div className="why-part">
        <h3><Icon name="roadmap" size={16} />What to build next, and why</h3>
        <p>{career.story?.develop ?? developStory(career)}</p>
        <p className="panel-foot"><a href={`#/careers/${career.career_code}/plan`}>Track these in your skills plan <Icon name="forward" size={14} /></a></p>
      </div>
    </section>
  )
}

// The method, without numbers, for anyone who wants to know how matches are made.
function HowWeArrived() {
  return (
    <section className="card panel">
      <Disclosure summary="How we arrived at this recommendation">
        <p>
          AjiraGuide compares your profile with 24 tech careers described by O*NET, the US occupational database, and
          ESCO, the European skills classification. Both list the skills and tools each career requires and how much
          it needs each one.
        </p>
        <p>
          <b>Reading your skills.</b> The skills you type are matched by meaning, not exact words, so “SQL” finds
          Structured Query Language. When a match is uncertain, we say so and it counts for less.
        </p>
        <p>
          <b>Comparing you with each career.</b> Each career is ranked on four things: how many of your skills it
          requires, how closely your skills as a whole resemble its description, how near it sits to your skills in a
          graph that links careers to skills, and, if you added them, how well your studies, interests and experience
          fit its description. Most of the weight goes to the skills the career requires.
        </p>
        <p>
          <b>Choosing skills to build.</b> Skills the career requires that you have not listed are ordered by how much
          the career needs them, then by how particular they are to this career, so skills that set it apart come
          before skills nearly every career uses.
        </p>
        <p>
          <b>What a match means.</b> Matches rank careers against each other for the profile you entered. They are not
          a measure of how qualified you are or a prediction of success, and they change when your profile does.
        </p>
      </Disclosure>
    </section>
  )
}

function SkillsYouHave({ skills }) {
  return (
    <section className="card panel" aria-labelledby="have-heading">
      <div className="ph">
        <h2 id="have-heading">Skills you already have</h2>
        <span className="num">{skills.length}</span>
      </div>
      {skills.length ? (
        <ul className="list">
          {skills.map((s) => (
            <li key={s.skill_id} className="row">
              <span className={s.low_confidence ? 'av unsure' : 'av have'}>
                <Icon name={s.low_confidence ? 'alert' : 'check'} size={16} />
              </span>
              <span className="row-main">
                <b>{s.skill_label}</b>
                {s.low_confidence ? (
                  <span className="sub">Unsure match for your “{s.query}”. <a href="#/profile">Reword it</a></span>
                ) : (
                  s.query.toLowerCase() !== s.skill_label.toLowerCase() && <span className="sub">You said “{s.query}”</span>
                )}
              </span>
              <span className="row-value">
                <Pill>{s.requirement}</Pill>
                {s.low_confidence && <Pill tone="warn">Unsure match</Pill>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">This career does not directly require any of your listed skills.</p>
      )}
    </section>
  )
}

function GapRow({ skill, position }) {
  return (
    <li className="row">
      <span className="av num"><span className="visually-hidden">Priority </span>{position}</span>
      <span className="row-main">
        <b>{skill.label}</b>
        <span className="sub">{skill.why ?? capitalise(skill.skill_type)}</span>
      </span>
      <span className="row-value">
        {skill.level && <Pill tone={skill.level === 'foundation' ? 'match' : 'neutral'}>{LEVELS[skill.level]}</Pill>}
        <Pill>{skill.requirement}</Pill>
      </span>
    </li>
  )
}

function SkillsToDevelop({ gap, code }) {
  const first = gap.slice(0, NEXT_STEPS)
  const rest = gap.slice(NEXT_STEPS)
  return (
    <section className="card panel" aria-labelledby="develop-heading">
      <div className="ph">
        <h2 id="develop-heading">Skills to develop</h2>
        <span className="num">Top {gap.length}</span>
      </div>
      {gap.length ? (
        <>
          <p className="muted small">
            Start with these. They are what the career needs most, and more specific to it than skills most careers share.
          </p>
          <ol className="list">
            {first.map((g, i) => <GapRow key={g.skill_id} skill={g} position={i + 1} />)}
          </ol>
          {rest.length > 0 && (
            <Disclosure summary={`Show ${rest.length} more`} className="more">
              <ol className="list" start={NEXT_STEPS + 1}>
                {rest.map((g, i) => <GapRow key={g.skill_id} skill={g} position={NEXT_STEPS + i + 1} />)}
              </ol>
            </Disclosure>
          )}
          <p className="panel-foot"><a href={`#/careers/${code}/plan`}>Track these in the skills plan <Icon name="forward" size={14} /></a></p>
        </>
      ) : (
        <p className="empty">Your skills already include every skill this career requires.</p>
      )}
    </section>
  )
}

// Everything the score is computed from, unchanged from the engine: the full
// explanation, the three components and their weights, the graph and the
// data source of every skill to develop.
function TechnicalExplanation({ career }) {
  const c = career.components
  const w = career.weights
  return (
    <section className="card panel">
      <Disclosure summary="Technical details: how the score was calculated" id={TECHNICAL_ID} className="technical">
        <p className="muted small">For evaluation and inspection: the engine's own figures, unchanged.</p>
        <h3>What the match score means</h3>
        <p>
          The match score runs from 0 to 1 and ranks careers against each other for the skills you listed. It is not a
          percentage, a measure of how qualified you are, or a prediction of success in the career.
        </p>
        <p>
          It measures how well your skills fit the career, not how many of its requirements you meet, so a strong match
          can still leave skills to develop. Scores change when you edit your skills, so compare careers within one list
          rather than over time.
        </p>

        <h3>Full explanation</h3>
        <div className="explanation">
          {career.explanation.map((sentence) => <p key={sentence}>{sentence}</p>)}
        </div>

        <h3>Score breakdown</h3>
        {w.background == null ? (
          <p className="formula num">
            score = {w.coverage.toFixed(2)} × coverage + {w.profile_similarity.toFixed(2)} × similarity
            {' '}+ {w.graph_proximity.toFixed(2)} × proximity = {career.score.toFixed(2)}
          </p>
        ) : (
          <p className="formula num">
            score = {(1 - w.background).toFixed(2)} × ({w.coverage.toFixed(2)} × coverage + {w.profile_similarity.toFixed(2)} × similarity
            {' '}+ {w.graph_proximity.toFixed(2)} × proximity) + {w.background.toFixed(2)} × background = {career.score.toFixed(2)}
          </p>
        )}
        <div className="meters stacked">
          <Meter label="Coverage: the share of your listed skills this career uses" value={c.coverage} weight={w.coverage} />
          <Meter label="Similarity: how closely your skills match the O*NET description of the role" value={c.profile_similarity} weight={w.profile_similarity} />
          <Meter label="Proximity: closeness in the skills graph, where the closest career scores 1.00" value={c.graph_proximity} weight={w.graph_proximity} />
          {w.background != null && (
            <Meter label="Background: how closely your interests, studies and experience match the role's description" value={c.background_similarity} weight={w.background} />
          )}
        </div>

        <h3>How your skills were matched</h3>
        <ul className="list">
          {career.skill_contributions.map((s) => (
            <li key={s.skill_id} className="row evidence">
              <span className="row-main">
                <b>“{s.query}” → {s.skill_label}</b>
                <span className="sub num">
                  Match similarity {s.match_similarity.toFixed(2)}{s.low_confidence && ' (below the confidence threshold)'}
                  {' '}· requirement weight {s.edge_weight.toFixed(2)} · share of coverage {s.coverage_share.toFixed(2)}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <h3>Where the skills to develop come from</h3>
        <p className="muted small">Ordered by requirement weight squared times how specific the skill is to this career (IDF).</p>
        <ol className="list">
          {career.skills_gap.map((g) => (
            <li key={g.skill_id} className="row evidence">
              <span className="row-main">
                <b>{g.label}</b>
                <span className="sub num">
                  {sourceNames(g.sources)} · requirement weight {g.edge_weight.toFixed(2)} · IDF {g.idf.toFixed(2)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </Disclosure>
    </section>
  )
}

// General information about a career from O*NET and ESCO, the same for every student. The first
// core tasks, job titles and typical preparation show; everything else waits behind a disclosure.
export function AboutCareer({ description, about }) {
  const tasks = about?.tasks ?? []
  const first = tasks.slice(0, ABOUT_TASKS)
  const rest = tasks.slice(ABOUT_TASKS)
  return (
    <section className="card panel about-career" aria-labelledby="about-heading">
      <h2 id="about-heading">About this career</h2>
      <p className="explanation-lead">{description}</p>
      {about && (
        <>
          <h3>What they do</h3>
          <ul className="task-list">
            {first.map((t) => <li key={t.task}>{t.task}</li>)}
          </ul>
          {rest.length > 0 && (
            <Disclosure summary={`Show all ${tasks.length} tasks`} className="more">
              <ul className="task-list">
                {rest.map((t) => <li key={t.task}>{t.task}</li>)}
              </ul>
            </Disclosure>
          )}

          <div className="about-grid">
            <div>
              <h3>Job titles in this field</h3>
              <ul className="chips">
                {about.titles.map((t) => <li key={t} className="chip tag">{t}</li>)}
              </ul>
            </div>
            <div>
              <h3>Typical preparation</h3>
              <p>{about.preparation.education}</p>
              <p className="muted small">{about.preparation.name}. Requirements vary by employer and country.</p>
            </div>
          </div>

          <Disclosure summary="More about this career">
            <h3>Knowledge it draws on most</h3>
            <ul className="chips">
              {about.knowledge.map((k) => <li key={k} className="chip tag">{k}</li>)}
            </ul>
            {about.related.length > 0 && (
              <>
                <h3>Related careers</h3>
                <ul className="chips">
                  {about.related.map((r) => (
                    <li key={r.career_code} className="chip tag"><a href={`#/careers/${r.career_code}`}>{r.title}</a></li>
                  ))}
                </ul>
              </>
            )}
          </Disclosure>
          <p className="muted small about-source">Source: {about.sources}. Tasks and preparation describe the occupation in general, as O*NET records it.</p>
        </>
      )}
    </section>
  )
}

// What the career is and what it asks for, from the knowledge graph; the same for every student
// except the line saying how it fits them.
function Overview({ profile, career }) {
  return (
    <>
      {career ? (
        <Notice icon="graph" title={`${fitLabel(shownFit(career))} · #${career.rank} of your matches`} action={{ href: `#/careers/${profile.career_code}/fit`, label: 'Why it fits' }}>
          {career.reason}
        </Notice>
      ) : (
        <NotLinked />
      )}

      <AboutCareer description={profile.description} about={profile.about} />

      <div className="split-2">
        <section className="card panel">
          <div className="ph">
            <h2>What this career requires</h2>
            <span className="num">{profile.skill_count}</span>
          </div>
          <p className="muted small">The most important first; skills distinctive to this career lead.</p>
          <ol className="list">
            {profile.requirements.map((r, i) => (
              <li key={r.skill_id} className="row">
                <span className={r.have ? 'av have' : 'av num'}>{r.have ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="row-main">
                  <b>{r.label}</b>
                  <span className="sub">{capitalise(r.skill_type || 'skill')}{r.have && ' · you have this'}</span>
                </span>
                <span className="row-value"><Pill>{r.requirement}</Pill></span>
              </li>
            ))}
          </ol>
          <p className="panel-foot"><a href={`#/careers/${profile.career_code}/plan`}>Plan these skills <Icon name="forward" size={14} /></a></p>
        </section>

        <section className="card panel">
          <div className="ph">
            <h2>Tools used</h2>
            <span className="num">{profile.tool_count}</span>
          </div>
          <p className="muted small">The software this career relies on most.</p>
          <ul className="chips">
            {profile.tools.map((t) => (
              <li key={t.skill_id} className="chip tag">{t.label}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
