from datetime import timedelta

# The product's time and size rules in one place, so services never repeat a number.
# They mirror frontend/src/utils (sessions.ts, timeSlots.ts, chat.ts); change both together.

# Cancelling is free until this long before the start; proposed times must be at least this far away.
CANCEL_CUTOFF = timedelta(hours=2)

# An ended session settles this long after its end, unless both members press Confirm now first.
SETTLE_WINDOW = timedelta(hours=24)

# A held slot (and its escrowed credit) is released after this, or at the cancel cutoff if that comes first.
HOLD_DURATION = timedelta(hours=48)

# The Join button opens this long before the start.
JOIN_WINDOW = timedelta(minutes=10)

# Every session is one hour.
SESSION_LENGTH = timedelta(minutes=60)

# Request notes, counter notes and concern reasons.
MAX_NOTE_LENGTH = 200
