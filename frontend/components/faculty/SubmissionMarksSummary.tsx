'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { FacultySubmissionMarkOut } from '@/lib/queries/faculty';

export function SubmissionMarksSummary({
  markRow,
  isSaving,
  onSaveRemarks,
}: {
  markRow: FacultySubmissionMarkOut;
  isSaving: boolean;
  onSaveRemarks: (remarks: string) => void;
}) {
  const [remarks, setRemarks] = useState(markRow.remarks ?? '');

  useEffect(() => {
    setRemarks(markRow.remarks ?? '');
  }, [markRow.remarks]);

  return (
    <div className="rounded-lg border border-border bg-surface p-4 text-sm space-y-3">
      <div className="space-y-1">
        <div className="flex justify-between text-muted-fg">
          <span>Raw total</span>
          <span className="tabular-nums">{markRow.raw_total}</span>
        </div>
        <div className="flex justify-between text-muted-fg">
          <span>Late penalty</span>
          <span className="tabular-nums">{markRow.penalty_percent}%</span>
        </div>
        <div className="flex justify-between font-heading font-semibold text-fg pt-1 border-t border-border">
          <span>Final total</span>
          <span className="tabular-nums">{markRow.final_total}</span>
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-border">
        <label htmlFor="submission-remarks" className="block text-xs font-medium text-fg">
          Remarks for student
        </label>
        <textarea
          id="submission-remarks"
          rows={3}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Optional feedback shown once marks are released."
          className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSaving}
          onClick={() => onSaveRemarks(remarks)}
        >
          {isSaving ? 'Saving...' : 'Save remarks'}
        </Button>
      </div>
    </div>
  );
}
