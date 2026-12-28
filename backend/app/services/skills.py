from fastapi import HTTPException
from app.core.errors import unprocessable
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import delete, select
from app.models.skill import Skill, SkillKind, UserSkill


async def resolve_skills(session, user, teach_skills, learn_skills):
    """Turns the typed teach/learn lists into [(skill_id, kind, proficiency)].

    Checks catalog ids exist, reuses or creates custom skills (case-insensitive), and rejects a skill
    that appears twice or in both lists after resolving. Raises 422 or 409; never commits.
    """
    all_inputs = [*teach_skills, *learn_skills]
    ids = {s.skill_id for s in all_inputs if s.skill_id is not None}

    if ids:
        found = (await session.exec(select(Skill.id).where(Skill.id.in_(ids)))).all()

        if len(found) != len(ids):
            missing = ids - set(found)
            in_teach = any(s.skill_id in missing for s in teach_skills)
            raise unprocessable("teach_skills" if in_teach else "learn_skills", "Unknown skill_id")

    custom_names = {s.custom_name.lower(): s.custom_name for s in all_inputs if s.custom_name is not None}
    by_name = {}

    # Look up the typed names and create the ones nobody has. If another member creates the same name between
    # our lookup and our insert, the unique index on lower(name) rejects the insert; the savepoint undoes only
    # those inserts (keeping the caller's earlier writes), and the second pass finds the skill that member just made.
    for attempt in range(2 if custom_names else 0):
        rows = (await session.exec(select(Skill).where(func.lower(Skill.name).in_(list(custom_names))))).all()
        by_name = {skill.name.lower(): skill for skill in rows}
        missing_names = custom_names.keys() - by_name.keys()
        if not missing_names:
            break

        new_skills = [
            Skill(name=custom_names[key], category="Other", is_custom=True, created_by=user.id)
            for key in missing_names
        ]
        try:
            async with session.begin_nested():
                session.add_all(new_skills)
                await session.flush()
        except IntegrityError:
            if attempt == 1:
                raise HTTPException(409, "Please try again")
            continue
        for skill in new_skills:
            by_name[skill.name.lower()] = skill
        break

    def resolve(s):
        return s.skill_id if s.skill_id is not None else by_name[s.custom_name.lower()].id

    entries = [(resolve(s), SkillKind.TEACH, s.proficiency) for s in teach_skills]
    entries += [(resolve(s), SkillKind.LEARN, s.proficiency) for s in learn_skills]

    resolved_ids = [skill_id for skill_id, _, _ in entries]
    if len(set(resolved_ids)) != len(resolved_ids):
        raise unprocessable("learn_skills", "A skill can't appear twice or in both lists")
    return entries


async def replace_skills(session, user_id: int, entries):
    """Replaces the member's teach and learn skills with the [(skill_id, kind, proficiency)] entries. Never commits.

    The delete is a statement that runs at once, so re-adding the same skill is safe (see replace_availability).
    """
    await session.exec(delete(UserSkill).where(UserSkill.user_id == user_id))
    session.add_all(
        UserSkill(user_id=user_id, skill_id=skill_id, kind=kind, proficiency=proficiency)
        for skill_id, kind, proficiency in entries
    )
