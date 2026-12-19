'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Send } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { useReleaseMarks, useReleaseSummary } from '@/lib/queries/faculty';

export default function ReleaseMarksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: summary, isLoading, isError, error, refetch } = useReleaseSummary(id);
  const release = useReleaseMarks(id);
  const [released, setReleased] = useState(false);

  if (isLoading) return <CardSkeletonList count={2} />;
  if (isError || !summary) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load release summary.'}
        onRetry={() => refetch()}
      />
    );
  }

  const total = summary.total ?? 0;
  const reviewed = summary.reviewed ?? 0;
  const unreviewed = summary.unreviewed ?? 0;
  const flagged = summary.flagged ?? 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Release marks"
        description="Confirm all submissions are reviewed before publishing results to students."
        breadcrumb={[
          { label: 'Assignments', href: '/faculty' },
          { label: 'Assignment', href: `/faculty/assignments/${id}` },
          { label: 'Release marks' },
        ]}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total submissions" value={total} />
        <StatTile label="Reviewed" value={reviewed} tone="success" />
        <StatTile label="Unreviewed" value={unreviewed} tone={unreviewed > 0 ? 'warning' : 'default'} />
        <StatTile label="Flagged" value={flagged} tone={flagged > 0 ? 'danger' : 'default'} />
      </div>

      {unreviewed > 0 && !released && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-fg"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning mt-0.5" aria-hidden="true" />
          <p>{unreviewed} submissions are not yet reviewed. Approve all submissions before releasing marks.</p>
        </div>
      )}

      {released ? (
        <Card>
          <CardBody className="space-y-3">
            <p className="text-sm font-medium text-fg">Marks released to students.</p>
            <Link href={`/faculty/assignments/${id}`}>
              <Button variant="outline">Back to assignment</Button>
            </Link>
          </CardBody>
        </Card>
      ) : (
        <Button
          disabled={release.isPending || unreviewed > 0}
          onClick={() => release.mutate(undefined, { onSuccess: () => setReleased(true) })}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Release marks to students
        </Button>
      )}
    </div>
  );
}
