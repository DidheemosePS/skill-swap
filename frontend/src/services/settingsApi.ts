import type { ConnectedAccount, Proficiency, ProfileSettings, SocialProvider, UserSkill, Weekday } from '../types'
import { ApiError } from './apiClient'
import { toRequestSkill } from './skillPayload'
import type { SettingsError, SettingsTab } from '../hooks/useSettingsForm'

// GET and PUT /users/me/settings answer with this shape: numeric ids, snake_case, url may be null.
interface UserSkillResponse {
  skill: { id: number; name: string; category: string }
  proficiency: Proficiency
}

export type ConnectedAccountResponse = { provider: SocialProvider; username: string; url: string | null; show_on_profile: boolean }

export interface SettingsResponse {
  name: string
  headline: string
  bio: string
  teach_skills: UserSkillResponse[]
  learn_skills: UserSkillResponse[]
  availability: { timezone: string; slots: { day: Weekday; start_hour: number }[] }
  connected_accounts: ConnectedAccountResponse[]
}

// Ids stay strings in the frontend types, as in skillService.
const toUserSkill = ({ skill, proficiency }: UserSkillResponse): UserSkill => ({
  skill: { id: String(skill.id), name: skill.name, category: skill.category },
  proficiency,
})

/** Maps the accounts list shared by GET settings and DELETE /users/me/accounts/{provider}. */
export const toConnectedAccounts = (accounts: ConnectedAccountResponse[]): ConnectedAccount[] =>
  accounts.map(({ provider, username, url, show_on_profile }) => ({ provider, username, url: url ?? '', showOnProfile: show_on_profile }))

export const toSettings = (response: SettingsResponse): ProfileSettings => ({
  name: response.name,
  headline: response.headline,
  bio: response.bio,
  teachSkills: response.teach_skills.map(toUserSkill),
  learnSkills: response.learn_skills.map(toUserSkill),
  availability: {
    timezone: response.availability.timezone,
    slots: response.availability.slots.map(({ day, start_hour }) => ({ day, startHour: start_hour })),
  },
  connectedAccounts: toConnectedAccounts(response.connected_accounts),
})

export const toSettingsBody = (settings: ProfileSettings) => ({
  name: settings.name,
  headline: settings.headline,
  bio: settings.bio,
  teach_skills: settings.teachSkills.map(toRequestSkill),
  learn_skills: settings.learnSkills.map(toRequestSkill),
  availability: {
    timezone: settings.availability.timezone,
    slots: settings.availability.slots.map(({ day, startHour }) => ({ day, start_hour: startHour })),
  },
  connected_accounts: settings.connectedAccounts.map(({ provider, showOnProfile }) => ({ provider, show_on_profile: showOnProfile })),
})

// Which tab each failing field of a 422 belongs to, so the save bar can offer "Go to ...".
const FIELD_TAB: Record<string, SettingsTab> = {
  name: 'profile',
  headline: 'profile',
  bio: 'profile',
  teach_skills: 'skills',
  learn_skills: 'skills',
  availability: 'availability',
  connected_accounts: 'account',
}

/**
 * A 422's detail is [{ loc: ['body', field, ...], msg }]. Fields we can't place (such as 'onboarding') are
 * dropped, and the caller falls back to the generic toast when nothing is left.
 */
export function toSettingsErrors(error: unknown): SettingsError[] {
  if (!(error instanceof ApiError) || error.status !== 422 || !Array.isArray(error.detail)) return []
  return error.detail.flatMap((item: { loc?: unknown[]; msg?: string }) => {
    const tab = FIELD_TAB[String(item.loc?.[1])]
    return tab ? [{ tab, message: item.msg ?? 'Check this section.' }] : []
  })
}
