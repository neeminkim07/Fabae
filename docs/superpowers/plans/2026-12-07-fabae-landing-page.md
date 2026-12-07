# Fabae Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Show an informative public landing page at `/` to visitors without a remembered user while retaining the protected chat for returning signed-in users.

**Architecture:** Add one self-contained React landing page built from the existing tokens and components. Add a `HomeRoute` that uses the persisted user only as a remembered-session hint, then delegates session restoration and protection to `ProtectedRoute`; extend that guard to support a child element while retaining its existing Outlet mode for admin routes.

**Tech Stack:** React, TypeScript, React Router, Tailwind, Zustand, Lucide icons already installed.

**Spec:** `docs/superpowers/specs/2026-12-07-fabae-landing-page-design.md`

## Global Constraints

- Preserve current auth, services, API calls, admin route protection, library behavior, and sign-out redirect.
- Use existing dependencies and semantic light/dark tokens.
- Keep product statements factual; do not invent security claims, metrics, or testimonials.
- Do not add or run automated tests; verify with build output and rendered UI review.

## Review Focus

1. Guest navigation to `/` must render the landing without making a refresh request or showing an expired-session toast.
2. A remembered user at `/` must still pass existing session restoration and role-neutral chat route behavior.
3. Sign-in success to `/` must continue to show chat after auth state updates; signup and sign-in CTAs must retain their existing paths.
4. Mobile header/menu and product preview must fit narrow widths and keep keyboard focus visible.
5. Both persisted themes must keep text and CTA contrast legible.

---

### Task 1: Landing page and home routing

**Files:**
- Create: `frontend/src/pages/LandingPage.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/auth/ProtectedRoute.tsx`

**Interfaces:**
- `HomeRoute` consumes persisted `user` from `useAuthStore`; if present, it renders `<ProtectedRoute><ChatAppPage /></ProtectedRoute>`, otherwise `<LandingPage />`.
- `ProtectedRoute` accepts optional `children: React.ReactNode`; with children it renders them after successful refresh/auth checks, and without children it keeps returning `<Outlet />` for current admin routes.
- `LandingPage` uses only existing routes, shared tokens/components, and static fictional preview content.

- [ ] Build semantic header, asymmetric hero, static chat/photo preview, feature sections, three-step flow, CTA, and footer in `LandingPage.tsx`.
- [ ] Implement a responsive accessible mobile navigation menu; preserve `/signin`, `/signup`, `/terms`, and `/privacy` link destinations.
- [ ] Add `HomeRoute` and make it the public `/` element; leave all admin route protection and other route declarations intact.
- [ ] Update `ProtectedRoute` to render optional children after the existing session restoration, while preserving its Outlet-based behavior and unauthenticated redirect for protected subroutes.
- [ ] Run `npm run build` and record any pre-existing TypeScript blockers; run `npx vite build` for production bundling.
- [ ] Open `/` without auth and after sign-in state in browser where available; inspect desktop, mobile, light, dark, keyboard focus, and all CTAs. Do not create accounts or submit forms.
- [ ] Review the editor's Impeccable hook findings and fix only real issues.
- [ ] Commit the task as `feat(frontend): add public Fabae landing page`.
