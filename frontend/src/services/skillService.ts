import { mockSkills } from '../data/mockData'
import type { Skill } from '../types'
import { apiRequest, isRealApi } from './apiClient'
import { mockRequest } from './mockClient'

// GET /skills as the backend sends it: numeric id, curated catalog only.
interface SkillResponse {
  id: number
  name: string
  category: string
}

export async function fetchSkills(): Promise<Skill[]> {
  if (isRealApi) {
    const skills = await apiRequest<SkillResponse[]>('/skills')
    // The id stays a string like every other id in the frontend types (see authService.toCurrentUser).
    return skills.map(({ id, name, category }) => ({ id: String(id), name, category }))
  }
  return mockRequest('skills', mockSkills)
}
