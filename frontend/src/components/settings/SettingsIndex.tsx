import { useEffect, useState } from 'react'
import type { SettingsTab } from '../../hooks/useSettingsForm'
import { goToSection, sectionAnchor } from './settingsSections'

interface SettingsIndexProps {
  sections: { id: SettingsTab; label: string }[]
  // Sections holding unsaved edits, marked with a dot so a long page never hides what still needs saving.
  changed: SettingsTab[]
}

/**
 * The page's table of contents, pinned beside one long settings page: each link scrolls to its section, and the
 * section crossing the upper third of the screen is underlined, so the member always knows where they are.
 */
export default function SettingsIndex({ sections, changed }: SettingsIndexProps) {
  const [current, setCurrent] = useState<SettingsTab>(sections[0].id)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length > 0) setCurrent(visible[0].target.getAttribute('data-section') as SettingsTab)
      },
      // A band from 20% to 35% down the screen: the section passing through it is the one being read.
      { rootMargin: '-20% 0px -65% 0px' },
    )
    for (const { id } of sections) {
      const element = document.getElementById(sectionAnchor(id))
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label="Settings sections" className="hidden lg:sticky lg:top-24 lg:block">
      <ul className="flex flex-col">
        {sections.map(({ id, label }) => {
          const isOn = id === current
          return (
            <li key={id}>
              <a
                href={`#${sectionAnchor(id)}`}
                aria-current={isOn ? 'location' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  setCurrent(id)
                  goToSection(id)
                }}
                className={`flex min-h-10 items-center border-l-2 pl-3.5 text-[14px] font-medium outline-none transition-colors duration-180 ease-kit focus-visible:ring-2 focus-visible:ring-accent ${isOn ? 'border-ink text-ink' : 'border-line text-muted hover:text-ink'}`}
              >
                {label}
                {changed.includes(id) && <span role="img" aria-label=", unsaved changes" className="ml-2 inline-block size-1.5 rounded-full bg-accent" />}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
