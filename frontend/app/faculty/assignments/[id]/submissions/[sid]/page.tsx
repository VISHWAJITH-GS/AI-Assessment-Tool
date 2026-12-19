'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { CriterionScoreCard } from '@/components/faculty/CriterionScoreCard';
import { SubmissionMarksSummary } from '@/components/faculty/SubmissionMarksSummary';
import { Button } from '@/components/ui/Button';
import {
  useApproveSubmission,
  usePatchCriterionScore,
  usePatchSubmissionMarks,
  useSubmissionDetail,
} from '@/lib/queries/faculty';

export default function SubmissionReviewPage({
  params,
}: {
  params: Promise<{ id: string; sid: string }>;
}) {
  const { id, sid } = use(params);
  const { data: sub, isLoading, isError, error, refetch } = useSubmissionDetail(sid);
  const patchScore = usePatchCriterionScore(sid);
  const patchMarks = usePatchSubmissionMarks(sid);
  const approve = useApproveSubmission(id, sid);
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={3} />;
  if (isError || !sub) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load submission.'}
        onRetry={() => refetch()}
      />
    );
  }

  const scores = sub.evaluation?.scores ?? [];
  const markRow = sub.marks?.[0];
  const ownerLabel = sub.student_id
    ? `Student ${sub.student_id.slice(0, 8)}`
    : sub.group_id
      ? `Group ${sub.group_id.slice(0, 8)}`
      : 'Group submission';

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-fg">
        <Link href="/faculty" className="hover:text-fg">
          Assignments
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/faculty/assignments/${id}/evaluation`} className="hover:text-fg">
          Evaluation
        </Link>
        <span className="mx-2">/</span>
        <span className="text-fg">Submission</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-fg">Submission review</h1>
          <p className="mt-1 text-xs text-muted-fg">
            {ownerLabel} • Status: {sub.status} • Attempt {sub.attempt_no}
          </p>
        </div>
        <Button
          disabled={approve.isPending}
          onClick={() =>
            approve.mutate(undefined, {
              onSuccess: () => setMsg('Submission approved.'),
              onError: (e) => setMsg(e instanceof Error ? e.message : 'Failed to approve.'),
            })
          }
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Approve submission
        </Button>
      </div>

      {msg && (
        <div className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-fg">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="font-heading text-base font-semibold text-fg mb-3">
            Extracted submission text
          </h2>
          <pre className="whitespace-pre-wrap rounded-md border border-border bg-bg p-4 font-sans text-sm text-fg leading-relaxed max-h-[520px] overflow-y-auto">
            {sub.extracted_text || 'No extracted text available.'}
          </pre>
        </section>

        <section className="space-y-4">
          {scores.map((s) => (
            <CriterionScoreCard
              key={s.id}
              score={s}
              onSaveFinal={(scoreId, final_marks) =>
                patchScore.mutate({ scoreId, final_marks })
              }
            />
          ))}

          {markRow && (
            <SubmissionMarksSummary
              markRow={markRow}
              isSaving={patchMarks.isPending}
              onSaveRemarks={(remarks) =>
                patchMarks.mutate(
                  { remarks },
                  {
                    onSuccess: () => setMsg('Remarks saved.'),
                    onError: (e) =>
                      setMsg(e instanceof Error ? e.message : 'Failed to save remarks.'),
                  }
                )
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
