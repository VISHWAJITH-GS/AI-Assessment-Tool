'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, Lock, Send } from 'lucide-react';
import { ApiError } from '@/api';
import { FileDropzone } from '@/components/common/FileDropzone';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { formatDateTime } from '@/format';
import { useSubmitAssignment } from '@/lib/queries/student';
import type { SubmissionOut } from '@/lib/types';

interface SubmitPanelProps {
  assignmentId: string;
  acceptsSubmission: boolean;
}

export function SubmitPanel({ assignmentId, acceptsSubmission }: SubmitPanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [serverError, setServerError] = useState('');
  const [lastSuccess, setLastSuccess] = useState<SubmissionOut | null>(null);
  const submitMutation = useSubmitAssignment(assignmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !acceptsSubmission || submitMutation.isPending) return;
    setServerError('');

    try {
      const created = await submitMutation.mutateAsync(file);
      setLastSuccess(created);
      setFile(null);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.');
    }
  };

  if (!acceptsSubmission) {
    return (
      <Card>
        <CardBody className="p-5 flex items-start gap-3">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-bg text-muted-fg">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-base font-semibold text-fg">Submissions are closed</h2>
            <p className="mt-1 text-sm text-muted-fg">
              The submission window or hard cutoff deadline for this assignment has passed.
            </p>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-base font-semibold text-fg">Submit assignment</h2>
        <p className="mt-0.5 text-sm text-muted-fg">
          Attach a PDF or DOCX file. Your latest attempt before the cutoff counts for marks.
        </p>
      </CardHeader>
      <CardBody>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FileDropzone
            accept={['.pdf', '.docx']}
            maxMb={20}
            selectedFile={file}
            onFileSelect={(next) => {
              setServerError('');
              setFile(next);
            }}
            disabled={submitMutation.isPending}
            externalError={serverError}
          />

          {lastSuccess && (
            <div
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-md border border-success/40 bg-success/10 px-3 py-2.5 text-sm text-success"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">Attempt #{lastSuccess.attempt_no} submitted</p>
                <p className="text-xs opacity-90 tabular-nums">
                  Recorded on {formatDateTime(lastSuccess.submitted_at)}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-fg">
              {!file ? 'Select a valid PDF or DOCX file to submit.' : 'Ready to upload.'}
            </p>
            <Button type="submit" disabled={!file || submitMutation.isPending}>
              {submitMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Submit assignment
                </>
              )}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
