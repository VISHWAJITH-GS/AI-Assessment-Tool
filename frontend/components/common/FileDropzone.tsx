'use client';

import { useRef, useState } from 'react';
import { FileCheck2, RefreshCw, UploadCloud, X } from 'lucide-react';
import { FieldError } from '@/components/common/FieldError';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface FileDropzoneProps {
  accept?: string[];
  maxMb?: number;
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
  externalError?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toUpperCase() : 'FILE';
}

export function FileDropzone({
  accept = ['.pdf', '.docx'],
  maxMb = 20,
  selectedFile,
  onFileSelect,
  disabled = false,
  externalError,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const validateAndSelect = (file: File | undefined) => {
    setLocalError('');
    if (!file) return;

    const lower = file.name.toLowerCase();
    const validExt = accept.some((ext) => lower.endsWith(ext.toLowerCase()));
    if (!validExt) {
      setLocalError(`Unsupported file type. Choose a ${accept.join(' or ')} file.`);
      onFileSelect(null);
      return;
    }

    if (file.size > maxMb * 1024 * 1024) {
      setLocalError(`File exceeds the ${maxMb} MB maximum size limit.`);
      onFileSelect(null);
      return;
    }

    onFileSelect(file);
  };

  const errorMessage = externalError || localError;

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={accept.join(',')}
        disabled={disabled}
        className="sr-only"
        aria-label="Choose submission file"
        onChange={(e) => {
          validateAndSelect(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) validateAndSelect(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          'rounded-lg border border-dashed px-6 py-8 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          dragging
            ? 'border-primary bg-primary/10'
            : 'border-border bg-bg hover:border-primary/50',
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        )}
      >
        <div className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-primary">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </div>

        <p className="font-heading text-sm font-semibold text-fg">
          {dragging ? 'Drop your file to attach' : 'Drag and drop your file here'}
        </p>
        <p className="mt-1 text-xs text-muted-fg">
          Supported: PDF or DOCX · Maximum size <span className="tabular-nums">{maxMb} MB</span>
        </p>

        <div className="mt-4 flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
          >
            Choose file
          </Button>
        </div>
      </div>

      {selectedFile && (
        <div className="flex flex-col gap-3 rounded-lg border border-success/40 bg-success/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-success/10 text-success">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{selectedFile.name}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-fg">
                <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-medium text-fg">
                  {fileExtension(selectedFile.name)}
                </span>
                <span className="tabular-nums">{formatBytes(selectedFile.size)}</span>
                <span className="text-success font-medium">Ready to submit</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => {
                setLocalError('');
                onFileSelect(null);
              }}
              aria-label="Remove selected file"
              className="text-danger hover:bg-danger/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </Button>
          </div>
        </div>
      )}

      <FieldError message={errorMessage} />
    </div>
  );
}
