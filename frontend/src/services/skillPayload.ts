import type { UserSkill } from '../types'

/**
 * A catalog skill goes by id; a skill the member typed goes by name, and the backend matches it to an
 * existing skill case-insensitively or creates it. The frontend's temporary custom-* ids are never sent.
 */
export const toRequestSkill = ({ skill, proficiency }: UserSkill) =>
  skill.isCustom ? { custom_name: skill.name, proficiency } : { skill_id: Number(skill.id), proficiency }
