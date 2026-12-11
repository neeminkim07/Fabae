# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- People who use Fabae to chat with friends, share photos, create or view Stories, and save selected images.
- Administrators who review reports, manage accounts, and inspect moderation logs.
- The course team demonstrates Fabae to instructors as a final project.

## Product Purpose

Fabae is a student-built web application inspired by Snapchat. It combines friend-based messaging with photo sharing and time-limited Stories. The project demonstrates a PERN application, image processing, and web security work.

For the final demonstration, the primary flow is chat and photo sharing.

## Positioning

Fabae is a course project centered on conversations that can include photos and Stories. Do not present it as a commercial service or claim security guarantees it does not provide.

## Operating Context

- Users access Fabae in a web browser.
- The main experience includes friends, direct and group conversations, Stories, notifications, profiles, privacy settings, and a saved-image library.
- Administrators use a separate area for account management, report review, and moderation logs.
- The course demonstration should make chat and photo sharing easy to understand, then preserve clear paths to the other existing areas.

## Capabilities and Constraints

- The existing frontend uses React, TypeScript, Vite, Tailwind CSS, and shared shadcn-style components. Keep its current services, stores, routes, and backend contracts.
- Existing routes include sign-in, sign-up, legal pages, password recovery, chat, image library, and admin pages.
- The chat supports direct and group conversations, realtime updates, photo messages, and configurable photo expiry. Saved library copies remain separate from expiring source content.
- The conversation list supports account-synced pinning, unread/direct/group filters, and search across names and recent previews. Within a conversation, users can search message history and open the matching timeline context.
- Conversation details show participants and recent available shared photos; selecting a photo returns to its message in the conversation.
- The chat composer includes photo selection/capture, OpenCV image operations, overlays and drawing tools, preview/history, expiry selection, and sending. Redesign these controls without removing or changing their current behavior.
- Users can create, view, and delete Stories. Story privacy and expiry behavior must remain accurate.
- Friend requests, notifications, profile and privacy settings, account actions, reports, and moderation logs are existing product areas.
- The project has no end-to-end encryption. Expiry cannot prevent screenshots or copies made by recipients.
- Do not add video calls, livestreaming, AR effects, a recommendation feed, or unimplemented image-editor controls as part of a visual redesign.
- Keep form validation, role checks, confirmation steps, loading, empty, error, and disabled states intact.

## Brand Commitments

- Keep the Fabae name and existing logo asset.
- The user selected the “Cuộn phim đời thường” direction for the full redesign: warm ivory, charcoal text, a restrained lemon-yellow accent, and photos as the main source of rich color.
- Avoid an interface that looks like an AI-generated template or a direct copy of Snapchat.

## Evidence on Hand

- Product and scope notes: `PLAN-DO-AN-FABAE.md` and `docs/HO-SO-DO-AN.md`.
- Existing logo: `frontend/public/logo.svg`.
- The repository contains real application routes and UI components. It does not provide approved marketing claims, testimonials, or customer metrics.
- The browser mockup under `.superpowers/brainstorm/` uses illustrative content and a temporary third-party photo; it is not approved production media.

## Product Principles

1. Make chat and photo sharing the clearest path through the app.
2. Keep controls familiar and make unread, viewed, expired, loading, and error states easy to tell apart.
3. Preserve privacy, moderation, and account-safety behavior while changing appearance.
4. Keep Vietnamese interface copy direct and truthful.
5. Use real product content for visual richness; never invent capabilities or security promises.

## Accessibility & Inclusion

- Maintain keyboard access and visible focus for interactive controls.
- Keep text and control contrast readable in both light and dark themes.
- Respect reduced-motion preferences and use motion only to explain state changes.
- Keep touch controls usable on small screens.
