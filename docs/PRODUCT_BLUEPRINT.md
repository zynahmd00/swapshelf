# SWAPSHELF — Official Product Blueprint v1.1

**Status:** Approved product source of truth  
**Tagline:** Read more. Spend less. Pass it on.  
**Product vision:** A community-powered book exchange marketplace, starting in Dhaka, Bangladesh.

This document records the confirmed product decisions for SWAPSHELF. New features must follow this blueprint. Any change to a confirmed product rule requires an explicit product decision before implementation. Items marked unresolved below are not approved for implementation until the relevant business rule is decided.

## 1. Core product principles

- Bangladesh-first, beginning with Dhaka.
- Web-first, with mobile apps planned for a later phase.
- Books only.
- Community-based exchange, not a conventional e-commerce store.
- Public handovers only.
- No cash sales, cash withdrawals or courier delivery in the initial product.
- Real photographs of physical books are required for listings.

## 2. Exchange system

SWAPSHELF supports two exchange methods.

### A. Direct book-for-book exchange

1. A user discovers an available book.
2. They select one of their own available books to offer.
3. They send an exchange request.
4. The listing owner accepts or rejects.
5. Messaging becomes available after the request.
6. Both users agree on a public meeting location.
7. Both users confirm that the exchange is complete.
8. Both users can leave a public review.

### B. Credit-based exchange

1. A user completes an eligible book donation.
2. After successful completion and confirmation, they earn a fixed number of credits.
3. They can spend credits to request another available book.
4. They do not need to offer another book when they have sufficient credits.
5. The book owner accepts or rejects the request.
6. Both users arrange a public handover.
7. Both users confirm completion.
8. The system finalises the credit transaction.

### Credit rules

- A completed eligible book donation earns a fixed credit amount.
- Credit rewards are issued only after both participants confirm completion.
- Users may request books using credits without offering another book.
- Users cannot purchase credits or withdraw them as cash.
- No negative credit balances.
- No user-to-user credit transfers.
- Every credit movement must be recorded in an immutable transaction ledger.
- Credit awards and deductions must be protected against duplicate processing.
- The exact number of credits per completed donation remains to be determined.

## 3. Exchange completion

Both participants must independently confirm completion.

- One confirmation is not sufficient to finalise an exchange.
- Credits must not be awarded or deducted prematurely.
- The system must prevent duplicate confirmations and duplicate transactions.
- A dispute and moderation process must handle cases where one participant refuses to confirm.

## 4. Messaging

- Messaging is available only after an exchange request is created.
- Conversations are associated with their exchange request.
- Users can communicate about acceptance, book condition and meeting arrangements.
- Users can block or report other users.

## 5. Wishlist

Included from the first release.

- Save books.
- Remove saved books.
- View saved books.
- Identify unavailable or archived books.
- Notify users when matching books become available, where supported.

## 6. User verification and trust

- Email verification.
- Phone verification.
- Public user profiles.
- Public star ratings.
- Optional written reviews.
- Reviews only after completed exchanges.
- One review per participant per completed exchange.
- User and listing reports.
- Blocking and moderation.

## 7. Meeting locations

Support both neighbourhood selection and suggested public meeting places.

- Users select a public neighbourhood or meeting area.
- Either participant can propose a public meeting place.
- The other participant can accept or suggest an alternative.
- Exact home addresses and private locations must never be exposed.

## 8. Listing lifecycle

- Listings remain active until the owner changes their status or the listing is otherwise resolved.
- No automatic listing expiry.
- Owners can archive and restore eligible listings.
- Only available listings appear in public discovery.
- A listing cannot be exchanged or reserved twice simultaneously.

## 9. Main application navigation

1. Overview
2. Discover
3. Add a Book
4. My Library
5. My Exchanges
6. Wishlist
7. Messages
8. My Profile

Notifications and credit balance appear in the application header.

## 10. Development milestones

1. Foundation: authentication, database, security and initial application structure.
2. Marketplace: book creation, discovery, library, details, search and filters.
3. User experience: profiles, wishlist and account settings.
4. Direct exchanges: requests, acceptance, messaging, meeting arrangements and dual confirmation.
5. Trust and safety: verification, reviews, reporting, blocking and moderation.
6. Credit system: earning rules, balance, spending, immutable ledger and transaction security.
7. Administration: moderation dashboard and operational analytics.
8. Public launch: testing, security review, deployment and Dhaka beta.
9. Expansion: Android, iOS and additional cities.

## 11. Technical architecture

- Next.js and TypeScript.
- Tailwind CSS.
- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Storage.
- Supabase Realtime.
- Zod validation.
- Vitest and Playwright.
- Vercel deployment.
- Expo / React Native for future mobile applications.

Security requirements include Row Level Security, server-side transactional operations, immutable credit records, idempotency, and no service-role credentials in client-side code.

## 12. Decisions still to be defined

These business rules remain unresolved and require explicit decisions before implementing the affected behavior:

- Exact fixed credit reward per eligible donation.
- Whether book categories have different credit values.
- How to handle disputes when only one user confirms completion.
- Whether requests reserve a listing temporarily and for how long.
- Whether users can cancel accepted requests.
- Phone verification provider and cost.
- Review moderation and dispute handling.
- Admin permissions and moderation procedures.

## 13. Product rule

New features must follow this blueprint. Any change to a confirmed product rule requires an explicit product decision before implementation.
