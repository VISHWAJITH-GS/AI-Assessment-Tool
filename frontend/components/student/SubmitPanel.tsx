'use client';

import { useState } from 'react';
import { Loader2, Lock, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import { ApiError } from '@/api';
import { FileDropzone } from '@/components/common/FileDropzone';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/format';
import { useSubmitAssignment } from '@/lib/queries/student';
import type { RequiredFileSlot, SubmissionOut } from '@/lib/types';

interface SubmitPanelProps {
  assignmentId: string;
  acceptsSubmission: boolean;
  requiredFiles?: RequiredFileSlot[];
  latestAttempt?: SubmissionOut | null;
  closureReason?: string | null;
}

interface FreeFileDraft {
  id: string;
  label: string;
  file: File | null;
}

export function SubmitPanel({
  assignmentId,
  acceptsSubmission,
  requiredFiles = [],
  latestAttempt = null,
  closureReason,
}: SubmitPanelProps) {
  const [slotFiles, setSlotFiles] = useState<Record<string, File | null>>({});
  const [freeFiles, setFreeFiles] = useState<FreeFileDraft[]>([
    { id: 'slot-1', label: 'Submission File', file: null },
  ]);
  const [serverError, setServerError] = useState('');
  const [lastSuccess, setLastSuccess] = useState<SubmissionOut | null>(null);
  const [showResubmit, setShowResubmit] = useState(false);
  const submitMutation = useSubmitAssignment(assignmentId);

  const submittedAttempt = latestAttempt ?? lastSuccess;
  const hasNamedSlots = requiredFiles.length > 0;

  const readyToSubmit = hasNamedSlots
    ? requiredFiles.every((slot) => !slot.required || Boolean(slotFiles[slot.label])) &&
      requiredFiles.some((slot) => Boolean(slotFiles[slot.label]))
    : freeFiles.some((item) => Boolean(item.file));

  const resetForm = () => {
    setServerError('');
    setSlotFiles({});
    setFreeFiles([{ id: `slot-${Date.now()}`, label: 'Submission File', file: null }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readyToSubmit || !acceptsSubmission || submitMutation.isPending) return;
    setServerError('');

    const payload: { label: string; file: File }[] = hasNamedSlots
      ? requiredFiles
          .filter((slot) => Boolean(slotFiles[slot.label]))
          .map((slot) => ({ label: slot.label, file: slotFiles[slot.label] as File }))
      : freeFiles
          .filter((item) => Boolean(item.file))
          .map((item, idx) => ({
            label: item.label.trim() || `File ${idx + 1}`,
            file: item.file as File,
          }));

    try {
      const created = await submitMutation.mutateAsync(payload);
      setLastSuccess(created);
      resetForm();
      setShowResubmit(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Upload failed. Please try again.');
      }
    }
  };

  if (!acceptsSubmission) {
    return (
      <section
        aria-labelledby="submit-closed-heading"
        className="rounded-lg border border-border bg-surface p-6"
      >
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-fg" aria-hidden="true" />
          <div>
            <h2 id="submit-closed-heading" className="font-heading text-base font-semibold text-secondary">
              Submissions are closed
            </h2>
            <p className="mt-1 text-sm text-muted-fg">
              {closureReason || 'The submission window or cutoff deadline has passed.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (submittedAttempt && !showResubmit) {
    const fileCount = submittedAttempt.files?.length || (submittedAttempt.file_path ? 1 : 0);
    return (
      <section
        aria-live="polite"
        className="rounded-lg border border-border bg-surface p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-secondary">
              {fileCount > 1 ? `${fileCount} files uploaded` : 'File uploaded'}
            </h2>
            <p className="text-sm text-muted-fg tabular-nums">
              Attempt {submittedAttempt.attempt_no} submitted on{' '}
              {formatDateTime(submittedAttempt.submitted_at)}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              resetForm();
              setShowResubmit(true);
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Upload new version
          </Button>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-border bg-surface p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-semibold text-secondary">
            {submittedAttempt ? 'Upload a new version' : 'Submit assignment'}
          </h2>
          <p className="mt-1 text-sm text-muted-fg">
            {hasNamedSlots
              ? 'Upload the requested PDF or DOCX file for each labeled slot below. Latest attempt counts for marks.'
              : 'Upload one or more PDF or DOCX files (up to 20 MB each). Latest attempt counts for marks.'}
          </p>
        </div>
        {submittedAttempt && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              resetForm();
              setShowResubmit(false);
            }}
          >
            Cancel
          </Button>
        )}
      </div>

      {hasNamedSlots ? (
        <div className="space-y-4">
          {requiredFiles.map((slot) => (
            <div key={slot.label} className="space-y-2 rounded-lg border border-border bg-bg/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">{slot.label}</span>
                <span
                  className={`text-xs font-medium ${
                    slot.required ? 'text-primary' : 'text-muted-fg'
                  }`}
                >
                  {slot.required ? 'Required' : 'Optional'}
                </span>
              </div>
              <FileDropzone
                accept={['.pdf', '.docx']}
                maxMb={20}
                selectedFile={slotFiles[slot.label] ?? null}
                onFileSelect={(next) => {
                  setServerError('');
                  setSlotFiles((prev) => ({ ...prev, [slot.label]: next }));
                }}
                disabled={submitMutation.isPending}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {freeFiles.map((item, idx) => (
            <div key={item.id} className="space-y-3 rounded-lg border border-border bg-bg/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <label htmlFor={`free-label-${item.id}`} className="sr-only">
                    File {idx + 1} label
                  </label>
                  <input
                    id={`free-label-${item.id}`}
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setFreeFiles((prev) =>
                        prev.map((row) =>
                          row.id === item.id ? { ...row, label: e.target.value } : row
                        )
                      )
                    }
                    placeholder={`File ${idx + 1} label (e.g. Report File)`}
                    className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-fg"
                  />
                </div>
                {freeFiles.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.label || `File ${idx + 1}`}`}
                    onClick={() =>
                      setFreeFiles((prev) => prev.filter((row) => row.id !== item.id))
                    }
                    className="rounded-md p-1.5 text-muted-fg hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <FileDropzone
                accept={['.pdf', '.docx']}
                maxMb={20}
                selectedFile={item.file}
                onFileSelect={(next) => {
                  setServerError('');
                  setFreeFiles((prev) =>
                    prev.map((row) => (row.id === item.id ? { ...row, file: next } : row))
                  );
                }}
                disabled={submitMutation.isPending}
              />
            </div>
          ))}
          {freeFiles.length < 10 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitMutation.isPending}
              onClick={() =>
                setFreeFiles((prev) => [
                  ...prev,
                  {
                    id: `slot-${Date.now()}-${prev.length + 1}`,
                    label: `File ${prev.length + 1}`,
                    file: null,
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add another file
            </Button>
          )}
        </div>
      )}

      {serverError && (
        <p role="alert" className="text-sm font-medium text-danger">
          {serverError}
        </p>
      )}

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-fg">
          {!readyToSubmit
            ? hasNamedSlots
              ? 'Attach all required files to submit.'
              : 'Select at least one PDF or DOCX file to submit.'
            : 'Ready to upload.'}
        </p>
        <Button type="submit" disabled={!readyToSubmit || submitMutation.isPending}>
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
  );
}
