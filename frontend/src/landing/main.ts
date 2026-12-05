import { LEARN_SUGGESTIONS, matchDemo, TEACH_SUGGESTIONS } from '../data/landingDemo'
import type { DemoMatch } from '../data/landingDemo'

// The landing page (index.html) is static HTML on the design kit; this script only adds the two things
// that need data: the "Try a swap" demo and the signed-in member's buttons. The kit's own scripts
// (public/assets/system.js and friends) run the nav, hovers and the moment.

const norm = (skill: string) => skill.trim().toLowerCase()
const titleCase = (skill: string) => skill.trim().replace(/\s+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())

// --- Try a swap: two pickers (a chip row and a free-text field each) and one result line.

type Side = 'teach' | 'learn'
const picked: Record<Side, string | null> = { teach: null, learn: null }

function chip(skill: string, pressed: boolean, custom = false) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = custom ? 'demo-chip demo-chip--custom' : 'demo-chip'
  button.textContent = skill
  button.dataset.skill = skill
  button.setAttribute('aria-pressed', String(pressed))
  return button
}

function renderChips(side: Side) {
  const row = document.querySelector<HTMLElement>(`[data-demo-chips="${side}"]`)
  if (!row) return
  const suggestions = side === 'teach' ? TEACH_SUGGESTIONS : LEARN_SUGGESTIONS
  const value = picked[side]
  const chips = suggestions.map((skill) => chip(skill, value !== null && norm(skill) === norm(value)))
  // A typed skill that isn't a suggestion becomes its own pressed chip, so clearing it works the same way.
  if (value !== null && !suggestions.some((skill) => norm(skill) === norm(value))) chips.push(chip(value, true, true))
  row.replaceChildren(...chips)
}

function describe(match: DemoMatch, teach: string, learn: string) {
  if (match.kind === 'mutual') {
    return { tag: 'Two-way swap', title: `You and ${match.partner.name}`, line: `${match.partner.name} teaches you ${learn} and you teach ${match.partner.name} ${teach}, an hour for an hour.` }
  }
  if (match.kind === 'one_way') {
    const extra = match.student ? ` ${match.student.name} wants to learn ${teach} from you.` : ''
    return { tag: 'One-way session', title: `${match.partner.name} teaches you`, line: `${match.partner.name} teaches you ${learn} for an hour, with nothing owed back.${extra}` }
  }
  const extra = match.student ? ` Meanwhile, ${match.student.name} wants to learn ${teach} from you.` : ''
  return { tag: 'Not listed yet', title: `Whoever teaches ${learn}`, line: `Nobody here teaches ${learn} yet. List it as a skill you want and you see them when they join.${extra}` }
}

function renderResult() {
  const result = document.querySelector<HTMLElement>('[data-demo-result]')
  if (!result) return
  const { teach, learn } = picked
  const tag = result.querySelector<HTMLElement>('[data-demo-tag]')
  const title = result.querySelector<HTMLElement>('[data-demo-title]')
  const line = result.querySelector<HTMLElement>('[data-demo-line]')
  if (!tag || !title || !line) return
  if (teach && learn && norm(teach) === norm(learn)) {
    tag.textContent = 'Pick two skills'
    title.textContent = 'Teach one skill, learn another'
    line.textContent = `You picked ${teach} on both sides. Swaps pair two different skills.`
  } else if (teach && learn) {
    const text = describe(matchDemo(teach, learn), teach, learn)
    tag.textContent = text.tag
    title.textContent = text.title
    line.textContent = text.line
  } else {
    tag.textContent = 'Your match'
    title.textContent = teach ? 'Now pick a skill to learn' : learn ? 'Now pick a skill to teach' : 'Pick one skill on each side'
    line.textContent = 'The demo shows who you would swap with, or who would teach you one-way.'
  }
  result.dataset.state = teach && learn ? 'matched' : 'empty'
}

function wireDemo() {
  for (const side of ['teach', 'learn'] as const) {
    renderChips(side)
    document.querySelector(`[data-demo-chips="${side}"]`)?.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-skill]')
      if (!button) return
      const skill = button.dataset.skill ?? ''
      picked[side] = picked[side] !== null && norm(picked[side]) === norm(skill) ? null : skill
      renderChips(side)
      renderResult()
    })
    // A one-field form submits on Enter by itself, so no extra button competes with the page's actions.
    document.querySelector<HTMLFormElement>(`[data-demo-form="${side}"]`)?.addEventListener('submit', (event) => {
      event.preventDefault()
      const input = (event.currentTarget as HTMLFormElement).querySelector('input')
      if (!input?.value.trim()) return
      picked[side] = titleCase(input.value)
      input.value = ''
      renderChips(side)
      renderResult()
    })
  }
  renderResult()
}

// --- Signed-in members: every "Create your profile" becomes "Go to your dashboard", so the main action
// keeps one wording on the page either way.

async function isSignedIn() {
  if (import.meta.env.VITE_API === 'real') {
    try {
      return (await fetch('/api/v1/users/me', { credentials: 'same-origin' })).ok
    } catch {
      return false
    }
  }
  try {
    return localStorage.getItem('mock-session') === '1'
  } catch {
    return false
  }
}

async function wireMemberActions() {
  if (!(await isSignedIn())) return
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-main-action]')) {
    link.href = '/dashboard'
    // The label is the first text node, so the kit's drawn arrow after it stays in place.
    const label = [...link.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
    if (label) label.textContent = 'Go to your dashboard'
  }
  document.querySelector('[data-sign-in]')?.remove()
}

wireDemo()
void wireMemberActions()
