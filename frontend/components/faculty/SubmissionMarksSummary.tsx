'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Label, Textarea } from '@/components/ui/FormControls';
import { formatMarks } from '@/format';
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
    <Card className="lg:sticky lg:bottom-4">
      <CardBody className="p-5 space-y-4">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-muted-fg">
            <span>Raw total</span>
            <span className="tabular-nums">{formatMarks(markRow.raw_total)}</span>
          </div>
          <div className="flex justify-between text-muted-fg">
            <span>Late penalty</span>
            <span className="tabular-nums">{formatMarks(markRow.penalty_percent)}%</span>
          </div>
          <div className="flex justify-between font-heading text-base font-semibold text-fg pt-2 border-t border-border">
            <span>Final total</span>
            <span className="tabular-nums">{formatMarks(markRow.final_total)}</span>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-border">
          <Label htmlFor="submission-remarks" className="mb-0 text-xs">
            Remarks for student
          </Label>
          <Textarea
            id="submission-remarks"
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Optional feedback shown once marks are released."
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
      </CardBody>
    </Card>
  );
}
