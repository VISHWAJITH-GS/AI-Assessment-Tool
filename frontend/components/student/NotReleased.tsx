import Link from 'next/link';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';

interface NotReleasedProps {
  assignmentId: string;
}

export function NotReleased({ assignmentId }: NotReleasedProps) {
  return (
    <Card className="border-dashed">
      <CardBody className="flex flex-col items-center justify-center py-12 text-center space-y-3">
        <div className="rounded-full border border-border bg-bg p-3 text-muted-fg">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-heading text-base font-semibold text-fg">Marks not released yet</h2>
        <p className="max-w-md text-sm text-muted-fg">
          Marks will appear after your faculty releases them.
        </p>
        <div className="pt-2">
          <Link href={`/student/assignments/${assignmentId}`}>
            <Button variant="outline">Return to assignment</Button>
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}
