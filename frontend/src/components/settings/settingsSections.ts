import type { SettingsTab } from '../../hooks/useSettingsForm'

export const sectionAnchor = (id: SettingsTab) => `settings-${id}`

/** Scrolls a section to the top of the page, under the sticky bar (its scroll-margin clears the 72px bar). */
export function goToSection(id: SettingsTab) {
  document.getElementById(sectionAnchor(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
