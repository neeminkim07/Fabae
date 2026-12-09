# Fabae full frontend redesign

**Status:** Draft for user approval  
**Date:** 2026-12-07

## Intent

Redesign the full Fabae web interface so it feels authored for photo sharing and conversations, rather than like a generic gradient-heavy template. The main user path is chat and photo sharing. The design should also make Story, friends, profiles, privacy, the library, and admin tools feel like parts of one product.

## Goals

- Establish a consistent visual system across public, authenticated, and admin routes.
- Make the direct-chat and photo-sharing flow the clearest experience in the final demo.
- Keep Story and the image library visibly connected to photos and conversations.
- Improve scanability, responsive behavior, accessibility, and state clarity.
- Keep the existing Fabae name and logo.

## Non-goals

- No new product features or backend behavior.
- No route, API, data-model, authentication, validation, permission, or privacy changes.
- No new claims about encryption, safety, expiry, or moderation.
- No video calling, livestreaming, AR, algorithmic feed, or new onboarding flow.
- No replacement of legal or factual copy without a separate request.

## Approaches

1. **Cuộn phim đời thường — selected.** Warm ivory surfaces, charcoal text, a restrained lemon-yellow accent, and real photos as the main rich visual. Keep the Fabae logo. This supports everyday photo sharing while leaving chat and admin controls readable. Its main risk is looking too close to Snapchat if yellow dominates; use yellow only for primary actions, active selection, and unseen Story state.
2. **Máy ảnh ban đêm.** Dark charcoal surfaces with bright photo content. It could make photos vivid, but makes dense chat lists, forms, legal text, and admin tables harder to scan as a default.
3. **Album bạn bè.** Paper and printed-photo cues could make the product feel personal. Applying those cues across dense chat and admin screens risks clutter and inconsistent controls, so keep any such detail out of the main system.

The user chose the first direction and confirmed chat and photo sharing as the primary demo flow.

## Direction

- **Mode:** Operate. Fabae is a task-focused web app; familiar controls, readable lists, and clear states take priority over spectacle.
- **Character:** candid, warm, clear.
- **World:** a quiet everyday photo journal. Photos provide most of the color; the surrounding interface stays calm.
- **Palette:** warm ivory surfaces, charcoal text, a restrained lemon-yellow accent, and neutral supporting colors. Retain the existing purple logo as a small brand mark; do not spread purple gradients through the UI.
- **Signature:** a thin, static yellow Story ring for unseen Stories, with a neutral ring after viewing.
- **Type:** one readable system sans-serif family with a compact, consistent size and weight scale.
- **Surfaces:** consistent 4px spacing steps, a small set of control and panel radii, hairline borders, and low, neutral shadows only where needed to separate layers.
- **Motion:** brief transitions for state changes only; no pulsing, glow, or looping movement.

## Scope and experience map

Redesign the existing frontend surfaces without changing their behavior:

- **Sign-in and account recovery:** `/signin`, `/signup`, `/forgot-password`, and `/reset-password`. Use clear form hierarchy, validation feedback, and a consistent Fabae identity. Do not reuse the current generic illustration as the main brand visual.
- **Legal pages:** `/terms` and `/privacy`. Use a calm reading layout with clear heading hierarchy and comfortable line length.
- **Main app:** `/`. Keep navigation, Stories, friend and group lists, notifications, profile settings, and chat accessible. On desktop, keep conversation discovery and the active chat easy to scan together. On narrow screens, use one focused pane at a time and retain clear navigation back to conversations.
- **Chat and photo sharing:** prioritize message history, image messages, expiry/view state, and the composer. Preserve camera/file selection, the existing OpenCV filter and analysis operations, crop/blur/text/emoji/draw/rotate/flip tools, preview and undo/redo history, expiry selection, and sending. Preserve report, block, save, and group-chat actions.
- **Stories:** keep create, view, privacy, expiry, delete, and save actions visible in context. Treat Story imagery as the rich content; avoid decorative gradients around controls.
- **Library:** make saved photos easy to browse and filter. Keep source type, saved time, image preview, and delete confirmation clear.
- **Admin:** redesign `/admin`, `/admin/users`, `/admin/reports`, and `/admin/audit-logs` as one restrained workspace. Prioritize status, report queues, reasons, and audit context. Use color by meaning, not decoration.
- **Profile and privacy dialogs:** retain the existing settings, blocking, account actions, and notifications. Use the same form and destructive-action patterns as other routes.

## Constraints

- Use the current React, TypeScript, Vite, Tailwind, and component stack. Add no dependency for the visual redesign.
- Preserve route behavior, API calls, stores, Socket.IO updates, form validation, accessibility labels, role restrictions, and destructive-action confirmations.
- Keep both light and dark theme behavior; adapt the chosen palette to the existing theme switch instead of dropping dark mode.
- Keep text legible at desktop and mobile sizes. Use semantic colors for online, unread, success, warning, error, selected, disabled, and focus states.
- Use existing assets only unless the user supplies approved photos. The temporary Unsplash image in the mockup is not a production asset.
- Treat “expires” as app behavior, not protection against screenshots or copies.

## Open implementation calls

- The exact responsive breakpoints and which existing controls move into menus can follow current components, provided chat remains the primary task and no action is lost.
- Exact token values can be tuned during implementation to meet contrast and component requirements while keeping the selected palette.
- Preserve the current logo file unless visual inspection during implementation reveals a technical rendering issue; do not redraw it without a separate decision.

## Review criteria

- Every existing route and major interaction remains available.
- The chat/photo-sharing flow reads first on the main app screen.
- Story, friend, profile, library, and admin surfaces share the same component rules.
- Desktop and mobile layouts remain usable, including keyboard focus and error/empty/loading states.
- The final rendered UI contains no generic gradients, decorative glows, placeholder marketing art, or tiny functional labels.
