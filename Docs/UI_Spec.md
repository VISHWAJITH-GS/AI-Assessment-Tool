# TCE AI Assessment Tool — UI Spec

Single visual and structural contract for admin, faculty, and student interfaces. Goal: a calm, dense, professional academic-administration system.

## Layout
- **AppShell**: One shared component for all three roles. Sticky top bar: `h-14`, `bg-surface`, `border-b border-border`. Logo mark + product name left, role navigation centre-left, theme toggle + user name + sign out right. Mobile navigation opens in a drawer. Skip link targets `#main-content`.
- **Role nav**: Faculty (`Assignments`, `New assignment`), Admin (`Users`, `Subjects`, `Audit log`), Student (`Dashboard`, enrolled subject tabs).
- **Container**: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8`. Reading-heavy pages (assignment detail, group, result): `max-w-4xl`.
- **Landing & login**: Branded header using the same `GraduationCap` logo mark, `h-14`, `bg-surface border-b border-border`, and identical type scale.

## Scale (Only Allowed Values)
- **Spacing**: `4, 8, 12, 16, 24, 32, 48` (Tailwind `1, 2, 3, 4, 6, 8, 12`). Card padding: `p-5` (compact) or `p-6` (default).
- **Radius**: `rounded-md` (inputs, buttons, badges), `rounded-lg` (cards, tables, panels), `rounded-full` (status pills and avatars only). No `rounded-xl`, `rounded-2xl`, or `rounded-3xl`.
- **Typography**:
  - Page title: `text-2xl font-semibold font-heading text-fg`
  - Section title: `text-base font-semibold font-heading text-fg`
  - Body text: `text-sm text-fg`
  - Secondary text: `text-sm text-muted-fg`
  - Caption: `text-xs text-muted-fg`
  - Large numbers: `text-2xl font-semibold font-heading text-fg tabular-nums`
  - No `text-[Npx]` or `text-[clamp()]` values anywhere.
- **Headings**: All `h1`–`h4` default to `text-fg` (never forced `text-secondary` in `globals.css`).
- **Shadows**: None by default. Borders carry structure. `shadow-sm` only on dropdowns and sticky header when scrolled.
- **Controls**: Height `h-9` for dense forms/table actions, `h-10` default. Buttons start with a verb. No `min-h-[48px]` hero-sized buttons.

## Components (`components/ui/`)
- **Button**: variants `primary`, `secondary`, `outline`, `ghost`, `danger`; sizes `sm` (`h-8`), `md` (`h-10`). All buttons and link-styled buttons use it.
- **Form controls**: `Input`, `Select`, `Textarea`, `Label` sharing `border-border`, `bg-bg`, `rounded-md`, `focus-visible:ring-2 focus-visible:ring-ring`, disabled opacity. `FieldError` displays error text with icon.
- **Card**: `Card`, `CardHeader`, `CardBody`, `CardFooter` (`rounded-lg border border-border bg-surface`). Replaces `SpotlightCard`.
- **PageHeader**: optional breadcrumb, `h1` title, optional description, optional actions.
- **Breadcrumb**: `text-sm`, chevron separators (`ChevronRight`).
- **StatTile**: compact KPI card (`label` + `tabular-nums` value).
- **DataTable**: shared classes in `components/ui/data-table.ts` for wrapper, `thead`, `th` (with `scope="col"`), `td`, row hover, right-aligned numeric columns with `tabular-nums`, and empty row.
- **StatusBadge & DeadlineChip**: tones solely from `status.ts`. Aligned to `rounded-md` / `text-xs`.
- **States**: `EmptyState`, `ErrorState`, `LoadingSkeleton` kept and aligned to scale.

## Motion
- **Allowed**: `150ms` colour/background transitions on hover/focus; drawer open/close; skeleton pulse.
- **Removed**: `TextType`, `ScrollReveal`, `SpotlightCard`, `animate-fade-up`, `animate-scale-in`, hover translate/scale, blurred decorative blobs (`blur-3xl`), scale-on-press.
- Respect `prefers-reduced-motion`.

## Colour & Voice
- `primary` (maroon): main page action and active nav item only.
- `secondary` (navy): emphasis and neutral filled buttons.
- `accent` (gold): `due soon` state and small brand detail only. Never a large fill.
- `success` / `warning` / `danger`: state only, always paired with text or icon.
- **Dark mode**: `.dark` class on `<html>` persisted in `localStorage` via shell theme toggle, guarded for SSR with an inline head script to prevent flash.
- **Copy**: Sentence case, plain, specific, neutral. No marketing taglines, no exclamation marks, no emoji. Greeting is the user's name.
- **AI label rule**: Never show AI, model, confidence, or flagged wording to students unless `show_ai_label` is true.
