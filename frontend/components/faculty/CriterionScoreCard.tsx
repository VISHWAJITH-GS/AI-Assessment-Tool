'use client';

import { Flag } from 'lucide-react';
import type { CriterionScoreOut } from '@/lib/queries/faculty';

export function CriterionScoreCard({
  score,
  onSaveFinal,
}: {
  score: CriterionScoreOut;
  onSaveFinal: (scoreId: string, finalMarks: number) => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-sm text-fg">{score.criterion_name}</h3>
          {score.flagged && (
            <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-xs font-medium text-danger">
              <Flag className="h-3 w-3" aria-hidden="true" />
              Flagged
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-fg">
          {score.confidence !== null && score.confidence !== undefined && (
            <span>Confidence: {score.confidence}</span>
          )}
          <span>Max {score.max_marks}</span>
        </div>
      </div>

      <p className="text-xs text-muted-fg">{score.reason}</p>

      {score.evidence && (
        <blockquote className="rounded-md border-l-2 border-primary bg-bg px-3 py-2 text-xs text-fg">
          <span className="block font-medium text-muted-fg mb-0.5">Evidence</span>
          {score.evidence}
        </blockquote>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
        <span className="text-muted-fg">
          AI marks: <strong className="text-fg">{score.ai_marks}</strong>
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor={`score-${score.id}`} className="font-medium text-fg">
            Final
          </label>
          <input
            id={`score-${score.id}`}
            type="number"
            min={0}
            max={Number(score.max_marks)}
            defaultValue={Number(score.final_marks)}
            onBlur={(e) => onSaveFinal(score.id, Number(e.target.value))}
            className="w-20 rounded-md border border-border bg-bg px-2.5 py-1 text-sm text-fg"
          />
        </div>
      </div>
    </div>
  );
}
