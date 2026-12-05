# Skill Swap: Master Blueprint & Project Plan

## 1. Executive Summary & Core Architectural Mechanics

**Skill Swap** is a peer-to-peer skill-sharing platform. The MVP is **100% free**: no credits, no passes, no wallet, and no payment integrations. Any member can propose either kind of request:
* **Two-Way Swap:** User A teaches User B a skill and User B teaches User A one back, in 1-hour sessions.
* **One-Way Session:** a 1-hour session where one member teaches and the other learns, with nothing owed back.

**Credibility-based approval:** fairness comes from the recipient's choice, not from locked funds or caps. Every request shows the requester's verified record (reliability, sessions taught and learned, no-shows), and the recipient accepts or declines on that.

**Kept trust rules:** a 2-hour cancellation cutoff; a presence check 10 minutes after the start to catch no-shows, with the room open until the scheduled end so latecomers still hold a valid session; and attendance from lightweight join/leave signals, so routine sessions cost nothing in AI calls.

---

## 2. Platform Architecture & Tech Stack

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND ARCHITECTURE                          │
│        React (TypeScript) + Tailwind CSS + WebSocket Client            │
│               Package Manager: pnpm | Linter: oxlint                   │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTPS / WSS
┌──────────────────────────────────▼─────────────────────────────────────┐
│                         BACKEND API ROUTER                             │
│       FastAPI (Python) + WebSockets Engine | Tooling: uv               │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ SQLModel ORM
┌──────────────────────────────────▼─────────────────────────────────────┐
│                          DATABASE & STORAGE                            │
│                     PostgreSQL (Relational Store)                      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Complete Page Breakdown & Frontend Functionality

### 🚪 0. Landing Page (`/`)
* **Purpose:** The only public page. Shows a visitor how skill swapping works, including trying a match, before they sign in, and explains that it's free and how requests are judged on credibility (pre-launch: no testimonials, member counts or ratings; one footer line says the people shown are examples).
* **Build:** a static page (`frontend/index.html`) on the tasteskill design kit (`frontend/public/assets`), not a React route: every section is exactly one or two screens, on one `.wrap`, and the kit's gate must pass (`GATE: PASS` on 2026-12-04). The React app is `frontend/app.html`; the server sends every path except `/` there.
* **Layout & Key UI Elements (one screen each unless noted):**
  * **Nav:** the `skill/swap` wordmark, five section words (Demo, Requests, Steps, Safety, Questions), `Sign in` and the main action `Create your profile` (to `/login`).
  * **Hero:** "Free one-hour skill swaps, taught online", the lead, `Create your profile` and `Try a swap`; on the right the app's Requests screen with a small card that steps to "Booked".
  * **Try a swap:** the demo: per side, six suggestion chips plus a free-text field; the result says `Two-way swap`, `One-way session` or "Not listed yet". Same-skill picks are refused.
  * **App frame:** Messages, the conversation list beside Evan's open request with his record line.
  * **Book a swap in 3 steps:** three cards, each with its own drawn screen (profile, request times, the next-up tile with Join). Two screens on tablets and phones.
  * **Two ways to swap, both free:** two-way and one-way side by side as member cards, on the surface band with the dealt `iris-opens` moment.
  * **Built so a skill swap is safe to give** (two screens): the sender's record, the Reliable Swapper rules, recorded attendance, both-sides ratings.
  * **Questions:** five answers open (three on phones) beside the Google and GitHub sign-in marks.
  * **Close and footer** (one section): "Create your profile in three steps", the button, the wordmark set large, then the link columns.
* **Interactions & Behavior:**
  * Visitors get `Sign in` and `Create your profile` (both to `/login`); a signed-in member sees every `Create your profile` read `Go to your dashboard` (to `/dashboard`) and no `Sign in` (`frontend/src/landing/main.ts`).
  * The demo is client-only: fixtures and matching live in `src/data/landingDemo.ts`; no API calls.
* **Login (`/login`, `LoginPage`):** the dedicated sign-in route, outside the gate, rendering the provider panel (`SignInPanel`). A signed-in visitor never sees the form: they are sent to the URL they originally wanted (passed by `AuthGate` in router state) or to `/dashboard`. `AuthGate` redirects signed-out visits to any private page here with that return-to state, and signing out anywhere navigates here explicitly with no return-to.
* **404 (`*`, `NotFoundPage`):** any unknown URL shows a standalone not-found page beside the landing, outside the gate, so visitors see it without being asked to sign in. Two dashed empty seats around the exchange mark, a large `404` figure, the bad path named, and adaptive actions: members get `Go to your dashboard` / `Explore members`, visitors `Go to the home page` / `Sign in`.

---

### 🌐 1. Onboarding Flow (`/onboarding`)
* **Purpose:** Transform a newly authenticated user into a fully discoverable swapper by capturing their teach/learn inventory and recurring weekly availability.
* **Layout & Key UI Elements:**
  * Multi-step progress container (`Step 1 of 3`).
  * **Step 1 (Teach Skills):** Autocomplete search input, proficiency selector (`Beginner`, `Intermediate`, `Expert`), and removable skill badges.
  * **Step 2 (Learn Skills):** Autocomplete search input, desired target proficiency selector, and removable target skill badges.
  * **Step 3 (Availability):** Interactive 7-day calendar block grid (Mon–Sun) with selectable time slots and a live "Swap Card" preview.
* **Interactions & Behavior:**
  * **Validation:** Step 1 and Step 2 require at least 1 skill selection before `Next` activates. Step 2 blocks adding skills already selected in Step 1.
  * **Completion:** Submitting Step 3 posts profile setup data, sets `is_onboarded = true`, and redirects to `/dashboard`.

---

### 🏠 2. Dashboard / Feed (`/dashboard`)
* **Purpose:** Operational home base displaying match recommendations, the member's own record, and upcoming appointments.
* **Layout & Key UI Elements:**
  * **Top navigation (all pages):** one 72px bar: the logo, the four places as plain links with the current one underlined (Dashboard, Explore, Messages with its unread count, Sessions) and the avatar menu (Public profile, Settings, Sign out). Phones move the places to fixed bottom tabs with the same counts; the tabs hide while a chat thread is open. Every page sits on the same side margins as the bar.
  * **Header:** `Good evening, {first name}` with the date and a count ("1 thing to do"), and `Find a swap` (to Explore) on the right.
  * **Your week:** a strip of the seven days from today. Today is black and holds the session starting within the hour ("Python for Spanish, with Bea · 21:17 · in 8 min") with `Join meeting` once the room opens. Booked sessions sit on their days as quiet notes ("Teaching React, Ivo · 18:00") that open Sessions; proposed times waiting on the member's answer show in pink on their day ("Evan asks for 09:00 or 10:00 · Needs your answer") and open the request. Up to three notes a day, then `+N more`. Phones scroll the days sideways.
  * **Your turn / Settling / Their turn:** underlined tabs with counts, opening on the first with something in it. Your turn: each request to answer (face, name, "Wants to learn Python from you", the requester's record line, `Reply` opening the request). Settling: ended sessions in their 24-hour window ("You both joined. It counts as completed at 21:00 tomorrow.") with `Confirm now` and `Raise a concern`. Their turn: requests sent and concerns with an admin, each with `View request` or `Details`.
  * **People to swap with:** beside the lists, `Two-way N` / `One-way N` underlined tabs and `Explore`; up to four rows (face, name, rating, "You learn Public Speaking, nothing owed back" or "…, they want your Python", `Request swap` / `Request session`). An empty kind shows one note with `Explore members`.
  * **Your record:** a mint band at the foot: sessions taught, learned and turned up as large figures, and "This is what people see on your requests" linking to the profile.
  * **One filled button at a time:** Join when a session starts soon, else the first Reply, else the top person's request.
  * **Welcome tour:** after onboarding, a 4-step centred tour (two-way swaps, one-way sessions, how your record helps requests get accepted, answering "Did it happen?") with `Skip tour`; shown once, never to existing members, replayable from Settings.
* **Interactions & Behavior:**
  * **Clicking "Request Swap":** Opens a time-slot proposal modal displaying the peer's availability window. Submitting creates a pending session and redirects to `/messages` with an embedded request card.
  * **Clicking "Join Meeting":** Opens the session room (`/sessions/:id/room`) from 10 minutes before the start. Attendance comes from the video provider, not from the click.

---

### 🔍 3. Explore / Search Directory (`/explore`)
* **Purpose:** Global searchable directory allowing users to discover mentors outside algorithmic feed recommendations.
* **Layout & Key UI Elements:**
  * **No visible title:** the nav names the page; the search leads.
  * **Search:** One large search box ("Search a skill, like Python") with a themed clear button.
  * **Toolbar:** under the search, the deal as underlined tabs (`All` / `Two-way` / `One-way`) on the left, and `Sort` (`Recommended`, `Highest rated`, `Most active`) and a `Filters` button (with a count of filters on) at the right end of the same line. Filters opens a popover on desktop and a drawer on phones (with `Show N members`), holding Available on (`Any`, Mon–Sun), Rating (`Any` / `4.0+` / `4.5+`; members with under 3 reviews read as New member and don't pass) and `Reliable Swappers only`. The toolbar sticks under the top bar on phones. Active filters also show as removable chips in the board header. Sort: Recommended groups by deal, the others rank everyone in one list.
  * **People grid:** grouped by the deal each member offers the current user, fixed per member so a search never changes it: **Two-way swaps** (they want something you teach) and **One-way sessions** (they teach what you want, nothing owed back), each a one-line heading with its count, the rule in a few words and `See all N` (with All showing, each previews one row of four). The grid has no boxes; thin lines part the cells (4 across on wide screens, 3, 2, then 1 on phones). Each cell: a large face, name and headline (which open the profile), the trade as a small tag (mint "Your Python for their Spanish" for two-way, peach "Learn UI Design" for one-way), "Booked Fri 20 Nov, 15:00 · See it" when a session is booked, the `Reliable Swapper` badge (tapping it lists the criteria), the rating, and one action: `Book a session` (opens the request form over Explore), `Book another` when one is booked, or `View request` (to the thread) when a request is open. Availability and booked sessions live on the profile. Empty states name the cause: a skill nobody teaches, or, when filters rule everyone out, a button per filter saying how many members removing it would bring back.
* **Interactions & Behavior:**
  * **Real-time Filter & Debounce:** Updates URL query state (`/explore?skill=python&type=2way`) for shareable search links and triggers debounced data fetching.
  * **Row selection:** Each row has one link: `View →` routes to the public profile (`/user/[id]`); `View request →` opens the chat.

* **Reliable Swapper criteria:** A member qualifies only when all three hold across their completed sessions: (1) at least 5 completed sessions with a ≥95% attendance rate (no unexcused teacher or learner no-shows); (2) an average review rating of 4.8★ or higher; (3) zero attendance (telemetry) disputes ruled against them in the last 30 days.

---

### 👤 4. Match Detail & Public Profile (`/user/[id]`)
* **Purpose:** Build trust and provide context on a potential mentor before sending a request.
* **Layout & Key UI Elements:** two columns from 1024px: a side column (22rem) that stays in view while the details scroll beside it; phones stack the side column above the details.
  * **Side column, the person (unboxed):** Avatar, name (the page's title), headline, then the facts: rating, `🛡️ Reliable Swapper`, sessions completed, last active, social links (GitHub/Google). On the viewer's own profile, `Edit profile` sits under it instead of the exchange note.
  * **Exchange note (side column, under the person):** The page's black tile, holding the deal between the viewer and this member: `You learn …` (with their level), the deal said once (`1 h ↔ 1 h Two-way swap` or `1 h One-way session`), then `… learns` from you (two-way) or `Nothing owed back. They decide on your record.` (one-way). The action below depends on state: `Request a swap` / `Request a session` (the same verb as the booking form); `View your request` when one is pending; with a session booked, the note leads with it ("Your session starts in 8 min · …", `Join meeting` once the join window opens, else `View in Sessions`) and `Request another session` becomes a quiet link. The note also says when both are free ("You're both free Mon & Wed · 10:00, 11:00, 18:00", or "No shared weekly hours yet").
  * **Details column:** sections parted by a thin line under each heading, no boxes, in this order: About, When you can meet, Reviews.
  * **About:** Bio, then two ruled lists, `Teaches` and `Wants to learn`, with levels; skills that match the viewer are underlined ("on your list", "you teach this").
  * **Reviews:** Verified past feedback, newest first ("latest 3 of 31 · all verified" beside the heading), with star ratings and comments; the viewer's own reviews are marked "(you)".
  * **When you can meet:** Read-only weekly grid of their hours overlaid with the viewer's, both converted to the viewer's timezone (both free in plum with a white dot, only them in teal, only you dashed), trimmed to the hours either uses, with runs of empty hours folded into one "Neither free" row. Each both-free cell is a button: tapping it opens the booking form on that day with that hour already picked. The booking modal opened from the profile marks those same hours `Both free` on its time chips and warns when a session is already booked. On the viewer's own profile it's `Weekly hours` with no overlay.
* **Interactions & Behavior:**
  * **Booking Flow:** Opens the time-slot picker modal. Submitting creates a pending request and opens the chat thread.

---

### 💬 5. Messages & Real-Time Chat (`/messages`)
* **Purpose:** Real-time coordination between members via WebSockets. Before a swap is accepted, members negotiate only through the Swap Request Card, and free chat opens once a request is accepted.
* **Layout & Key UI Elements:**
  * **Conversation list:** `Messages` heading, search, `All` / `Unread N` / `Needs reply N` toggles, then one list of people ordered by who acts next (no group headings, no tags): face, name, last message, time, and a dot when unread. A row matched by a skill says so.
  * **Main Chat Pane (70%):** A header with face, name and headline, which together open the profile. Above the stream, the thing that matters with this person is pinned. When it's your move it's the dark card (with both faces): a request to answer (who teaches what, two-way or one-way, the requester's record as one line ("Taught 6 · Learned 3 · 1 no-show", or "New member · no sessions yet"), times as choices, `Accept`, `Suggest other times`, quiet `Decline`, "Sent 19:30 · expires in 1 d 23 h"), a session happening now or within the hour (`Join meeting` / "Starts in 8 min"), or an ended session whose outcome you owe (`Mark the outcome` / `Confirm the session`, which open the same settle drawer as the dashboard, right in the thread). Otherwise (waiting on them, or a session days away) it's a one-row paper note with `Details`. After any action a status line says what happened ("Booked. Chat is open, and the session is in Sessions.") and offers the next conversation waiting on you. Older requests are one-line history ("You sent a session request · declined"). The stream has day dividers (Today, Yesterday, Sun 8 Nov), one time per run of messages, a `New messages` divider at the first unread, and your own sends show `Sending…`, then `Sent`, or `Couldn't send · Retry · Delete`. When chat is locked, a lock card in the composer's place (same shape as the empty-state cards) says why and the rule behind it, and `Send a new request` (offered even after you withdrew) opens the booking form in the thread; sending it closes the form and the thread shows the new request. An owed outcome names the session ("You taught Dina Python"); when a live session needs you first, it waits as an `Earlier session` row under the plum note. A booked row shows `Join opens 10 min before` without opening Details. The composer is one text box and Send on one row; messages are text only (no code sharing, since members swap any skill). One-way requests are "session requests", two-way ones "swap requests".
* **Interactions & Behavior:**
  * **WebSocket Sync:** Incoming messages append instantly.
  * **Accepting a Request:** Updates the card state to `Confirmed`, unlocks the video room link and chat for both users, and adds the event to `/sessions`.
  * **Chat Lock:** The message box is locked while a conversation has no accepted request. A request can carry one optional note of up to 200 characters, and a counter can add its own note and suggest times outside the other member's weekly hours. Chat stays open while the two members have a live or completed session, so cancelling their only session locks it again.

---

### 📅 6. Sessions Manager (`/sessions`)
* **Purpose:** Central hub to join upcoming sessions, settle ended ones, and see the member's session history.
* **Layout & Key UI Elements (one page, two columns, no visible title: the nav names the page):**
  * **Coming up (left):** an agenda with one row per day: a date block (day and number; today in magenta) beside that day's sessions in time order. Each session: the time, the swap's name ("Teaching React to Ivo"), a quiet line (`Reschedule`, `Cancel` with "Free to cancel until 16:00", or "Starts in 8 min") and one action (`Join meeting` on the session starting now, else `Chat`). Requested times are the same row with the time greyed and a `Your turn` / `Their turn` chip, "Requested · expires in 2d 0h", and `Reply` / `View request`. The heading counts "3 booked · 2 requested".
  * **Just ended (right):** sessions that ended in the last 24 hours, as rows with a `Settling` chip and the outcome the attendance records show ("You both joined. It counts as completed at 19:00 tomorrow.", "Dina didn't join. It counts as her no-show at 19:00 tomorrow.") with `Confirm now` (while both still can) and a quiet `Raise a concern` (a reason up to 200 characters, then an admin decides). A session with a concern stays here with a `Reviewing` chip, the reason quoted and "An admin decides from the meeting records". The heading notes "final after 24 h".
  * **Session status words (one vocabulary for Settling and History):** `Settling`, `Concern raised · admin reviewing`, then `Completed`, `Cancelled`, `Cancelled late`, `No-show · Hana didn't attend` (or `you didn't attend`), `Neither joined`. Only a completed session says "You taught …", and a cancelled one "Was to learn …".
  * **Past (right, under Just ended):** rows: face, what happened ("You taught Dina Python"), the date, and either `Leave a review` where owed or the status as a chip (`Completed` in mint, the rest grey); totals beside the heading ("5 taught · 2 learned"). The latest 5 show, then `Show all · N more`. Phones stack the right column under the agenda.
* **Interactions & Behavior:**
  * **Session Settlement:** automatic. At the scheduled end, the attendance records decide the outcome: both joined = completed (counts as taught and learned); only the learner = teacher no-show; only the teacher = learner no-show; neither = both marked absent. Presence is checked 10 minutes after the start to flag a likely no-show, but joining late, any time before the end, still counts. The outcome is final 24 hours after the end unless a concern is raised; if both members `Confirm now`, it is final at once. Members never report each other.
  * **Cancellation cutoff:** free until 2 hours before the start; times less than 2 hours away can't be proposed. The card shows "Free to cancel until 16:00". After the cutoff the cancel dialog says what happens before confirming: "Less than 2 hours to go. A late cancel counts against your reliability." (`Keep the session` first, then `Cancel anyway`). A late cancel counts as one absence for the Reliable Swapper badge and shows on the member's record.
  * After any settle, cancel, reschedule or review, a toast says what happened ("Session cancelled."). Rescheduling is a move, not a cancellation: the chat says "Session moved: new times proposed.", the old request's line reads "moved to new times by you", and the reason rides on the new request as its note.

---

### 🎥 6b. Session Room (`/sessions/:id/room`)
* **Purpose:** The live session, held in an embedded video call (Daily Prebuilt) so attendance comes from the provider, not from the member's browser.
* **Layout & Key UI Elements:** The call fills the page under a slim bar: both faces (SwapPair), the swap's name, a countdown to the scheduled end and `Leave`. During the first 10 minutes the bar shows the grace timer ("Waiting for Bea · 7:12").
* **Interactions & Behavior:**
  * Only the session's two members can enter, with a short-lived join token from the backend. The room opens 10 minutes before the start and stays open until the scheduled end, so late joiners can still hold the session.
  * Before the window opens, or after the session, the page says when it opens or what happened and links back to Sessions.

---

### ⚙️ 7. Profile & Settings (`/settings`)
* **Purpose:** Manage account preferences, update skill offerings, adjust weekly availability schedules, and control privacy settings.
* **Layout & Key UI Elements:**
  * **One page:** every section (`Profile`, `Skills`, `Availability`, `Account`) down one scrolling page under the `Settings` title. From 1024px a pinned index on the left lists the four; the section being read is underlined, a click scrolls to it, and a magenta dot marks a section with unsaved edits. Phones drop the index and scroll. An old `?tab=` link scrolls to its section.
  * **Rows:** each group is a row on a thin line, no card: title, one short hint and an optional link on the left (14rem), the controls on the right: Public profile (avatar, name, headline, bio, `View profile`); You teach, then You want to learn; Weekly hours (summary in the hint, timezone and a tooltip in the header); Sign-in accounts (Google/GitHub) and Sign out.
  * **Save bar:** pinned to the bottom while there are unsaved edits (`Unsaved changes`, Discard, Save changes); one save covers every section, and an error's `Go to …` scrolls to its section.
* **Interactions & Behavior:**
  * **State Synchronization:** Updating availability recalculates time blocks for the matching engine. Unsaved changes trigger a browser navigation prompt.

---

## 4. Frontend Component & Folder Structure

```text
skill-swap/
├── PROJECT_PLAN.md                 # Master Blueprint
├── API_INTEGRATION_MAP.md          # Backend API Contract
├── backend/                        # FastAPI Python Backend (uv)
│   ├── app.py                      # Application entrypoint (uv run app.py)
│   ├── pyproject.toml              # From `uv init`
│   ├── alembic.ini, alembic/       # From `alembic init alembic`; DB migrations
│   ├── .env.example                # Setting names only; real values in .env (not committed)
│   ├── app/
│   │   ├── core/                   # config, database engine, security (OAuth, session cookie)
│   │   ├── models/                 # SQLModel tables: user, skill, availability, swap_request,
│   │   │                           # session, outcome, review, chat
│   │   ├── schemas/                # Request/response shapes (snake_case, per API_INTEGRATION_MAP)
│   │   ├── api/v1/
│   │   │   ├── router.py, deps.py  # Route registry; current user and DB session dependencies
│   │   │   └── endpoints/          # auth, users, skills, settings, matches, swap_requests,
│   │   │                           # sessions, conversations, webhooks
│   │   ├── services/               # matching, slots and holds, settlement,
│   │   │                           # reliability, meetings, chat rules
│   │   ├── websockets/             # Connection manager and chat events (message, read, session_updated)
│   │   ├── jobs/                   # Scheduler: request expiry, session end, 24 h settlement
│   │   └── seed/                   # Demo data matching the frontend mocks
│   └── tests/                      # api/ and services/
│
├── frontend/                       # React TypeScript Frontend (pnpm, oxlint)
│   ├── public/                     # Static icons, badges, illustrations
│   └── src/
│       ├── components/
│       │   ├── common/             # Navbar, Footer, Modal, Toast, Button, Badge
│       │   ├── cards/              # SwapCard, MentorCard, ReviewCard, StatCard
│       │   ├── chat/               # ChatBox, MessageBubble, SwapRequestCard
│       │   └── schedule/           # AvailabilityGrid, TimeSlotPicker, CalendarView
│       │
│       ├── context/                # AuthContext, WebSocketContext
│       ├── data/                   # mockData.ts (Frontend Mock Data)
│       ├── hooks/                  # useAuth, useWebSocket, useMatchEngine, useDebounce
│       ├── pages/                  # React Route Components / Views
│       │   ├── LoginPage.tsx       # /login sign-in route with return-to redirect
│       │   ├── NotFoundPage.tsx    # 404 for unknown URLs (outside AuthGate)
│       │   ├── OnboardingPage.tsx  # Multi-step Onboarding Flow
│       │   ├── DashboardPage.tsx   # Main Operational Feed
│       │   ├── ExplorePage.tsx     # Global Directory & Filters
│       │   ├── UserProfilePage.tsx # Public Mentor Profile
│       │   ├── MessagesPage.tsx    # Real-time Chat
│       │   ├── SessionsPage.tsx    # Sessions Manager & Post-Session Actions
│       │   ├── SessionRoomPage.tsx # Embedded video call for one session
│       │   └── SettingsPage.tsx    # User Settings & Schedule Configuration
│       │
│       ├── services/               # Axios/Fetch API wrapper functions
│       ├── styles/                 # Tailwind global styles
│       ├── types/                  # TypeScript interfaces (User, Skill, Session)
│       └── utils/                  # Date formatters, time slot logic, availability helpers
│
├── docker-compose.yml              # Local container orchestration
└── README.md
```
---

## 5. After Release (experiments, not in the build)

* **AI concern helper:** when a member raises a concern, an agent reads only the session's attendance records (scheduled times, join and leave times, overlap) and the two members' reliability history, then drafts a structured recommendation (verdict, confidence, reasoning) for the admin. It never changes a status itself. Routine sessions never call it. Built and judged on real concern volume after launch.
