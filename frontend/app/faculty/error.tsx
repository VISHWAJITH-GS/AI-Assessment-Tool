'use client';

import { ErrorState } from '@/components/common/ErrorState';

export default function FacultyError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Unable to load faculty page"
      message={error.message || 'An unexpected error occurred while loading this page.'}
      onRetry={reset}
    />
  );
}

