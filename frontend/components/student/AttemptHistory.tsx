import { Download, FileText, History } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { formatDateTime } from '@/format';
import type { SubmissionOut } from '@/lib/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

interface AttemptHistoryProps {
  attempts: SubmissionOut[];
}

export function AttemptHistory({ attempts }: AttemptHistoryProps) {
  return (
    <Card>
      <CardHeader className="flex items-center gap-2">
        <History className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="font-heading text-base font-semibold text-fg">Submission attempts</h2>
      </CardHeader>
      <CardBody className="p-5">
        {attempts.length === 0 ? (
          <p className="text-sm text-muted-fg">
            No submissions uploaded yet. Your attempt history will appear here after your first upload.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {attempts.map((attempt) => (
              <li
                key={attempt.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-fg tabular-nums">
                      <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                      Attempt #{attempt.attempt_no}
                    </span>
                    {attempt.is_latest && (
                      <span className="rounded-md bg-success px-2 py-0.5 text-xs font-medium text-success-fg">
                        Counts for marks
                      </span>
                    )}
                    {attempt.is_late && (
                      <span className="rounded-md bg-danger px-2 py-0.5 text-xs font-medium text-danger-fg tabular-nums">
                        Late ({attempt.hours_late}h)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-fg tabular-nums">
                    Submitted {formatDateTime(attempt.submitted_at)}
                  </p>
                </div>

                {attempt.file_path && (
                  <a
                    href={`${API_BASE}/submissions/${attempt.id}/file`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button type="button" variant="outline" size="sm" className="h-9">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download file
                    </Button>
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
