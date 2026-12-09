# Fabae public landing page

**Status:** Approved by user
**Date:** 2026-12-07

## Goal
Introduce Fabae to new visitors before asking them to sign in or register, while returning users with a remembered account continue directly to chat.

## Product direction
- Product: Fabae helps friends chat, share photos, post time-limited Stories, and keep selected images.
- Character: candid, warm, clear.
- World: a quiet everyday photo journal; calm ivory and charcoal surfaces let product moments carry color.
- Moments: a code-built conversation preview with a photo message and Story ring.
- Signature: thin lemon Story ring for unseen Stories.
- Use the selected “Cuộn phim đời thường” palette and existing Fabae mark. Preserve light and dark theme support.

## Routes and session behavior
- At `/`, unauthenticated visitors see the public landing page instead of being sent straight to sign-in.
- A persisted user record is the signal that a visitor has a remembered account. For that case, retain the existing `ProtectedRoute` session refresh and show ChatAppPage only after protection succeeds.
- Successful sign-in still navigates to `/`, which displays the authenticated chat. A visitor without a remembered user can use the existing `/signin` and `/signup` routes from the landing page.
- Do not change the current sign-out redirect to `/signin`.
- Keep `/library`, admin routes, auth services, API calls, permissions, and legal copy unchanged.

## Landing page content
- Header with Fabae logo, section anchors, quiet sign-in link, and one primary sign-up action.
- Asymmetric hero with headline “Chuyện trò bằng ảnh, gần nhau mỗi ngày”, factual description of friend chat/photos/Stories, sign-up and sign-in actions, plus a static code-built product preview. Preview content is fictional and does not use real account data or call APIs.
- Short feature sections for chats and photo messages, time-limited Stories, and selected saved photos.
- A compact three-step explanation of the existing flow.
- Final sign-up action and terms/privacy links.
- No fake metrics, testimonials, unverified claims, external stock photo, or security claims.

## Visual and accessibility requirements
- Reuse shared semantic tokens, system typography, and existing button/link patterns. No new dependency.
- Quiet chrome, neutral surfaces, one restrained lemon accent, no gradients/glows, emoji-as-icons, or looping animation.
- Desktop uses a left-aligned copy block and a substantial product preview. Mobile stacks text before preview, collapses navigation into a keyboard-accessible menu, and has no horizontal overflow.
- Semantic landmarks, visible keyboard focus, readable functional text, and reduced-motion-safe transitions.

## Out of scope
No backend or product behavior changes, no new API calls, no new image assets, no sign-in/sign-up redesign, and no changes to legal or logout behavior.
