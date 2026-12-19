import { Award, MessageSquareText } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { dataTable } from '@/components/ui/data-table';
import { formatMarks } from '@/format';
import type { StudentResultOut } from '@/lib/types';

interface ResultTableProps {
  result: StudentResultOut;
}

export function ResultTable({ result }: ResultTableProps) {
  const total = formatMarks(Number(result.total));
  const max = formatMarks(Number(result.max));
  const penaltyPct = Number(result.late_penalty.percent);
  const showAiLabel = result.criteria.some((c) => c.ai_assisted === true);

  return (
    <div className="space-y-6">
      <Card>
        <CardBody className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-success/10 text-success">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-muted-fg">Released final score</p>
              <p className="font-heading text-2xl font-semibold text-fg tabular-nums">
                {total} / {max}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-success px-2.5 py-1 text-xs font-medium text-success-fg">
              Marks released
            </span>
            {showAiLabel && (
              <span className="rounded-md border border-border bg-bg px-2.5 py-1 text-xs font-medium text-muted-fg">
                AI-assisted evaluation
              </span>
            )}
          </div>
        </CardBody>
      </Card>

      <div className={dataTable.wrapper}>
        <table className={dataTable.table}>
          <thead className={dataTable.thead}>
            <tr>
              <th scope="col" className={dataTable.th}>Criterion</th>
              <th scope="col" className={dataTable.thNum}>Marks</th>
              <th scope="col" className={dataTable.th}>Feedback</th>
            </tr>
          </thead>
          <tbody className={dataTable.tbody}>
            {result.criteria.map((c) => (
              <tr key={c.name} className={dataTable.tr}>
                <td className={`${dataTable.td} font-medium align-top`}>
                  <span>{c.name}</span>
                  {c.ai_assisted === true && (
                    <span className="ml-2 inline-block rounded-md border border-border bg-bg px-2 py-0.5 text-xs font-normal text-muted-fg">
                      AI-assisted
                    </span>
                  )}
                </td>
                <td className={`${dataTable.tdNum} font-medium align-top`}>
                  {formatMarks(Number(c.awarded))} / {formatMarks(Number(c.max))}
                </td>
                <td className={`${dataTable.tdMuted} leading-relaxed max-w-prose`}>
                  {c.reason}
                </td>
              </tr>
            ))}

            <tr className="bg-bg/60">
              <td className={`${dataTable.td} font-medium`}>Late penalty</td>
              <td className={`${dataTable.tdNum} font-medium`}>
                {penaltyPct > 0 ? `-${formatMarks(penaltyPct)}%` : '0%'}
              </td>
              <td className={dataTable.tdMuted}>{result.late_penalty.reason}</td>
            </tr>
          </tbody>
          <tfoot className="border-t border-border bg-bg">
            <tr>
              <th scope="row" className="px-4 py-3 text-left text-sm font-semibold text-fg">
                Total
              </th>
              <td className="px-4 py-3 text-right text-sm font-semibold text-fg tabular-nums whitespace-nowrap">
                {total} / {max}
              </td>
              <td className="px-4 py-3 text-xs text-muted-fg">Final released mark</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {result.remarks && (
        <Card>
          <CardHeader className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-base font-semibold text-fg">Faculty remarks</h2>
          </CardHeader>
          <CardBody className="p-5">
            <p className="whitespace-pre-line text-sm leading-relaxed text-fg max-w-prose">
              {result.remarks}
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
