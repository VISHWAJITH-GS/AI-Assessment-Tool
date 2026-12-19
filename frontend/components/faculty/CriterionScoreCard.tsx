'use client';

import { Flag } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/FormControls';
import { formatMarks } from '@/format';
import type { CriterionScoreOut } from '@/lib/queries/faculty';

export function CriterionScoreCard({
  score,
  onSaveFinal,
}: {
  score: CriterionScoreOut;
  onSaveFinal: (scoreId: string, finalMarks: number) => void;
}) {
  return (
    <Card>
      <CardBody className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-sm font-semibold text-fg">{score.criterion_name}</h3>
            {score.flagged && (
              <span className="inline-flex items-center gap-1 rounded-md border border-danger/30 bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger">
                <Flag className="h-3 w-3" aria-hidden="true" />
                Flagged
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-fg tabular-nums">
            {score.confidence !== null && score.confidence !== undefined && (
              <span>Confidence {score.confidence}</span>
            )}
            <span>Max {formatMarks(score.max_marks)}</span>
          </div>
        </div>

        <p className="text-sm text-muted-fg leading-relaxed">{score.reason}</p>

        {score.evidence && (
          <blockquote className="rounded-md border-l-2 border-primary bg-bg px-3 py-2 text-xs text-fg leading-relaxed">
            <span className="block font-medium text-muted-fg mb-0.5">Evidence</span>
            {score.evidence}
          </blockquote>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-border text-sm">
          <span className="text-muted-fg tabular-nums">
            AI marks: <strong className="font-medium text-fg">{formatMarks(score.ai_marks)}</strong>
          </span>
          <div className="flex items-center gap-2">
            <Label htmlFor={`score-${score.id}`} className="mb-0 text-xs">
              Final
            </Label>
            <Input
              id={`score-${score.id}`}
              type="number"
              min={0}
              max={Number(score.max_marks)}
              defaultValue={Number(score.final_marks)}
              onBlur={(e) => onSaveFinal(score.id, Number(e.target.value))}
              className="w-20 text-right tabular-nums"
            />
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
