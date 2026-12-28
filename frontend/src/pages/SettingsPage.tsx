import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useConnectError } from '../hooks/useConnectError'
import AlertBanner from '../components/common/AlertBanner'
import AccountSection from '../components/settings/AccountSection'
import AvailabilitySection from '../components/settings/AvailabilitySection'
import ProfileSection from '../components/settings/ProfileSection'
import SaveBar from '../components/settings/SaveBar'
import SettingsIndex from '../components/settings/SettingsIndex'
import { goToSection, sectionAnchor } from '../components/settings/settingsSections'
import SkillsSection from '../components/settings/SkillsSection'
import UnsavedChangesGuard from '../components/settings/UnsavedChangesGuard'
import { useAsyncData } from '../hooks/useAsyncData'
import { useAuth, useCurrentUser } from '../hooks/useAuth'
import { useSettingsForm } from '../hooks/useSettingsForm'
import type { SettingsTab } from '../hooks/useSettingsForm'
import { fetchSettings } from '../services/settingsService'
import type { ProfileSettings } from '../types'
import { SettingsBodySkeleton } from '../components/common/pageSkeletons'

const TAB_LABELS: Record<SettingsTab, string> = {
  profile: 'Profile',
  skills: 'Skills',
  availability: 'Availability',
  account: 'Account',
}

const TAB_IDS = Object.keys(TAB_LABELS) as SettingsTab[]
// Fixed, so the index's scroll watcher is set up once rather than on every render.
const SECTIONS = TAB_IDS.map((id) => ({ id, label: TAB_LABELS[id] }))

function SettingsForm({ initial }: { initial: ProfileSettings }) {
  const { refresh } = useAuth()
  const { id: myId } = useCurrentUser()
  // Reloads the signed-in member after a save, so the navbar shows a new name straight away.
  const form = useSettingsForm(initial, refresh)
  const [searchParams] = useSearchParams()
  useConnectError()
  // An old ?tab= link (or a shared one) still lands on its section, now by scrolling to it once on arrival.
  const linked = TAB_IDS.find((id) => id === searchParams.get('tab'))
  useEffect(() => {
    if (linked) goToSection(linked)
  }, [linked])

  // Each group anchors its part of the page; scroll-margin keeps it clear of the 72px bar when jumped to.
  // The first row starts level with the index, so it drops its top padding.
  const anchor = (id: SettingsTab) => ({ id: sectionAnchor(id), 'data-section': id, className: `scroll-mt-24 ${id === 'profile' ? '[&>section]:pt-0' : ''}` })

  return (
    <>
      {/* One page: the index pinned on the left (desktop), every group down the right. Phones get one scroll. */}
      <div className="grid items-start gap-10 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-14">
        <SettingsIndex sections={SECTIONS} changed={form.changedTabs} />
        <div className="flex flex-col">
          <div {...anchor('profile')}><ProfileSection draft={form.draft} profileId={myId} onChange={form.update} /></div>
          <div {...anchor('skills')}><SkillsSection draft={form.draft} onChange={form.update} /></div>
          <div {...anchor('availability')}><AvailabilitySection draft={form.draft} onChange={form.update} /></div>
          <div {...anchor('account')}>
            <AccountSection
              accounts={form.draft.connectedAccounts}
              isDirty={form.isDirty}
              onToggle={(provider, showOnProfile) => form.update({
                connectedAccounts: form.draft.connectedAccounts.map((item) => (item.provider === provider ? { ...item, showOnProfile } : item)),
              })}
              onAccountsChange={form.replaceAccounts}
            />
          </div>
        </div>
      </div>
      <SaveBar
        isDirty={form.isDirty}
        isSaving={form.isSaving}
        errors={form.errors}
        tabLabels={TAB_LABELS}
        onSave={form.save}
        onDiscard={form.discard}
        onGoToTab={goToSection}
      />
      <UnsavedChangesGuard isDirty={form.isDirty} />
    </>
  )
}

export default function SettingsPage() {
  const settings = useAsyncData(fetchSettings)

  return (
    <>
      <title>Settings · Skill Swap</title>
      {/* Bottom padding keeps the last field clear of the pinned save bar. */}
      <main id="main" tabIndex={-1} className="page-x py-6 pb-40 outline-none sm:py-8 sm:pb-32">
        <h1 className="text-[34px] font-normal tracking-[-0.03em] text-ink">Settings</h1>
        <div className="mt-8">
          {settings.data === null && settings.status === 'loading' && (
            <div role="status" aria-label="Loading settings"><SettingsBodySkeleton /></div>
          )}
          {settings.status === 'error' && <AlertBanner message="We couldn't load your settings." onRetry={settings.retry} />}
          {/* Mounted once with the loaded values; later saves update the form's own copy. */}
          {settings.data !== null && settings.status !== 'error' && <SettingsForm initial={settings.data} />}
        </div>
      </main>
    </>
  )
}
