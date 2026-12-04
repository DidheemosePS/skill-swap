from fastapi import HTTPException
from sqlmodel import select
from app.models.skill import Skill

async def complete_onboarding(session, user, body):
    if user.is_onboarded:
        raise HTTPException(409, "User already completed onboarding")

    all_inputs = [*body.teach_skills, *body.learn_skills]
    ids = {s.skill_id for s in all_inputs if s.skill_id is not None}
    
    found = await session.exec(select(Skill).where(Skill.id.in_(ids)))

    if len(found) != len(ids):
        raise HTTPException(422, "Unknown skill_id") 