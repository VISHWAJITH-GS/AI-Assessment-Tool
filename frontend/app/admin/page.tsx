'use client';

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { dataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAdminUsers, useCreateAdminUser } from '@/lib/queries/admin';

export default function AdminUsersPage() {
  const { data, isLoading, isError, error, refetch } = useAdminUsers();
  const createUser = useCreateAdminUser();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'STUDENT' | 'FACULTY' | 'ADMIN'>('STUDENT');
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={3} />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load users.'}
        onRetry={() => refetch()}
      />
    );
  }

  const users = data?.items ?? [];
  const filtered = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized.endsWith('@tce.edu') && !normalized.endsWith('@student.tce.edu')) {
      setMsg('Email must end with @tce.edu.');
      return;
    }
    createUser.mutate(
      {
        email: normalized,
        name: name.trim(),
        role,
        ...(password.trim() ? { password: password.trim() } : {}),
      },
      {
        onSuccess: () => {
          setEmail('');
          setName('');
          setPassword('');
          setMsg('User added successfully.');
        },
        onError: (err) => setMsg(err instanceof Error ? err.message : 'Failed to add user.'),
      }
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description={`${filtered.length} accounts shown`}
        actions={
          <div className="flex flex-wrap gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-fg" aria-hidden="true" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search users"
                aria-label="Search users"
                className="pl-9"
              />
            </div>
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="w-36"
            >
              <option value="ALL">All roles</option>
              <option value="STUDENT">Student</option>
              <option value="FACULTY">Faculty</option>
              <option value="ADMIN">Admin</option>
            </Select>
          </div>
        }
      />

      <Card>
        <CardBody className="p-5">
          <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[180px]">
              <Label htmlFor="u-name">Name</Label>
              <Input
                id="u-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <Label htmlFor="u-email">Email</Label>
              <Input
                id="u-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@tce.edu"
              />
            </div>
            <div className="w-36">
              <Label htmlFor="u-role">Role</Label>
              <Select
                id="u-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'STUDENT' | 'FACULTY' | 'ADMIN')}
              >
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </div>
            <div className="w-44">
              <Label htmlFor="u-password">Password (optional)</Label>
              <Input
                id="u-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank for SSO"
              />
            </div>
            <Button type="submit" disabled={createUser.isPending} size="sm" className="h-9">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add user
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
        <EmptyState title="No users found" description="Add a user above or clear filters." />
      ) : (
        <div className={dataTable.wrapper}>
          <table className={dataTable.table}>
            <thead className={dataTable.thead}>
              <tr>
                <th scope="col" className={dataTable.th}>Name</th>
                <th scope="col" className={dataTable.th}>Email</th>
                <th scope="col" className={dataTable.th}>Role</th>
                <th scope="col" className={dataTable.th}>Status</th>
              </tr>
            </thead>
            <tbody className={dataTable.tbody}>
              {filtered.map((u) => (
                <tr key={u.id} className={dataTable.tr}>
                  <td className={`${dataTable.td} font-medium`}>{u.name}</td>
                  <td className={dataTable.tdMuted}>{u.email}</td>
                  <td className={dataTable.td}>
                    <span className="inline-flex rounded-md border border-border bg-bg px-2 py-0.5 text-xs font-medium text-fg">
                      {u.role.charAt(0) + u.role.slice(1).toLowerCase()}
                    </span>
                  </td>
                  <td className={dataTable.td}>
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                        u.is_active ? 'bg-success text-success-fg' : 'bg-border text-fg'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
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
