from sqlmodel import or_, select
from app.models.session import Session
from app.models.swap_request import SwapRequest


async def get_record(session, user_id):
    """Return the member's credibility counts from their settled sessions. Read-only.

    Two-way sessions count as taught and learned. Absences and late cancels lower attendance_rate (None before any settle).
    """
    results = (await session.exec(
        select(Session, SwapRequest)
        .where(Session.swap_request_id == SwapRequest.id, 
                or_(SwapRequest.requester_id == user_id, 
                SwapRequest.recipient_id == user_id)
            )
        )).all()

    sessions_taught = sessions_learned = no_shows = attended = late_cancels = 0

    for sessions, swap_requests in results:
        if sessions.status == "completed":
            if swap_requests.recipient_id == user_id or swap_requests.swap_type == "two_way":
                sessions_taught += 1
            if swap_requests.requester_id == user_id or swap_requests.swap_type == "two_way":
                sessions_learned += 1
            attended += 1

        if sessions.status == "no_show_confirmed":
            if sessions.absent_user_id == user_id:
                no_shows += 1
            else:
                attended += 1

        if sessions.status == "mutual_no_show":
            no_shows += 1

        if swap_requests.is_late_cancel and swap_requests.cancelled_by == user_id:
            late_cancels += 1

    total = attended + no_shows + late_cancels

    attendance_rate = None if total == 0 else attended / total

    # is_reliable stays False until ratings and disputes exist (Explore phase).
    return {
        "sessions_taught": sessions_taught, 
        "sessions_learned": sessions_learned,
        "no_shows": no_shows, 
        "late_cancels": late_cancels, 
        "attendance_rate": attendance_rate, 
        "is_reliable": False
        }