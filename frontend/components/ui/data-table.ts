export const dataTable = {
  wrapper: 'overflow-x-auto rounded-lg border border-border bg-surface',
  table: 'w-full text-left text-sm',
  thead: 'border-b border-border bg-bg text-xs font-medium text-muted-fg sticky top-0',
  th: 'px-4 py-3 font-medium whitespace-nowrap',
  thNum: 'px-4 py-3 font-medium text-right whitespace-nowrap',
  tbody: 'divide-y divide-border',
  tr: 'hover:bg-bg/60 transition-colors duration-150',
  td: 'px-4 py-3 text-sm text-fg',
  tdMuted: 'px-4 py-3 text-sm text-muted-fg',
  tdNum: 'px-4 py-3 text-sm text-fg text-right tabular-nums whitespace-nowrap',
  empty: 'px-4 py-8 text-center text-sm text-muted-fg',
} as const;
