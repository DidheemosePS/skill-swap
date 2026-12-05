import type { WeeklyAvailability } from './availability'
import type { UserSkill } from './user'

export interface OnboardingPayload {
  teachSkills: UserSkill[]
  learnSkills: UserSkill[]
  availability: WeeklyAvailability
}
