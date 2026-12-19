'use client';

import { useState } from 'react';
import { Copy, Plus, Search } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { dataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Label } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAdminSubjects, useCreateAdminSubject } from '@/lib/queries/admin';

export default function AdminSubjectsPage() {
  const { data, isLoading, isError, error, refetch } = useAdminSubjects();
  const createSubject = useCreateAdminSubject();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={3} />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load subjects.'}
        onRetry={() => refetch()}
      />
    );
  }

  const subjects = data?.items ?? [];
  const filtered = subjects.filter((s) => {
    const q = search.trim().toLowerCase();
    return !q || s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    createSubject.mutate(
      {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        ...(department.trim() ? { department: department.trim() } : {}),
      },
      {
        onSuccess: () => {
          setCode('');
          setName('');
          setDepartment('');
          setMsg('Subject created successfully.');
        },
        onError: (err) => setMsg(err instanceof Error ? err.message : 'Failed to create subject.'),
      }
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        description={`${subjects.length} subjects configured`}
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-fg" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subjects"
              aria-label="Search subjects"
              className="pl-9"
            />
          </div>
        }
      />

      <Card>
        <CardBody className="p-5">
          <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Label htmlFor="s-code">Code</Label>
              <Input
                id="s-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 22CS510"
              />
            </div>
            <div className="flex-1 min-w-[220px]">
              <Label htmlFor="s-name">Subject name</Label>
              <Input
                id="s-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Computer Networks"
              />
            </div>
            <div className="w-40">
              <Label htmlFor="s-dept">Department</Label>
              <Input
                id="s-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CSE"
              />
            </div>
            <Button type="submit" disabled={createSubject.isPending} size="sm" className="h-9">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add subject
            </Button>
          </form>
        </CardBody>
      </Card>

      {msg && (
        <div role="status" className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-fg">
          {msg}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState title="No subjects found" description="Create a subject above." />
      ) : (
        <div className={dataTable.wrapper}>
          <table className={dataTable.table}>
            <thead className={dataTable.thead}>
              <tr>
                <th scope="col" className={dataTable.th}>Code</th>
                <th scope="col" className={dataTable.th}>Name</th>
                <th scope="col" className={dataTable.th}>Department</th>
                <th scope="col" className={dataTable.thNum}>Reference ID</th>
              </tr>
            </thead>
            <tbody className={dataTable.tbody}>
              {filtered.map((s) => (
                <tr key={s.id} className={dataTable.tr}>
                  <td className={`${dataTable.td} font-mono`}>{s.code}</td>
                  <td className={`${dataTable.td} font-medium`}>{s.name}</td>
                  <td className={dataTable.tdMuted}>{s.department || '—'}</td>
                  <td className={dataTable.tdNum}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => navigator.clipboard?.writeText(s.id)}
                      aria-label={`Copy ID for ${s.code}`}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy ID
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
