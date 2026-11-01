# Product & Technical Brief

## Product
SWAPSHELF is an independent, community-powered book exchange platform. People list books they own, discover books nearby, and exchange through either a direct book-for-book swap or an internal non-cash credit system.

## Locked product decisions
- Bangladesh first; all of Dhaka is available at launch.
- Independent book-loving community identity.
- Books only.
- Direct swap and credit exchange.
- Public local handover only; no courier or cash sales in MVP.
- Free initially.
- Responsive web first; mobile apps later.

## Dhaka launch strategy
Launch city-wide in product availability, but structure discovery around user-selected areas (for example, Dhanmondi, Mirpur, Uttara, Mohammadpur, Gulshan/Banani, Old Dhaka and university clusters). These are discovery labels, not a claim that inventory is already present. Seed supply before broad promotion:
- Recruit founding readers and campus/community ambassadors.
- Aim for 150–300 genuine listings before a large public campaign.
- Show honest empty states and widen search radius/areas when local supply is thin.
- Never show exact home addresses or precise residential coordinates.
- Let users choose a public meetup point and share details only inside an accepted exchange.

## Core MVP
1. Authentication and profile.
2. Area selection.
3. Book catalogue and listing photos.
4. Search, filters and nearby/area discovery.
5. Wishlist.
6. Direct swap requests.
7. Credit requests with reserved balances and ledger settlement.
8. Exchange-specific chat.
9. Public handover coordination and two-sided confirmation.
10. Reports, blocks, basic admin moderation and notifications.

## Explicitly out of scope for MVP
- Cash sales.
- Courier/delivery.
- Paid credits or cash withdrawals.
- AI book recognition.
- Social feed, clubs and reading challenges.
- Native mobile apps.
- Public exact location pins.
- Automatic credit awards for listing a book.

## Dhaka location model
Use curated `areas` as the primary location filter. Store a user's preferred area and optional approximate coordinates only if needed. Do not expose exact coordinates. For MVP, a curated area taxonomy is safer and simpler than continuous GPS proximity.

## Exchange lifecycle
`pending` → `accepted` → `handover_scheduled` → `one_side_confirmed` → `completed`
Alternative terminal states: `rejected`, `cancelled`, `disputed`, `expired`.

Both parties must confirm handover before completion. Credit exchanges reserve credits at acceptance and settle them only after both confirmations. Disputes freeze settlement pending admin review.

## Credit model
Credits are internal, non-cash, non-transferable except as part of a completed platform exchange. No purchase, withdrawal or external transfer in MVP. Use an append-only ledger. Never accept a balance supplied by the client. Do not mint credits merely for creating a listing. Initial credits, if ever introduced, must be a deliberate, capped and audited product decision.

## Architecture
- Next.js App Router + TypeScript for web.
- Supabase Auth, PostgreSQL, Storage and Realtime.
- Zod validation at API boundaries.
- Server actions/route handlers for mutations.
- Database transactions/RPCs for exchange state transitions and ledger settlement.
- Shared domain logic kept independent of UI to support future Expo mobile clients.
- RLS enabled on all user-owned tables.

## Design direction
Warm, editorial, modern and community-led. Suggested palette:
- Background `#F7F5EF`
- Surface `#FFFFFF`
- Primary forest `#315C49`
- Secondary sage `#9DAD8C`
- Accent `#D9A66F`
- Main text `#242923`
- Secondary text `#777B72`
Use Manrope for headings, Inter for Latin body text and Noto Sans Bengali for Bengali UI.

## Product quality principles
- Book listing should take about one minute.
- Actual book photos required; stock images are not acceptable as listing evidence.
- Condition must be explicit: Like New, Good or Fair.
- Users can report, block and cancel according to clear rules.
- Exact phone numbers and home addresses are private.
- Completed exchanges only can receive reviews.
- Empty-state UX should help users discover other Dhaka areas rather than imply inventory exists.
