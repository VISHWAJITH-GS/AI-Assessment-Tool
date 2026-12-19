import Link from 'next/link';
import { Award, FileText, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { DeadlineChip } from '@/components/ui/DeadlineChip';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatMarks } from '@/format';
import type { AssignmentType, StudentAssignmentOut } from '@/lib/types';

const TYPE_LABEL: Record<AssignmentType, string> = {
  WRITTEN: 'Written assignment',
  REPORT: 'Report',
  GFORM: 'Google Form',
};

interface AssignmentCardProps {
  assignment: StudentAssignmentOut;
  subjectLabel?: string;
}

export function AssignmentCard({ assignment, subjectLabel }: AssignmentCardProps) {
  const isReleased = assignment.status === 'MARKS_RELEASED';
  const maxMarks = formatMarks(Number(assignment.max_marks));

  return (
    <Card>
      <CardBody className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-fg">
            {subjectLabel && (
              <span className="rounded-md border border-border bg-bg px-2 py-0.5 font-medium text-fg">
                {subjectLabel}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {TYPE_LABEL[assignment.type]}
            </span>
            {assignment.is_group && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-bg px-2 py-0.5 text-fg">
                <Users className="h-3 w-3" aria-hidden="true" />
                Group
              </span>
            )}
            <StatusBadge kind="assignment" status={assignment.status} />
          </div>

          <h3 className="font-heading text-base font-semibold text-fg break-words">
            {assignment.title}
          </h3>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-fg">
            <DeadlineChip iso={assignment.deadline} />
            <span className="inline-flex items-center gap-1 tabular-nums font-medium text-fg">
              <Award className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Max {maxMarks} marks
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isReleased && (
            <Link href={`/student/assignments/${assignment.id}/result`}>
              <Button variant="secondary" size="sm" className="h-9">
                View result
              </Button>
            </Link>
          )}
          <Link href={`/student/assignments/${assignment.id}`}>
            <Button variant={isReleased ? 'outline' : 'primary'} size="sm" className="h-9">
              {isReleased ? 'View details' : 'Open assignment'}
            </Button>
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}
