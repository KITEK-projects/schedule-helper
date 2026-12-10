# Architecture — Schedule Helper

> Current architecture of the Svelte app. The legacy single-file version remains
> in git history; see [§15](#15-build-deployment-and-migration) for migration
> notes.

## 1. Purpose and scope

A static, client-side web app for viewing the schedule of the College of
Innovative Technologies of Economics and Commerce (`app.omsktec.ru`). Russian
UI. No backend, no authentication, no SSR.

### Screens

1. **Сетка** — a month grid for a selected **group or teacher**. Rows are pairs
   1–6, columns are days **Monday–Sunday**, weeks are stacked vertically. Each
   entry shows the counterpart, discipline, type, room, and its ordinal.
2. **По дисциплине** — select a **teacher**, **academic year**, and
   **discipline**; show every class received from the API for that discipline,
   optionally filtered by group. Each pair of group + teacher has its own
   independent class ordinal.
3. **Учет часов** — monthly academic hours per discipline and group (one pair =
   two hours) with an annual total, and a remaining-pairs calculator per
   discipline: passed this semester (or both semesters), passed in the year, an
   editable annual plan stored in `localStorage`, and the remaining number of
   pairs.

### Decisions locked

- Month view with **previous / next month** navigation.
- Ordinal = per **`(discipline, group, teacher)`**, continuous from
  **September 1 to July 31**.
- The **selected client's schedule is the source of truth** for ordinals. In a
  teacher view only that teacher's classes count; in a group view every teacher
  gets their own counter. No extra group fetches are needed for numbering.
- Screen two shows **all classes received from the API within the selected
  academic year**, filtered by discipline/group. No past-only default.
- Screen one supports **both group and teacher** clients.
- The grid always includes **Sunday**.
- Hours accounting uses **2 academic hours per pair**, counts **all classes in
  the academic year** (including published future classes), and shows monthly
  rows plus the annual total, like the spreadsheet.
- The remaining-pairs calculator counts **all published classes in the selected
  period** (including future ones); its annual plan per discipline + group is
  stored in `localStorage` keyed by `teacher + academic year + discipline +
  group`. The semester filter offers `1`, `2`, and **both semesters** (the whole
  academic year).
- URL state, dark mode, Svelte 5 + Vite + TypeScript.

### Non-goals

- No backend, API proxy, database, or authentication.
- No course calculation. Group names contain a course digit, but it is not used
  for ordinals or UI logic.
- No schedule editing.
- No server-side rendering.

## 2. Stack

| Concern      | Choice                                          | Why                                                        |
| ------------ | ----------------------------------------------- | ---------------------------------------------------------- |
| Framework    | **Svelte 5 + Vite + TypeScript**                | Small bundle, static SPA, no routing/SSR needs             |
| UI state     | **Svelte 5 runes** (`$state`, `$derived`)        | Built-in, no store library                                 |
| Styling      | **Plain CSS + design tokens**                   | Full control, dark mode, no Tailwind dependency            |
| Data         | Typed `fetch` wrapper, `AbortController`, cache | Correctness and performance on a flaky external API        |
| Tests        | **Vitest** + Testing Library                    | Fast unit tests for domain logic; component tests where useful |
| Quality      | ESLint, Prettier, `svelte-check`                | Consistent code and type safety                            |
| Package mgr  | **npm**, Node 22                                | No extra tooling; CI-friendly                              |
| Deployment   | GitHub Actions → GitHub Pages                   | Existing Pages site; build output is static                |

**Not using SvelteKit**: the app is a single static page with two views and no
server-side data. URL state is handled with `URLSearchParams`, not a router.

**Not using Tailwind**: the app has a small, bespoke design system; CSS tokens
keep the bundle small and make dark mode straightforward.

## 3. System context

```text
Browser
  └── Svelte SPA (Vite build, GitHub Pages)
        ├── components/        presentation and interaction
        ├── state/             runes, queries, URL/localStorage sync
        ├── domain/            pure functions: academic calendar, ordinals
        └── api/               fetch wrapper, cache, typed responses
              └── https://app.omsktec.ru/api/...
```

The API is called directly from the browser. CORS is enabled. No secrets.

## 4. Repository layout

```text
schedule-helper/
├── src/
│   ├── main.ts
│   ├── App.svelte
│   ├── app.css                      # tokens, reset, base styles
│   └── lib/
│       ├── api/
│       │   ├── http.ts              # fetch, timeout, abort, ApiError
│       │   ├── schedule.ts          # getClients(), getSchedule()
│       │   ├── cache.ts             # TTL cache + inflight dedupe
│       │   └── types.ts             # API response types
│       ├── domain/
│       │   ├── academic.ts          # academic year, months, weeks
│       │   ├── ordinals.ts          # per (discipline, group, teacher) sequences
│       │   ├── schedule.ts          # filtering, grouping, flattening
│       │   ├── hours.ts             # monthly hours, semester ranges, remaining pairs
│       │   ├── search.ts            # normalize, rank, highlight segments
│       │   └── format.ts            # ru-RU dates, weekdays, counts
│       ├── state/
│       │   ├── app.svelte.ts        # view, client, month, filters, URL sync
│       │   ├── queries.svelte.ts    # academic-year + group-schedule queries
│       │   └── hours.svelte.ts      # annual pair plan in localStorage
│       └── components/
│           ├── layout/
│           ├── search/              # ClientCombobox, DisciplineCombobox
│           ├── table/               # MonthGrid, WeekTable, ScheduleEntry
│           ├── discipline/          # DisciplineView, filters, list
│           ├── hours/               # HoursView, AnnualHoursTable, RemainingPairsTable
│           └── ui/                  # Button, Badge, Select, Skeleton, …
├── public/
│   └── favicon.svg                  # small, theme-independent
├── index.html                       # Vite entry after migration
├── package.json
├── vite.config.ts
├── tsconfig.json
├── svelte.config.js
├── .github/workflows/deploy.yml
├── ARCHITECTURE.md
└── AGENTS.md
```

Dependency direction:

```text
components → state → domain + api
```

- `domain/` is pure and framework-free.
- `api/` knows nothing about Svelte or the UI.
- `components/` never call `fetch` directly.
- Shared state lives in `state/` as runes.

## 5. API contract

### Clients list

```http
GET https://app.omsktec.ru/api/schedule/clients
```

```ts
interface ClientsResponse {
  groups: string[]
  teachers: string[]
}
```

The list changes rarely. Cache it for the session, revalidate in the background
when practical.

### Schedule

```http
GET https://app.omsktec.ru/api/schedule?client_name=<name>
X-CLIENT-TIME: 2026-09-01T12:00:00.000Z
```

```ts
interface ScheduleResponse {
  client_name: string
  last_update: string
  schedules: DaySchedule[]
}

interface DaySchedule {
  date: string // YYYY-MM-DD
  week_day: number // 0 = Monday … 6 = Sunday
  lessons: Lesson[]
}

interface Lesson {
  number: number // pair 1…6+
  time: string
  items: LessonItem[]
}

interface LessonItem {
  title: string // discipline
  type: string // лекция, практика, вариатив, …
  partner: string // group for a teacher, teacher for a group
  location?: string
}
```

### `X-CLIENT-TIME`

Send **noon UTC** for the requested date:

```ts
const clientTime = `${date}T12:00:00.000Z`
```

This avoids date-boundary problems between the browser timezone, UTC, and Omsk
(UTC+6). Parse ISO dates in the UI as local noon:

```ts
const d = new Date(`${isoDate}T12:00:00`)
```

### API behavior and quirks

- The schedule endpoint returns data **from the requested date forward** through
  the latest published data, not a fixed semester. For example, requesting
  `2025-09-01` can return the rest of 2025/26 plus the published part of
  2026/27.
- Earliest available data is **2025-09-01**. Requests before that are clamped or
  return no useful data; the app offers academic years from **2025/26** onward.
- A future date can return a single empty day.
- Always filter the response to the selected academic year
  (`YYYY-09-01 … YYYY+1-07-31`) before using it.
- Group names look like `<specialty>-<course><group>` (for example `ПК-45`).
  The course digit is **not** used for ordinals. Do not add course logic.
- `last_update` is an ISO timestamp; display it as “обновлено …”.

### Error handling

`api/http.ts` normalizes all failures into:

```ts
class ApiError extends Error {
  status?: number
  code: 'network' | 'timeout' | 'http' | 'parse'
}
```

The UI maps errors to short Russian messages and offers a retry. No stack traces
or raw API text in the UI.

## 6. Academic calendar

The academic year starts on **September 1** and ends on **July 31** of the next
calendar year.

```ts
const ACADEMIC_YEAR_START_MONTH = 8 // September, 0-based

export function academicYearStart(date: Date): number {
  return date.getMonth() >= ACADEMIC_YEAR_START_MONTH
    ? date.getFullYear()
    : date.getFullYear() - 1
}

export function academicYearLabel(startYear: number): string {
  return `${startYear}/${String(startYear + 1).slice(-2)}`
}

export function academicYearRange(startYear: number) {
  return {
    startDate: `${startYear}-09-01`,
    endDate: `${startYear + 1}-07-31`,
  }
}
```

- Ordinals reset on September 1.
- January–July belongs to the academic year that started the previous
  September.
- The month view derives its academic year from the displayed month.
- Weeks start on Monday and always include Sunday.
- Available academic years: **2025/26** up to the current year (and the next year
  if the API already returns data for it).

## 7. Data model

Domain types are intentionally separate from API types:

```ts
type ClientKind = 'group' | 'teacher'

interface Client {
  name: string
  kind: ClientKind
}

interface ClassEntry {
  date: string
  lessonNumber: number
  time: string
  discipline: string
  disciplineKey: string
  group: string
  teacher: string
  type: string
  location?: string
}

interface OrdinalSequence {
  key: string // disciplineKey + group + teacher
  disciplineKey: string
  group: string
  teacher: string
  total: number
  firstDate?: string
  lastDate?: string
}

interface OrdinalIndex {
  byOccurrence: Record<string, number>
  bySequence: Record<string, OrdinalSequence>
}
```

`ClassEntry` is the normalized unit used by both screens. It is derived from a
`DaySchedule` + `LessonItem`:

- group client: `group = client.name`, `teacher = item.partner`
- teacher client: `teacher = client.name`, `group = item.partner`

## 8. State and queries

### `AppState` (`state/app.svelte.ts`)

Holds only UI state:

- active view (`table` | `discipline`)
- selected table client (group or teacher)
- displayed month
- discipline-screen teacher, academic year, discipline, optional group
- theme
- URL synchronization

Derived values (selected client kind, academic year, visible weeks, filtered
entries) are `$derived`, not stored twice.

### Academic-year query

One query per `client + academic year`:

```ts
getAcademicYear(clientName: string, startYear: number): Promise<AcademicYearData>
```

- Request from `${startYear}-09-01`.
- Filter dates to `startYear-09-01 … startYear+1-07-31`.
- Cache key: `${clientName}|${startYear}`.
- TTL: 10 minutes.
- Deduplicate concurrent requests.
- Ignore stale responses with a request id when the client/year changes; HTTP
  requests have a timeout via `AbortController`.
- Expose `data`, `loading`, `error`, `lastUpdate`, `refresh()`.

### Ordinal computation

Ordinals are computed synchronously from the selected client's already-loaded
academic-year entries:

1. The selected client's schedule is fetched as usual.
2. Build an `OrdinalIndex` from `AcademicYearData.entries` via
   `buildOrdinalIndex(entries)`.
3. Use the index to render badges immediately; no group fetches, no loading
   state, no partial results.

The group view gets entries with `teacher = item.partner`; the teacher view gets
`teacher = clientName` and `group = item.partner`. Both use the same key
`(discipline, group, teacher)`.

### URL state

Use `URLSearchParams` with `history.replaceState` / `pushState`:

```text
?view=table&client=ПК-11&kind=group&month=2026-09
?view=discipline&teacher=Иванов%20И.%20И.&year=2026&discipline=История&group=ПК-11
?view=hours&teacher=Иванов%20И.%20И.&year=2026&semester=1
```

- `kind` is `group` or `teacher`; both screens support either client kind on the
  grid.
- `?theme=light|dark|system` optionally overrides the stored theme on first load.
- URL takes precedence over `localStorage`.
- `localStorage` remembers the last selection for convenience.
- Back/forward navigation is supported via `popstate`.
- Invalid/old params fall back to safe defaults.

### Theme

- Default to `prefers-color-scheme`.
- Manual toggle persisted as `theme=light|dark|system`.
- Applied via `data-theme` on `<html>`.
- No flash of wrong theme: set the theme in a small inline bootstrap script in
  `index.html` before the Svelte bundle loads.

## 9. Ordinals — core domain

### Definition

An ordinal is the **running class number for one teacher within a discipline and
group** over one academic year.

```text
sequenceKey = normalize(discipline) + "|" + group + "|" + teacher
occurrenceKey = date + "|" + lessonNumber + "|" + sequenceKey
```

- The sequence is continuous from **September 1 to July 31**.
- It resets on September 1.
- One pair = one class.
- A double pair (two consecutive lessons of the same discipline) counts as
  **two** classes.
- Multiple items in the same slot for the same group + discipline + teacher
  count **once**.
- A slot taught by several teachers counts **once for each teacher**.
- Classes outside the academic year are ignored.
- Missing data is not invented: the sequence counts what the API actually
  returns.

### Why the sequence is per group + teacher

The same discipline can be taught by several teachers to the same group. The
number answers “which class of this discipline does this teacher have with this
group”, not “which class of the group’s combined sequence”.

Therefore:

- A teacher view counts only that teacher’s classes.
- A group view gives every teacher their own counter; a co-taught cell shows one
  number per teacher.
- No group schedule fetch is needed: the selected client’s academic-year
  schedule contains all the entries required.

### Algorithm

```ts
export function buildOrdinalIndex(
  entries: Iterable<ClassEntry>,
): OrdinalIndex
```

1. Iterate the selected client’s academic-year `ClassEntry[]`.
2. Normalize the discipline title into `disciplineKey`; take `group` and
   `teacher` from the entry.
3. Dedupe by `occurrenceKey` (date + pair + discipline + group + teacher).
4. Sort by `date`, then `lessonNumber`, then `time`, then discipline, group,
   teacher.
5. Assign ordinals `1..N` per `sequenceKey`.
6. Return:
   - `byOccurrence: Record<occurrenceKey, ordinal>`
   - `bySequence: Record<sequenceKey, { total, firstDate, lastDate, teacher }>`

Complexity is `O(total entries log entries)`; the data is small enough to compute
in memory.

### Examples

Two teachers, same group and discipline:

```text
ПК-11 · История · Иванов:
  01.09, пара 1 → №1
  10.09, пара 1 → №2

ПК-11 · История · Петров:
  03.09, пара 1 → №1
  17.09, пара 1 → №2
```

The other teacher’s classes do not shift the sequence.

Same slot, two teachers:

```text
ПК-11 · История, 01.09, пара 1:
  Иванов → №1
  Петров → №1
```

Each teacher gets one class. If their prior histories differ, the group cell
shows `№1/2` and the tooltip/modal lists both names.

### Group view

Build the index from the group’s own academic-year entries. A display entry may
contain several teachers; look up each teacher and render:

- one teacher → `№N`;
- several teachers with the same ordinal → one `№N`;
- several teachers with different ordinals → `№N/M`, with names in the
  tooltip/modal.

### Teacher view

Build the index from the teacher’s own academic-year entries. Look up
`date + lessonNumber + disciplineKey + group + teacher` and render `№N`. No group
fetches, no loading placeholder, and no fallback to a group-wide sequence.

### Normalization

- `disciplineKey = title.trim().replace(/\s+/g, ' ').toLowerCase()`.
- Preserve the original title for display.
- Do not merge different titles just because they look similar. If the API
  later proves to have punctuation variants, add a narrowly scoped normalizer
  with tests.

### No course logic

Group names contain a course digit, but it is unrelated to ordinals. Do not add
course calculations, course badges, or course filters.

## 10. Screen one — «Сетка»

### Toolbar

- App title + tabs: **Сетка** / **По дисциплине**.
- Client combobox: groups and teachers, grouped results, keyboard navigation.
- Month navigation: `‹ Сентябрь 2026 ›`, **Сегодня**.
- Academic-year badge (`2026/27`).
- Theme toggle.
- Refresh button + `обновлено …`.

### Grid

- Show all weeks overlapping the selected month.
- Week starts Monday; columns **Mon–Sun**; Sunday is always present.
- Rows are pairs 1–6 (or more if the API returns them).
- Each week is a semantic `<table>` with a caption (week range / week number),
  `<th scope="col">` dates, and `<th scope="row">` pair numbers.
- Adjacent-month days are shown muted.
- Today's column is highlighted.
- Daily class count in a footer row; weekly total in the week caption.

### Cell content

For a **teacher** client:

- primary: group badge with a stable color;
- secondary: discipline;
- meta: type, room, time;
- ordinal badge per group + discipline + teacher.

For a **group** client:

- primary: discipline;
- secondary: teacher;
- meta: type, room, time;
- ordinal badge per discipline + teacher. If several teachers share the cell,
  show `№N/M` and list the names in the tooltip/modal.

Multiple entries in one cell stack vertically. If a teacher has three or more
entries in a slot, show the first two and a `+N` control that opens a detail
popover. The table row grows to fit the tallest cell.

### Interaction

- Hover highlights the cell.
- Click/tap opens a detail popover or bottom sheet with full text:
  date, pair/time, discipline, group(s), teacher(s), room, ordinal(s) per
  teacher.
- Keyboard: focusable cells, `Enter`/`Space` opens details, `Escape` closes.
- Long discipline names wrap or truncate with a tooltip; never overflow.

### Responsive

- Desktop: full grid, max width ~1280–1440 px.
- Tablet and mobile: horizontal scroll with a sticky pair column and a
  “Прокрутите таблицу по горизонтали” hint. The grid keeps all seven columns,
  including Sunday. An agenda view can be added later without changing the data
  model.

### Data

- Group client: one academic-year query; derive the month and per-teacher
  ordinals.
- Teacher client: one academic-year query; derive the month and teacher-local
  ordinals. No group queries are needed.
- Month navigation changes the displayed month and, when crossing September 1,
  switches the academic-year query.

### States

- Loading: skeleton week blocks.
- Empty month: friendly message + buttons to the previous/next month with data.
- Ordinals are computed synchronously from the loaded entries, so there is no
  separate ordinal loading or error state.
- API error: error banner with retry; keep the previous data if available.

## 11. Screen two — «По дисциплине»

### Filters

1. **Teacher** — combobox.
2. **Academic year** — select (`2025/26`, `2026/27`, …; default current).
3. **Discipline** — searchable select populated from the teacher's academic-year
   schedule, with class counts.
4. **Group** — optional chips (`Все группы` + groups that take the discipline).

### Data behavior

- Fetch the teacher's academic-year schedule.
- Filter to the selected academic year.
- Filter by the selected discipline and optional group.
- Show **all classes received from the API** for that selection: past and future
  published classes. No past-only filter by default.
- The list is grouped by month with sticky month headers.
- Build the ordinal index from the teacher's already-loaded academic-year
  entries. Every row's group chip shows that teacher's ordinal; no group
  schedules are fetched for numbering.

### List / table

Columns:

- date + weekday
- pair + time
- group chips, each with the selected teacher's ordinal: `ПК-11 · №12`
- type
- room

A combined class for several groups is one row with multiple group chips. Each
chip's ordinal comes from that teacher's `(discipline, group, teacher)` sequence.
If the user filters by group, only that group's chip is shown; its ordinal
remains the teacher's own number (not renumbered).

Summary above the list:

- total classes (rows)
- number of groups
- per-group progress if useful (`12 из 34`)
- `обновлено …`

### States

- No teacher: prompt to select one.
- No discipline: prompt to select one after the teacher is loaded.
- Loading: skeleton rows.
- No classes: “Занятий не найдено” with a hint to change the academic year or
  filters.
- API error: show available classes; mark missing ordinals with a tooltip.

## 11a. Screen three — «Учет часов»

### Purpose

Replaces the manual “Учет часов учебной работы” spreadsheet. Two independent
tables on one screen, both driven by the selected teacher and academic year.

### Filters

- **Teacher** — combobox.
- **Academic year** — select (`2025/26`, `2026/27`, …; default current).
- **Semester** — `1`, `2`, or **both semesters** (default: the semester
  containing today).

The teacher and academic year are shared with screen two through `AppState`;
the semester is `?semester=1|2|all`.

### Table one — monthly hours

- Mirrors the spreadsheet layout: **months are rows**, discipline + group pairs
  are columns, and the last column is the monthly total.
- The first header row contains discipline names spanning their groups; the
  second contains group names.
- Rows: September–June always; July only when it has classes.
- Cell: `2 × number of pairs` for that discipline + group in that month,
  including published future classes.
- Subgroup titles (`1.История`, `2.История`) share one discipline column group
  but count as separate classes; duplicate items for the same group in the same
  pair are deduplicated.
- Footer: `Всего часов за год` per column and the grand total.
- Short discipline codes (`уп.08`, `пм.09`) are displayed as `УП08`, `ПМ09`;
  other titles are capitalized.
- The table intentionally does not include practice or exam hours that are not
  present in the schedule.

### Table two — remaining pairs

- Rows: **discipline + group** combinations, mirroring the columns of the hours
  table. `УП09` with two groups produces two independent rows.
- `Пар в семестре` — pairs scheduled in the selected semester, including
  published future classes; hidden when **both semesters** is selected.
- `Пар в году` — pairs scheduled in the academic year, including published
  future classes.
- `Всего пар` — number input per discipline + group; stored in `localStorage`
  under `schedule-helper:hours-plan` keyed by

  ```text
  teacher \u0001 academicYear \u0001 disciplineBaseKey \u0001 group
  ```

- `Осталось` — `plan − passed in year`; negative values mean the plan was
  exceeded and are shown in the danger color.
- A radio switch toggles the whole table between **pairs** and **hours**
  (`1 pair = 2 hours`); the plan is always stored in pairs.
- Deduplication is per `date + pair + original discipline title + group`, the
  same as in the hours table, so a combined class appears once in each of its
  group rows.

### States

- No teacher: prompt to select one.
- Loading: skeleton blocks.
- No classes: “Занятий не найдено”.
- API error: error banner with retry.
- Plan not filled: remaining cells show `—`.

### Testing

`domain/hours.test.ts` covers:

- two hours per pair, monthly rows and annual totals;
- subgroup merging and parallel class counting;
- duplicate suppression;
- July included only when it has classes;
- semester boundaries (January 31 / February 1) and “both semesters”;
- future classes included in the remaining calculator;
- combined groups counted once;
- academic-year filtering.

## 12. UI design system

### Tokens

Define in `app.css`:

```css
:root {
  --color-bg: …;
  --color-surface: …;
  --color-surface-2: …;
  --color-text: …;
  --color-text-muted: …;
  --color-border: …;
  --color-primary: …;
  --color-primary-soft: …;
  --color-danger: …;
  --color-success: …;
  --color-warning: …;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --shadow-sm: …;
  --shadow-md: …;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
}
```

Dark mode uses the same token names under `[data-theme='dark']`. No hardcoded
colors in components.

### Visual direction

- Clean, modern, “solid” UI: off-white background, white surfaces, indigo
  primary, slate text.
- Dark theme: deep slate background, elevated surfaces, accessible contrast.
- System font stack; tabular numerals for times and ordinals.
- Inline SVG icons; no emoji as structural icons.
- Subtle borders and shadows; avoid a spreadsheet look.
- Stable color per group (teacher view) or discipline (group view). Use an
  accessible palette and tinted backgrounds/left borders.
- Motion 120–180 ms; respect `prefers-reduced-motion`.

### Accessibility

- Combobox follows the ARIA combobox/listbox pattern; full keyboard support.
- Tables use semantic markup, captions, and header cells.
- Focus rings are always visible.
- Error/loading announcements use `aria-live`.
- Contrast ≥ 4.5:1 for text.
- Touch targets ≥ 44 px.
- The grid has a non-table mobile alternative.

### Responsive breakpoints

- `640px` — stacked filters; the grid scrolls horizontally.
- `900px` — tablet; horizontal table scroll.
- `1280px` — full desktop grid.

## 13. Performance and caching

- One academic-year query per client/year; cache in memory for 10 minutes.
- Cache the clients list for the session.
- Deduplicate concurrent requests.
- Ignore stale responses with request ids; use an `AbortController` timeout for
  HTTP requests.
- Ordinals are computed in memory from the selected client's academic-year
  entries; no group fetches or progressive enrichment.
- Debounce autocomplete input (150 ms); searching is purely local.
- Use `$derived` for filtering/grouping; avoid repeated scans in render.
- No `innerHTML`; Svelte handles escaping and updates.
- Skeleton placeholders match the final layout to avoid shifts.
- Preconnect to `https://app.omsktec.ru`.
- Use the SVG favicon in `public/` and reference it through the Vite base so it
  works under the Pages subpath. Do not reintroduce the old ~432 KB `.ico`.
- Keep the runtime dependency count at zero beyond Svelte.

## 14. Testing

### Unit (Vitest)

- `academicYearStart`: Aug 31 vs Sep 1; Jan–Jul mapping.
- `academicYearRange`, available years.
- Ordinals:
  - independent counters for two groups;
  - independent counters for two teachers in the same group;
  - double pair = two classes;
  - same group + discipline + slot + teacher = one class;
  - a co-taught slot counts once for each teacher;
  - another teacher's class does not shift the selected teacher's sequence;
  - reset on Sep 1;
  - classes outside the academic year ignored;
  - normalized titles;
  - missing data does not produce fake ordinals.
- Filtering/grouping for screen two.
- Hours accounting: 2 hours per pair, subgroup rows, dedupe, semester split,
  future classes included in the remaining calculator.
- Search ranking and normalization.
- URL parsing/serialization.

### Component / integration

- `src/App.test.ts` renders the full app with a mocked API:
  - selecting a group from the combobox and rendering the month grid;
  - teacher ordinals counted from the teacher's own schedule;
  - per-teacher numbering in the group view;
  - a deep link with a group filter remaining active after load;
  - API error banner;
  - month navigation.
- Month navigation and week generation (Mon–Sun).
- Table cell with multiple entries and ordinal badges.
- Discipline list with group chips and independent ordinals.
- Hours screen: monthly hours table and the remaining calculator, including plan
  persistence in `localStorage`.

The integration suite is intentionally strict about the table-client callback:
methods must be passed as arrow wrappers, not as unbound class methods.

### E2E (optional, later)

- Mock API with MSW or route interception.
- Table flow: select group → month → entries → ordinals.
- Teacher flow: select teacher → discipline → list → group filter.
- Empty/error states.

## 15. Build, deployment, and migration

### Scripts

```json
{
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "check": "svelte-check --tsconfig ./tsconfig.json",
  "test": "vitest",
  "lint": "eslint .",
  "format": "prettier --write ."
}
```

### Vite base path

The site is served at `https://kitek-projects.github.io/schedule-helper/`.
Configure:

```ts
// vite.config.ts
export default defineConfig({
  base: process.env.BASE_PATH ?? '/schedule-helper/',
})
```

Use `import.meta.env.BASE_URL` for static assets. Do not hardcode an absolute
`/images/favicon.ico` path; the legacy path 404'd on Pages because the site is
served from a subpath.

### GitHub Actions

- On push to `main`: install, `npm run check`, `npm test -- --run`,
  `npm run build`, upload `dist`, deploy to Pages.
- Permissions: `pages: write`, `id-token: write`.
- Node 22.

### Migration notes

The legacy single-file app has been replaced by the Vite + Svelte app:

1. Vite + Svelte 5 + TypeScript scaffold, base path, and Pages workflow.
2. `api/` types/client/cache and `domain/academic.ts`.
3. `domain/ordinals.ts` with unit tests.
4. App shell, theme, URL state, and client combobox.
5. Month grid with per-(group, teacher) ordinals.
6. Discipline screen with academic-year and group filters.
7. Loading/error/empty states, responsive horizontal scroll.
8. `index.html` is now the Vite entry; the old inline implementation remains in
   git history.
9. Verify the live Pages URL, favicon, deep links, and dark mode.

Acceptance criteria:

- Group and teacher clients work on the grid.
- Sunday is always shown.
- Ordinals are per `(discipline, group, teacher)` and remain stable when another
  teacher teaches the same subject to the group.
- Screen two shows all API classes in the academic year, filtered by
  discipline/group.
- Month prev/next works across the Sep 1 boundary.
- URL state and dark mode survive reloads.
- `npm run check`, tests, and build pass in CI.

## 16. ADR log

| #   | Decision                                              | Rationale                                                        |
| --- | ----------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Svelte 5 + Vite SPA, not SvelteKit                    | Static app, no SSR/routing needs; simplest deployment            |
| 2   | Plain CSS tokens, not Tailwind                        | Small bespoke UI; fewer deps; dark mode via tokens               |
| 3   | Runes instead of stores                               | Built-in Svelte 5 state model; explicit derived values           |
| 4   | Selected client's schedule is the source of truth for ordinals | Teacher view counts that teacher; group view counts each teacher separately |
| 5   | Ordinal key = `(discipline, group, teacher)`, academic year | Matches “class in order” for the selected teacher and group |
| 6   | Month grid with Mon–Sun, Sunday always                | Required UX; six-day grids hide Sunday classes                   |
| 7   | Screen two shows all API classes in the academic year | User request; filter by discipline/group instead of past-only    |
| 8   | URL state for shareable views                         | Deep links and back/forward; low implementation cost             |
| 9   | Direct client-side API calls                          | CORS works; no backend to maintain                               |
| 10  | Ordinals computed synchronously from loaded entries    | No extra group fetches; counts and badges always agree       |
| 11  | Hours = 2 × pairs, monthly rows + annual total           | Mirrors the college spreadsheet; confirmed on 45/52 cells    |
| 12  | Annual plan in `localStorage`, not the API               | No backend; the plan is a personal, browser-local annotation     |
| 13  | Semester split Sep 1 – Jan 31 / Feb 1 – Jul 31 + “both”  | Covers the academic year without gaps; “both” shows the year     |

## 17. Future work

- Custom date range instead of month-only navigation.
- Export/print of the discipline log.
- PWA/offline cache for the last viewed schedule.
- Optional “по группам” grouping in screen two.
- Visual regression tests for the table in light/dark themes.
