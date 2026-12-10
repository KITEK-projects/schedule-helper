# AGENTS.md

Instructions for AI agents and contributors working on **schedule-helper**.

Read [`ARCHITECTURE.md`](./ARCHITECTURE.md) before making structural changes.
This file contains the rules that are easy to break and expensive to fix.

## Project snapshot

- Static SPA for viewing the schedule of the College of Innovative Technologies
  of Economics and Commerce.
- **Svelte 5 + Vite + TypeScript**, npm, Node 22.
- Russian UI. Three screens: **Сетка** (month grid), **По дисциплине**
  (teacher/discipline log), and **Учет часов** (hours by month + remaining
  pairs).
- Data comes directly from `https://app.omsktec.ru/api/schedule`; there is no
  backend.
- Deployed to GitHub Pages under `/schedule-helper/`.
- The Svelte app is implemented; `index.html` is the Vite entry. The legacy
  single-file app remains in git history. Do not reintroduce inline CSS/JS or mix
  legacy code with the Svelte app.

## Commands

```bash
npm install
npm run dev          # local Vite server
npm run build        # production build → dist/
npm run preview      # preview the build
npm run check        # svelte-check + TypeScript
npm test             # Vitest
npm run lint         # ESLint
npm run format       # Prettier
```

Definition of done: `npm run check`, `npm test -- --run`, and `npm run build`
must pass. Run the app manually in light and dark themes at mobile and desktop
widths.

## Repository map

```text
src/lib/api/          fetch wrapper, API types, cache
src/lib/domain/       pure functions: academic calendar, ordinals, hours, filtering
src/lib/state/        runes-based app state and queries
src/lib/components/   UI components
src/App.svelte        composition
src/app.css           design tokens, reset, base styles
```

Dependency direction:

```text
components → state → domain + api
```

- Never call `fetch` from a component.
- Never import Svelte into `domain/`.
- Keep API response parsing at the `api/` boundary.

## Non-negotiable domain rules

1. **Academic year = September 1 – July 31.** Ordinals reset on September 1.
   January–July belongs to the academic year that started the previous
   September.
2. **Ordinal identity is `(discipline, group, teacher)`**, not group-global and
   not course-based. Each teacher has an independent sequence for each
   discipline + group.
3. **The selected client's academic-year schedule is the source of truth.**
   Build the index from the already-loaded `ClassEntry[]`: in a teacher view only
   that teacher's classes count; in a group view every teacher gets their own
   counter. Do not fetch group schedules just to compute ordinals.
4. **One pair = one class.** Two consecutive pairs of the same discipline are two
   classes. Multiple items in the same slot for the same group + discipline +
   teacher are **one** class (dedupe by date + pair + discipline + group +
   teacher). A co-taught slot counts once for each teacher.
5. **Show per-teacher numbers in the group view.** If several teachers share a
   slot, show their numbers separately (`№10/12` in the cell, full names in the
   tooltip/modal). Do not merge them into one group-wide number.
6. **Screen two shows all classes received from the API within the selected
   academic year**, filtered by discipline and optional group. Do not add a
   past-only default. Future published classes are shown too.
7. **Screen one supports both group and teacher clients.** The grid always
   includes **Sunday**, even when empty. Weeks start Monday.
8. **Month view only**: previous/next month, weeks stacked, rows are pairs 1–6
   (or more if returned), columns are Mon–Sun.
9. Ignore classes outside the selected academic year. Do not show dates from the
   next academic year in the current one.
10. **No course calculation.** Group names contain a course digit, but it is not
    used for ordinals or UI logic.
11. **Hours accounting = 2 academic hours per pair.** The hours table counts all
    classes in the academic year per discipline + group, shown **by month** with
    an annual total, like the spreadsheet. Subgroup titles (`1.История`,
    `2.История`) share a discipline column group but count as separate classes.
12. **Remaining pairs are counted per discipline + group**, mirroring the hours
    table columns, and include all published classes in the selected period
    (future ones too). The annual plan per discipline + group is a browser-local
    value in `localStorage` keyed by `teacher + academic year + discipline +
    group`, never sent to the API or stored in the URL. The table can be viewed
    in pairs or hours; the stored plan is always in pairs.

If a change touches any of the above, update `ARCHITECTURE.md` and add/adjust
tests first.

## API rules

- Use only `src/lib/api/schedule.ts`; no ad-hoc URLs in components.
- Send `X-CLIENT-TIME` as **noon UTC**:
  `${date}T12:00:00.000Z`.
- Parse ISO dates as local noon: `new Date(`${date}T12:00:00`)` to avoid
  timezone shifts.
- The schedule endpoint returns data **from the requested date forward**. Always
  filter to the academic year (`YYYY-09-01 … YYYY+1-07-31`).
- Earliest available data is **2025-09-01**; offer academic years from 2025/26.
- Cache per `client + academic year` (10 min TTL). Deduplicate concurrent
  requests, ignore stale responses with request ids, and use the HTTP timeout.
- Ordinals are computed from the selected client's already-loaded academic-year
  entries. Do not fetch extra group schedules just to compute ordinals.
- Normalize failures through `ApiError`; show short Russian messages with retry.
- Display `last_update` as “обновлено …”.

## Svelte 5 conventions

- Use **runes**: `$state`, `$derived`, `$props`, `$effect` only for external
  synchronization (URL, `localStorage`, theme).
- Prefer explicit event handlers and async functions over fetch-in-`$effect`
  loops.
- Use `.svelte.ts` modules for shared rune state.
- In `.svelte.ts`, use `SvelteMap`/`SvelteURLSearchParams` when a mutable
  instance is stored in reactive state; plain objects/records are fine for local
  non-reactive work.
- Components are PascalCase, one component per file.
- Props down, callbacks up. No hidden global state in components.
- Never pass an `AppState` method as a bare callback (`onSelect={app.setX}`);
  wrap it (`onSelect={(value) => app.setX(value)}`). State-class methods lose
  `this` otherwise.
- No legacy `$:` reactive statements or Svelte stores unless there is a strong,
  documented reason.
- Use `{#each … (key)}` for lists that can change.
- Never use `{@html}` for API data.

## TypeScript

- `strict: true`; no `any`; no non-null assertions without a comment.
- Model API responses with explicit interfaces and validate the top-level shape
  at the boundary.
- Use discriminated unions for client kind and view state.
- Keep domain functions pure and independently testable.

## UI rules

- Russian UI copy. Dates via `Intl.DateTimeFormat('ru-RU')`.
- Use design tokens from `app.css`; no hardcoded colors, spacing, or radii in
  components.
- Light and dark themes must both be checked. Use `data-theme` on `<html>`.
- No emoji as structural icons; use inline SVG.
- Use semantic `<table>` markup for the grid: `<caption>`, `<th scope="col">`
  for dates, `<th scope="row">` for pairs, `<td>` for entries.
- Ordinals are badges inside each entry (`№ 12`), not a separate narrow column.
- Multiple groups or co-teachers in one entry each get their own ordinal (or a
  combined `№N/M` badge with names in the tooltip/modal).
- Show daily class counts in the grid footer.
- Stable color per group (teacher view) or discipline (group view); accessible
  contrast.
- Empty cells stay quiet; do not draw heavy borders around every cell.
- Long discipline names must wrap or truncate with a tooltip; never overflow.
- Loading uses layout-shaped skeletons; empty and error states are explicit.
- Accessibility: ARIA combobox, keyboard navigation, visible focus rings,
  `aria-live` for loading/errors, 44px touch targets.

## Responsive behavior

- Desktop (≥1280 px): full 7-column month grid.
- Tablet and mobile: horizontal scroll with a sticky pair column and a scroll
  hint; filters stack on mobile.
- Sunday is present in the grid at every width.
- An agenda view can be added later, but the grid must remain available and must
  not hide Sunday.

## State and URL

- URL is the source of truth for shareable state:
  `view`, `client`, `kind`, `month`, `teacher`, `year`, `discipline`, `group`.
  `?theme=light|dark|system` may override the stored theme on first load.
- Use `URLSearchParams` (or `SvelteURLSearchParams` in `.svelte.ts`); update with
  `replaceState` for filters and `pushState` for view changes where appropriate.
- `localStorage` only remembers the last selection/theme; URL wins.
- Handle `popstate` and invalid/old params with safe defaults.
- Do not store fetched schedules in `localStorage`.

## Testing

- New domain logic requires unit tests in the same PR.
- Bug fixes require a regression test when practical.
- Minimum ordinal tests:
  - independent counters for two groups;
  - independent counters for two teachers in the same group;
  - double pair = two classes;
  - same group + discipline + slot + teacher deduped;
  - two teachers sharing a subject each count the shared slot once;
  - another teacher's class does not shift the selected teacher's sequence;
  - reset on September 1;
  - classes outside the academic year ignored.
- Test month/week generation includes Sunday.
- Component tests for the combobox, month navigation, and ordinal badges.
- Mock the API; never hit the live API in tests.

## Deployment

- Vite `base` is `/schedule-helper/` unless `BASE_PATH` is set.
- Use `import.meta.env.BASE_URL` for static assets and the favicon.
- Deploy `dist/` via GitHub Actions Pages. Do not commit build output.
- Keep the app usable at the existing Pages URL; deep links must work.
- Use `public/favicon.svg`; do not reintroduce the old ~432 KB `.ico`.
- Node 22 in CI.

## Do not

- Do not add a backend, API proxy, database, or auth.
- Do not compute ordinals per course.
- Do not merge different teachers into one group-wide sequence.
- Do not count a co-taught slot twice for the same teacher.
- Do not hide Sunday or make it optional.
- Do not switch screen two to past-only by default.
- Do not use `innerHTML`/`{@html}` for API data.
- Do not fetch group schedules just to compute ordinals.
- Do not hardcode `/schedule-helper/` in components; use the Vite base.
- Do not add a router or SvelteKit for the two-view SPA.
- Do not introduce Tailwind or a UI kit without a documented decision.
- Do not modify `dist/` manually.

## When changing…

| Change                         | Also update                                      |
| ------------------------------ | ------------------------------------------------ |
| API contract or date handling  | `ARCHITECTURE.md` §5–6, API types, tests         |
| Academic calendar / ordinals   | `ARCHITECTURE.md` §6, §9; ordinal tests          |
| Screen structure or URL params | `ARCHITECTURE.md` §10–11, URL parsing tests      |
| Design tokens or themes        | `ARCHITECTURE.md` §12; check both themes         |
| Build/deploy                   | `ARCHITECTURE.md` §15; CI workflow               |
| A non-obvious decision         | ADR table in `ARCHITECTURE.md` §16               |

When in doubt, preserve the data correctness rules above over visual polish. A
schedule with a wrong ordinal is worse than a plain-looking schedule.
