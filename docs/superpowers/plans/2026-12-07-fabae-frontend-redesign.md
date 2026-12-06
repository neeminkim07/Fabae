# Fabae Full Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign every existing Fabae frontend surface in the “Cuộn phim đời thường” direction, with chat and photo sharing as the primary demo flow.

**Architecture:** Keep the current React routes, stores, services, and UI primitives. Start with shared color/type/surface tokens and theme behavior, then restyle each existing surface family without changing its data flow or product behavior.

**Tech Stack:** React, TypeScript, Vite, Tailwind CSS, Zustand, existing shadcn-style components and Lucide icons.

**Spec:** `docs/superpowers/specs/2026-12-07-fabae-frontend-redesign-design.md`

## Global Constraints

- “No new product features or backend behavior.”
- “No route, API, data-model, authentication, validation, permission, or privacy changes.”
- “Use the current React, TypeScript, Vite, Tailwind, and component stack. Add no dependency for the visual redesign.”
- “Keep both light and dark theme behavior; adapt the chosen palette to the existing theme switch instead of dropping dark mode.”
- “Keep form validation, role checks, confirmation steps, loading, empty, error, and disabled states intact.”
- Keep the Fabae name and `frontend/public/logo.svg`.
- Use system sans-serif typography, ivory surfaces, charcoal text, and restrained lemon-yellow accents; do not add gradient decoration or use the mockup's external photo in product UI.
- Do not add automated tests unless requested. Use the existing build and rendered UI review for verification.

## Review Focus

1. **Stored theme after reload:** `useThemeStore` persists the theme; both themes must appear correctly on public, chat, library, and admin routes. Verify light/dark switch, reload, and return to the same route in Task 1 and Task 8.
2. **Expired photo with text:** expired message images must stay hidden while message text and existing save/report behavior remain correct. Verify the expired and unexpired presentations in Task 3.
3. **Camera availability:** image selection must still work when camera capture is unsupported or denied. Verify both file selection and the supported camera control path in Task 3 without changing permission settings.
4. **Conversation states:** empty selection, loading, unread, direct chat, and group chat must remain distinguishable. Review these states in Tasks 2 and 3.
5. **Admin actions:** restyling must not expose admin routes to regular users or trigger account/report actions accidentally. Review role-gated screens and confirmation dialogs in Task 7 without executing destructive actions.

---

### Task 1: Shared visual tokens and primitives

**Files:**
- Create: `DESIGN.md`
- Modify: `frontend/src/index.css`
- Modify: `frontend/tailwind.config.ts`
- Modify: `frontend/src/components/ui/button.tsx`
- Modify: `frontend/src/components/ui/input.tsx`
- Modify: `frontend/src/components/ui/card.tsx`
- Modify: `frontend/src/components/ui/dialog.tsx`
- Modify: `frontend/src/components/ui/sidebar.tsx`
- Preserve: `frontend/src/stores/useThemeStore.ts`

**Interfaces:**
- Consumes: Existing semantic CSS variables and Tailwind classes used by all pages.
- Produces: Shared light/dark tokens and consistent button, field, card, dialog, and sidebar styling for later tasks.

- [ ] Record the selected world, exact palette, type, Story-ring signature, and component rules in `DESIGN.md`.
- [ ] Set the light palette in `frontend/src/index.css`: ivory `#F4F3EE`, warm surface `#FFFEFA`, charcoal `#22231F`, muted text `#6B6B62`, hairline `#E7E5DC`, and lemon accent `#F0CF4F` with a pale selected surface `#FBF4CF`.
- [ ] Define a matching dark token set in the existing `.dark` block; preserve semantic status, focus, destructive, unread, and chat-bubble colors with readable contrast.
- [ ] Replace the Tailwind `Inter` font stack with the selected system sans stack. Keep the installed dependency untouched; dependency cleanup is out of scope.
- [ ] Align shared radii, borders, control heights, and neutral hover/focus states in the existing primitives. Keep existing variants and props stable.
- [ ] Run `npm run build` in `frontend` and inspect sign-in at desktop width in light and dark mode. Expected: successful build and no gradient/glow treatment on the page.

### Task 2: Main shell, navigation, Stories, and conversation list

**Files:**
- Modify: `frontend/src/pages/ChatAppPage.tsx`
- Modify: `frontend/src/components/sidebar/app-sidebar.tsx`
- Modify: `frontend/src/components/sidebar/nav-user.tsx`
- Modify: `frontend/src/components/ui/sidebar.tsx` only where needed for the shell
- Modify: `frontend/src/components/story/StorySection.tsx`
- Modify: `frontend/src/components/chat/DirectMessageList.tsx`
- Modify: `frontend/src/components/chat/DirectMessageCard.tsx`
- Modify: `frontend/src/components/chat/GroupChatList.tsx`
- Modify: `frontend/src/components/chat/GroupChatCard.tsx`
- Modify: `frontend/src/components/chat/ChatWelcomeScreen.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and current chat, friend, auth, theme, and Story stores/services.
- Produces: A desktop shell that makes conversation discovery clear, plus a focused narrow-screen navigation pattern.

- [ ] Arrange the desktop shell so navigation, Stories/friend/conversation discovery, and the active conversation are easy to scan without decorative gradients.
- [ ] Keep Story create/view controls, friend requests, notifications, group chats, direct chats, library, profile, admin links, and theme toggle reachable in their current roles.
- [ ] Use a thin yellow Story ring only for unseen Stories; use a neutral ring for viewed Stories. Do not add glow or pulse animation.
- [ ] Keep selected, unread, online, loading, and empty states distinct using semantic colors and text, not color alone.
- [ ] At a narrow viewport, show one focused pane at a time and provide a clear return path to the conversation list. Do not remove desktop actions.
- [ ] Run `npm run build`; manually inspect the authenticated shell at desktop and mobile widths with populated and empty conversation lists. Expected: chat and photo sharing are the first obvious tasks.

### Task 3: Chat history, message states, and photo editor

**Files:**
- Modify: `frontend/src/components/chat/ChatWindowLayout.tsx`
- Modify: `frontend/src/components/chat/ChatWindowHeader.tsx`
- Modify: `frontend/src/components/chat/ChatWindowBody.tsx`
- Modify: `frontend/src/components/chat/MessageItem.tsx`
- Modify: `frontend/src/components/chat/MessageInput.tsx`
- Modify: `frontend/src/components/chat/EmojiPicker.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and Task 2 shell; keeps existing `Conversation`, message, and image-operation behavior.
- Produces: Consistent direct/group chat, message, photo editing, and composer surfaces.

- [ ] Restyle message spacing, sent/received bubbles, timestamps, seen state, expired-image notice, and report/save actions without changing message logic.
- [ ] Restyle the image composer while preserving camera/file selection, current OpenCV filter and analysis operations, crop/blur/text/emoji/draw/rotate/flip tools, preview, undo/redo history, expiry selection, and send behavior.
- [ ] Keep report, block, save, and group information controls in their current paths; retain destructive confirmation dialogs.
- [ ] Keep the file-picker path usable when camera capture is unsupported. Preserve the current upload types, size limit, and service calls.
- [ ] Run `npm run build`; review direct/group conversation, expired/unexpired image messages, composer preview, and narrow-screen chat. Expected: all existing chat states remain available with no behavior changes.

### Task 4: Account and legal routes

**Files:**
- Modify: `frontend/src/pages/SignInPage.tsx`
- Modify: `frontend/src/pages/SignUpPage.tsx`
- Modify: `frontend/src/pages/ForgotPasswordPage.tsx`
- Modify: `frontend/src/pages/ResetPasswordPage.tsx`
- Modify: `frontend/src/pages/LegalInfoPage.tsx`
- Modify: `frontend/src/components/auth/signin-form.tsx`
- Modify: `frontend/src/components/auth/signup-form.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and current auth service, router, and validation schemas.
- Produces: Consistent account forms and readable legal pages.

- [ ] Remove the purple wash and generic signup illustration treatment. Keep Fabae name/logo and the existing form content.
- [ ] Align labels, fields, validation errors, submitting/disabled states, and links across sign-in, sign-up, forgot-password, and reset-password.
- [ ] Keep terms and privacy wording unchanged; give long-form copy a readable measure and heading hierarchy.
- [ ] Run `npm run build`; inspect each public route at desktop and mobile widths, including validation/error states without creating accounts or submitting real reset requests.

### Task 5: Profile, friends, notifications, and privacy surfaces

**Files:**
- Modify: `frontend/src/components/profile/ProfileDialog.tsx`
- Modify: `frontend/src/components/profile/ProfileCard.tsx`
- Modify: `frontend/src/components/profile/PersonalInfoForm.tsx`
- Modify: `frontend/src/components/profile/PreferencesForm.tsx`
- Modify: `frontend/src/components/profile/PrivacySettings.tsx`
- Modify: `frontend/src/components/profile/AvatarUploader.tsx`
- Modify: `frontend/src/components/friendRequest/FriendRequestDialog.tsx`
- Modify: `frontend/src/components/friendRequest/ReceivedRequests.tsx`
- Modify: `frontend/src/components/friendRequest/SentRequests.tsx`
- Modify: `frontend/src/components/friendRequest/NotificationList.tsx`
- Modify: `frontend/src/components/friendRequest/BrowserNotificationControl.tsx`
- Modify: `frontend/src/components/chat/AddFriendModal.tsx`
- Modify: `frontend/src/components/addFriendModal/SearchForm.tsx`
- Modify: `frontend/src/components/addFriendModal/SendFriendRequestForm.tsx`
- Modify: `frontend/src/components/chat/NewGroupChatModal.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and existing auth, friend, privacy, notification, and chat interfaces.
- Produces: Consistent profile/settings and social-action dialogs.

- [ ] Apply the same control, section, and dialog hierarchy to profile editing, preferences, privacy, friend search/requests, notifications, and group creation.
- [ ] Preserve privacy choices, account deletion warnings, block actions, notification permission status, validation, and confirmation behavior.
- [ ] Keep accessible labels, keyboard focus, error text, and disabled/loading states.
- [ ] Run `npm run build`; inspect these dialogs and their empty/error states without changing privacy settings, permissions, or account data.

### Task 6: Image library

**Files:**
- Modify: `frontend/src/pages/LibraryPage.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and existing `libraryService` filters and delete/save behavior.
- Produces: A photo-first library with clear source/date filters and safe delete flow.

- [ ] Restyle the image grid, filters, loading/empty/error states, image preview, and delete confirmation. Keep saved image source and timestamp visible.
- [ ] Preserve existing filters, upload limits, service calls, and the distinction between a saved copy and expiring source content.
- [ ] Run `npm run build`; inspect populated, empty, filter, preview, and delete-confirmation states without deleting data.

### Task 7: Admin workspace

**Files:**
- Modify: `frontend/src/pages/AdminDashboardPage.tsx`
- Modify: `frontend/src/pages/AdminUsersPage.tsx`
- Modify: `frontend/src/pages/AdminReportsPage.tsx`
- Modify: `frontend/src/pages/AdminAuditLogsPage.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and existing admin route guards, report services, account services, and audit data.
- Produces: A restrained admin system with consistent navigation, status, table/list, and confirmation patterns.

- [ ] Restyle overview metrics, user search/status rows, report queue and details, audit records, and admin navigation with restrained semantic colors.
- [ ] Preserve role restrictions, moderation reasons, audit context, lock/unlock flow, and destructive/confirmation dialogs.
- [ ] Run `npm run build`; inspect admin views with an authorized local admin session and check regular-user route denial without changing accounts or moderation records.

### Task 8: Cross-surface visual finish

**Files:**
- Modify only files from Tasks 1–7 where visual review finds a mismatch.

**Interfaces:**
- Consumes: All redesigned route families.
- Produces: One coherent desktop/mobile and light/dark system.

- [ ] Review `/signin`, `/signup`, `/`, `/library`, `/admin`, `/admin/users`, `/admin/reports`, and `/admin/audit-logs` at desktop `1366×768` and mobile `390×844` in light and dark themes.
- [ ] Check the chat/photo flow, Story rings, focus visibility, semantic status contrast, reduced motion, and touch-sized controls. Fix inconsistencies in the owning component.
- [ ] Run `npm run build` from `frontend` and run Impeccable's mechanical detector once against the changed UI files. Resolve real findings; record only narrow, justified exceptions.
- [ ] Confirm no route, copy, feature, API call, data flow, dependency, or security rule changed.
