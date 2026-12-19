'use client';

import { use, useState } from 'react';
import { Check } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { CriterionScoreCard } from '@/components/faculty/CriterionScoreCard';
import { SubmissionMarksSummary } from '@/components/faculty/SubmissionMarksSummary';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  useApproveSubmission,
  usePatchCriterionScore,
  usePatchSubmissionMarks,
  useSubmissionDetail,
} from '@/lib/queries/faculty';
import type { SubmissionStatus } from '@/status';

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
      <PageHeader
        title="Submission review"
        description={`${ownerLabel} · Attempt ${sub.attempt_no}`}
        breadcrumb={[
          { label: 'Assignments', href: '/faculty' },
          { label: 'Evaluation', href: `/faculty/assignments/${id}/evaluation` },
          { label: 'Submission' },
        ]}
        actions={
          <>
            <StatusBadge kind="submission" status={sub.status as SubmissionStatus} />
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
          </>
        }
      />

      {msg && (
        <div role="status" className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-fg">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader>
            <h2 className="font-heading text-base font-semibold text-fg">
              Extracted submission text
            </h2>
          </CardHeader>
          <CardBody>
            <pre className="whitespace-pre-wrap rounded-md border border-border bg-bg p-4 font-body text-sm text-fg leading-relaxed max-h-[600px] overflow-y-auto">
              {sub.extracted_text || 'No extracted text available.'}
            </pre>
          </CardBody>
        </Card>

        <section className="space-y-4">
          {scores.map((s) => (
            <CriterionScoreCard
              key={s.id}
              score={s}
              onSaveFinal={(scoreId, final_marks) => patchScore.mutate({ scoreId, final_marks })}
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
