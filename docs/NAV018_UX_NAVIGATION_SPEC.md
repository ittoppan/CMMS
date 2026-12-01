# NAV018_UX_NAVIGATION_SPEC.md
## CMMS-TPT — UX Navigation Specification (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY (spec only, no implementation)

## 0. Scope boundary (NAV-01.8)

This document is a **specification for NAV-02 only**. No UI/UX implementation is performed in NAV-01.8.

### Existing vs Proposed
- **Existing (verified in codebase):** in-sidebar search filter (`sidebar-nav.tsx` query state), Command Palette (Ctrl/Cmd+K, `CommandPalette` in dashboard layout), frequent/recent items block (localStorage usage history in `dashboard/page.tsx` / layout), single-open group accordion (`openKey` in `sidebar-nav.tsx`), permission filtering (`useMenuPermission`), secondary items collapsed behind "show more", deep-link prefix highlighting.
- **Proposed (NAV-02, not yet implemented):** persisted group open state in localStorage, multiple-open groups option, favorites (user-pinned, max 10), bottom mobile nav bar, full keyboard navigation beyond current, fail-closed for unknown routes.

### Fail-open policy
- NAV-01.8 does NOT change fail-open behavior. `route-perms.ts` remains fail-open on unknown routes.
- Changing to fail-closed is a **separate, breaking change** requiring explicit user approval before NAV-02.

### Evidence rule
- Command Palette, keyboard shortcuts and localStorage claims above are backed by source references; any item without source evidence is marked Proposed.

## 1. Visual Direction
- TOPPAN corporate enterprise style: navy / white / blue / teal.
- Clean, professional, clear hierarchy.
- Lucide icons only (no emoji, no image icons).
- No excessive gradients, glass effects, or card-inside-card.
- Minimum contrast 4.5:1 (WCAG 2.2 AA). Touch targets >= 44x44 px.

## 2. Desktop (>= 1024 px)
- Collapsible left sidebar, default expanded on first visit.
- Group accordion: one open group at a time (current behavior) OR allow multiple open (NAV-02 decision). Recommend: allow multiple open groups for discoverability, with persisted state in localStorage.
- Group header: section icon + title + chevron. Active group highlighted.
- Items: icon tile (group accent color at 10% opacity) + label. Active item: primary background, white text, left accent bar.
- Secondary items collapsed behind "show more (n)" per group; auto-expand when active route is secondary or during search.
- Search input at top of sidebar (filters items by label across all groups).
- Global command palette (Ctrl/Cmd+K) for cross-app search (existing).
- Frequent items block (up to 5) at top when not searching; deduped from groups.
- Breadcrumb / active route indication in shell header.

## 3. Tablet (768–1023 px)
- Compact sidebar (icons + labels, smaller padding).
- Touch targets >= 44 px.
- Groups default collapsed except active group.
- Search always visible.
- No nested flyouts beyond 2 levels.

## 4. Mobile (< 768 px)
- Bottom navigation bar with 4–5 pinned items: Home (My Work), Repair Request, Scan, Notifications, More.
- "More" opens full-screen menu drawer with all groups.
- Quick access to My Work, Repair Request, Scan (permission-filtered).
- Preserve permission filtering; never show unauthorized links.
- Offline indicator (PWA sync-center) accessible from header.
- Swipe-friendly, large touch targets.

## 5. Search
- In-sidebar filter (existing): filters visible items by label.
- Global palette (Ctrl/Cmd+K) searches pages, recent items, and (future) entities.
- Results grouped by navigation group.
- Permission-filtered results.

## 6. Favorites & Recent
- Favorites: user-pinned items stored in localStorage (or backend user prefs in future). Max 10. (Proposed — not currently implemented.)
- Recent: last 5 visited routes (deduped), shown in "Frequent" block. (Existing — computed from usage history in localStorage; see dashboard/page.tsx FREQ_KEY.)
- Both permission-filtered at render.

## 7. Active States
- Active item: primary background, white text, left accent bar, active dot.
- Active group: auto-open, header accent background.
- Deep links (child routes): highlight nearest sidebar parent (longest prefix match).

## 8. Expand / Collapse Behavior
- Group open state persisted in localStorage per user. (Proposed — current code uses single openKey without localStorage persistence.)
- Secondary items: hidden by default; "show more (n)" reveals; auto-reveal on active secondary.
- During search, all groups expand and secondary items shown.
- Frequent block hidden during search.

## 9. Loading / Empty / Error / Permission States
- Loading: skeleton sidebar (group placeholders) while permissions load; fail-open during load (current behavior).
- Empty (no visible items after permission filter): show "no menu available" message, not blank.
- Search no results: "ไม่พบเมนูที่ค้นหา" (existing).
- Permission denied route: 403 page with link back to /dashboard (routeIsBlocked).
- Error loading permissions: fail-open + console warning; sidebar still renders groups without filtering (current behavior).

## 10. Accessibility
- WCAG 2.2 AA target.
- Contrast >= 4.5:1 for text.
- Touch targets >= 44x44 px.
- Full keyboard navigation: Tab, Enter, Space, Arrow keys, Escape to close.
- Visible focus rings (ring-2).
- ARIA: nav aria-label, aria-expanded, aria-current="page", aria-hidden on icons.
- Screen-reader-friendly labels (Thai/English).
- Reduced motion respected (prefers-reduced-motion).

## 11. Responsive Breakpoints
- Mobile: < 768 px
- Tablet: 768–1023 px
- Desktop: >= 1024 px
- Wide: >= 1280 px (sidebar + content + optional right panel)

## 12. Out of Scope (NAV-01.8)
- No UI implementation. No code changes. No route/permission/auth changes.
- Implementation deferred to NAV-02 with explicit user approval.