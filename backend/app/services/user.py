from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import select, update
from app.models.user import User
from app.models.skill import Skill, SkillKind, UserSkill
from app.models.availability import AvailabilitySlot

DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

async def complete_onboarding(session, user, body):
    if user.is_onboarded:
        raise HTTPException(409, "User already completed onboarding")

    # Claim the onboarding atomically: the row is locked until commit, so a second simultaneous request waits,
    # then matches zero rows and gets 409 instead of failing on the user_skills primary key. A later 422
    # rolls this back with everything else, because nothing is committed until the end.
    claimed = await session.exec(
        update(User).where(User.id == user.id, User.is_onboarded.is_(False)).values(is_onboarded=True)
    )
    if claimed.rowcount == 0:
        raise HTTPException(409, "User already completed onboarding")

    all_inputs = [*body.teach_skills, *body.learn_skills]
    ids = {s.skill_id for s in all_inputs if s.skill_id is not None}

    if ids:
        found = (await session.exec(select(Skill.id).where(Skill.id.in_(ids)))).all()

        if len(found) != len(ids):
            raise HTTPException(422, "Unknown skill_id")

    custom_names = {s.custom_name.lower(): s.custom_name for s in all_inputs if s.custom_name is not None}
    by_name = {}
    
    # Look up the typed names and create the ones nobody has. If another member creates the same name between
    # our lookup and our insert, the unique index on lower(name) rejects the insert; the savepoint undoes only
    # those inserts (keeping the onboarding claim), and the second pass finds the skill that member just made.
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
    
    teach = [(resolve(s), SkillKind.TEACH, s.proficiency) for s in body.teach_skills]
    learn = [(resolve(s), SkillKind.LEARN, s.proficiency) for s in body.learn_skills]
    entries = teach + learn
    
    resolved_ids = [skill_id for skill_id, _, _ in entries]

    if len(set(resolved_ids)) != len(resolved_ids):
        raise HTTPException(422, "A skill can't appear twice or in both lists")

    userskills = []
    for skill_id, kind, prof in entries:
        userskills.append(
            UserSkill(
                user_id=user.id, 
                skill_id=skill_id, 
                kind=kind, 
                proficiency=prof
            )
        )

    session.add_all(userskills)

    availability_slot = []
    for slot in body.availability.slots:
        availability_slot.append(
            AvailabilitySlot(
                user_id=user.id,
                weekday=DAYS.index(slot.day),
                start_hour=slot.start_hour
            )
        )
    session.add_all(availability_slot)

    user.timezone = body.availability.timezone
    user.is_onboarded = True
    session.add(user)

    await session.commit()
    return user