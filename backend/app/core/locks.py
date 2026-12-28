from sqlmodel import select
from app.core.engine import SessionDep
from app.models.user import User


async def lock_user(session: SessionDep, user_id: int) -> User:
    """Lock the member's row until the transaction ends and return it, freshly read.

    Concurrent writes for one member (two tabs, a double click) then run one at a time, so a check made
    under the lock can't be outdated by the time the write commits. Locks come off on commit or rollback.
    """
    return (await session.exec(
        select(User).where(User.id == user_id).with_for_update().execution_options(populate_existing=True)
    )).one()
