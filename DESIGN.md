---
name: Skill Swap
description: A calm off-white page with hairline lists, pastel only where it carries meaning, the next session in black and magenta as the one action colour.
colors:
  ground: "#f7f7f5"
  canvas: "#ebebe8"
  card: "#ffffff"
  ink: "#111111"
  muted: "#55554f"
  faint: "#6b6b64"
  line: "#deded9"
  line-strong: "#c9c9c2"
  magenta: "#d0106f"
  magenta-deep: "#a90d5a"
  blush: "#fbdde9"
  mint: "#d7f0e2"
  lemon: "#fbf1c2"
  sky: "#dbe9fb"
  peach: "#ffe3cf"
  success: "#1f7a4a"
  danger: "#a32a1f"
  danger-wash: "#fbeae7"
  danger-bright: "#ff8a73"
  success-bright: "#5fd08f"
  star-amber: "#8a5a00"
typography:
  display:
    fontFamily: "Chivo, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Chivo, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Chivo, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Chivo, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
  figures:
    fontFamily: "Chivo Mono, ui-monospace, monospace"
    fontWeight: 400
    letterSpacing: "-0.01em"
rounded:
  sm: "8px"
  md: "10px"
  surface: "14px"
  pill: "9999px"
spacing:
  page-x: "16px / 24px / 40px around an 85rem column"
  row-y: "16px"
  tap: "44px"
components:
  button-primary:
    backgroundColor: "{colors.magenta}"
    textColor: "{colors.card}"
    rounded: "{rounded.sm}"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.magenta-deep}"
  button-secondary:
    backgroundColor: "rgb(17 17 17 / 0.08)"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "rgb(17 17 17 / 0.14)"
  nav-bar:
    backgroundColor: "{colors.ground}"
    height: "72px"
  nav-link-current:
    underline: "2px {colors.ink}"
  nav-count:
    backgroundColor: "{colors.magenta}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
  underline-tab-current:
    textColor: "{colors.ink}"
    underline: "2px {colors.ink}"
  list-row:
    border: "0 0 1px {colors.line}"
    padding: "16px 0"
  status-chip:
    rounded: "{rounded.pill}"
    height: "22px"
  week-strip:
    backgroundColor: "{colors.card}"
    border: "1px solid {colors.line}"
    rounded: "{rounded.surface}"
  week-today:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
  answer-note:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.magenta-deep}"
    rounded: "{rounded.sm}"
  record-band:
    backgroundColor: "{colors.mint}"
    rounded: "{rounded.surface}"
---

# Design System: Skill Swap

## Overview

**Creative North Star: "The Pastel Board"** (since 2026-12-04; it replaced the Community Noticeboard).

An off-white ground where the work sits in hairline lists, like the landing page's drawings of the app. Colour is kept for meaning: the session that is next is black, a time waiting on the member's answer is blush, the member's record is a mint band, and status chips carry their own small tints. Magenta is the single action colour. Chivo sets everything; Chivo Mono sets every figure, so times, counts and records read as data at a glance.

Skill Swap is free: members send two-way swaps or one-way sessions and accept requests on each other's record. The board speaks plainly: who, one sentence, one verb.

**Key characteristics**
- A light 72px bar: the `skill/swap` wordmark (magenta slash), the places as plain links with the current one underlined, a magenta count on Messages, the account on the right. Phones move the places to bottom tabs.
- Every page sits on one gutter (`page-x`: a 1280px column, 16/24/40px sides), the same lines as the nav and the landing page.
- Lists are rows parted by hairlines, never boxed cards; views over a list are underlined tabs with mono counts (`UnderlineTabs`).
- One black surface per view at most (today in the Dashboard's week, the deal on a profile, the request owed in Messages).
- Motion stays small: buttons lift 1px on hover and press to 98%; tab underlines draw in. Reduced motion keeps only the state.

## Colors

**Tiles by meaning.** A new tile takes its fill from what it holds, never from taste:
- **Ink** (#111111): what is next, the active nav pill, the chosen toggle. White text, magenta action.
- **Blush** (#fbdde9): what needs the member (requests to answer, outcomes owed, late-cancel warnings).
- **Mint** (#d7f0e2): the member's record, and the two-way trade line on person cards.
- **Lemon** (#fbf1c2): sessions settling.
- **Sky** (#dbe9fb): sessions coming up.
- **Peach** (#ffe3cf): people to swap with, and the one-way trade line on person cards.
- **Card White** (#ffffff) with a 1px Line border: everything else (their turn, lists, panels).

**Magenta** (#d0106f) is the only action colour: the primary button, links, focus rings, the nav count, both-free hours on the weekly grid. Use Magenta Deep (#a90d5a) for link text on a tint. Never a second accent; never violet.

**Neutrals.** Ground #f7f7f5, Canvas #ebebe8 for hover fills and quiet wells, Ink #111111 text, Muted #55554f and Faint #6b6b64 for secondary text, Line #deded9.

Success, danger and star amber keep their roles for status only.

## Typography

**Chivo** (400, 500, 600) for headings and text; **Chivo Mono** (400, 500) through the `figures` utility for every number, time, date and record line.

- **Page title** (400, 3rem on desktop, 2.25rem on phones, -0.04em): "Good afternoon, Alex", "Explore".
- **Tile title** (500 to 600, 1.125rem to 1.5rem, -0.02em): "Your record", "Python for Spanish, with Bea".
- **Body** (400, 0.875rem, 1.45).
- **Big figure** (Chivo Mono, 4.5rem, -0.06em): the record stamp's sessions taught.

## Layout

A centred page on the `page-x` gutter (85rem column, sides 16/24/40 at base/sm/lg). The dashboard ("Your week") reads top to bottom: the greeting; a white seven-day strip from today with today in black; then two halves, Your turn / Settling / Their turn beside people to swap with; then the record as one mint band. Phones stack the halves and scroll the week sideways. Touch targets are 44px.

## Components

- **Buttons:** 8px radius, 44px tall (36px on desktop rows), 15px medium. Primary magenta with white text. Secondary is a soft ink fill (8% ink, 14% on hover), so it reads on the ground and on every tint. On a black surface the action is magenta.
- **Floating surfaces** (dialogs, the welcome tour, menus, popovers, the skill dropdown): white, a hairline edge, 14px corners, one soft shadow (`FLOATING_SURFACE` in `components/common/surfaces.ts`); titles in medium weight. A dialog takes focus itself when it opens (`openModal`), so its close or skip button never opens with a focus ring. Toasts are the black surface with the same corners.
- **Form fields:** white, a hairline edge, 8px corners like the buttons, the magenta focus ring (`FIELD`). Search fields are the grey filled field with a magnifier instead.
- **Underlined tabs:** the views over a list (Messages, the Dashboard's lists and people): 14px medium labels, a mono count, a 2px ink bar under the chosen one.
- **Toggles:** a white pill holding the options, the chosen one black; still used where the options are settings, not views (Explore's deal switch, Settings).
- **Record line:** "Taught 6 · Learned 3 · 1 no-show" in Chivo Mono, muted, under the requester on every request (dashboard tile, request dialog, Messages). A new member reads "New member · no sessions yet".
- **Record band:** the mint band at the foot of the Dashboard: taught, learned and turned up as large mono figures parted by hairlines, and a link to the profile.
- **Week strip:** seven day cells parted by hairlines; today black with the next session and Join; booked sessions as quiet notes; times waiting on an answer as blush notes that open the request.
- **Weekly grid:** magenta with a white dot where both are free (bookable), mint where only they are, a dashed outline where only the viewer is.

## Do's and Don'ts

**Do**
- Give a surface colour only by what it holds (the list under Colors); everything else stays on the ground with hairlines.
- Keep one primary magenta button per view and put the verb on it.
- Set every number in Chivo Mono through `figures`.
- Give interactive elements a visible 2px magenta focus ring and 44px targets.

**Don't**
- Add a second accent, a gradient, violet, or a shadow on tiles.
- Put two black surfaces in one view, or wrap a whole page in a card.
- Print prices, credits or balances anywhere: the MVP is free.
- Use em dashes in copy.
