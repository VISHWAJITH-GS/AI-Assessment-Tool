'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Crown, Loader2, Lock, Trash2, UserPlus, Users } from 'lucide-react';
import { ApiError } from '@/api';
import { FieldError } from '@/components/common/FieldError';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/FormControls';
import { useMe } from '@/lib/queries/auth';
import {
  useAddGroupMember,
  useCreateGroup,
  useRemoveGroupMember,
} from '@/lib/queries/student';
import {
  addGroupMemberSchema,
  createGroupSchema,
  type AddGroupMemberFormValues,
  type CreateGroupFormValues,
} from '@/lib/schemas/student';
import type { GroupOut } from '@/lib/types';

interface GroupManagerProps {
  assignmentId: string;
  maxGroupSize: number | null;
  locked: boolean;
  knownGroupId?: string | null;
  attemptsCount?: number;
}

export function GroupManager({
  assignmentId,
  maxGroupSize,
  locked,
  knownGroupId,
  attemptsCount = 0,
}: GroupManagerProps) {
  const { data: me } = useMe();
  const storageKey = `tce-group-${assignmentId}`;
  const [group, setGroup] = useState<GroupOut | null>(null);
  const [memberEmails, setMemberEmails] = useState<Record<string, string>>({});
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = window.sessionStorage.getItem(storageKey);
    if (raw) {
      try {
        setGroup(JSON.parse(raw) as GroupOut);
      } catch {
        // Ignore malformed local cache
      }
    }
  }, [storageKey]);

  const saveGroupCache = (next: GroupOut | null) => {
    setGroup(next);
    if (typeof window === 'undefined') return;
    if (next) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
    } else {
      window.sessionStorage.removeItem(storageKey);
    }
  };

  const activeGroupId = group?.id ?? knownGroupId ?? '';
  const createGroup = useCreateGroup(assignmentId);
  const addMember = useAddGroupMember(assignmentId, activeGroupId);
  const removeMember = useRemoveGroupMember(assignmentId, activeGroupId);

  const createForm = useForm<CreateGroupFormValues>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: { name: '' },
  });

  const memberForm = useForm<AddGroupMemberFormValues>({
    resolver: zodResolver(addGroupMemberSchema),
    defaultValues: { email: '' },
  });

  const handleCreateGroup = async (values: CreateGroupFormValues) => {
    setActionError('');
    setStatusNote('');
    try {
      const created = await createGroup.mutateAsync({ name: values.name });
      saveGroupCache(created);
      if (me) setMemberEmails((prev) => ({ ...prev, [me.id]: me.email }));
      setStatusNote(`Group "${created.name}" created.`);
      createForm.reset();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to create group.');
    }
  };

  const handleAddMember = async (values: AddGroupMemberFormValues) => {
    if (!activeGroupId) return;
    setActionError('');
    setStatusNote('');
    try {
      const added = await addMember.mutateAsync({ email: values.email });
      setMemberEmails((prev) => ({ ...prev, [added.student_id]: values.email }));
      if (group) saveGroupCache({ ...group, members: [...group.members, added] });
      setStatusNote(`Added ${values.email} to the group.`);
      memberForm.reset();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to add member.');
    }
  };

  const handleRemoveMember = async (studentId: string) => {
    if (!activeGroupId) return;
    setActionError('');
    setStatusNote('');
    try {
      await removeMember.mutateAsync(studentId);
      setConfirmRemoveId(null);
      if (me && studentId === me.id) {
        saveGroupCache(null);
        setStatusNote('You left the group.');
      } else if (group) {
        saveGroupCache({
          ...group,
          members: group.members.filter((m) => m.student_id !== studentId),
        });
        setStatusNote('Member removed from group.');
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to update group.');
    }
  };

  return (
    <div className="space-y-6">
      {locked && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-fg"
        >
          <Lock className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>Group changes are locked after the assignment deadline.</span>
        </div>
      )}

      {statusNote && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusNote}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {actionError}
        </div>
      )}

      {!activeGroupId ? (
        <Card>
          <CardHeader>
            <h2 className="font-heading text-base font-semibold text-fg">Create a group</h2>
            <p className="mt-0.5 text-sm text-muted-fg">
              Create a new group or ask a classmate to add your @tce.edu email.
              {maxGroupSize ? ` Maximum ${maxGroupSize} members.` : ''}
            </p>
          </CardHeader>
          <CardBody>
            <form onSubmit={createForm.handleSubmit(handleCreateGroup)} className="space-y-4">
              <div>
                <Label htmlFor="group-name">Group name</Label>
                <Input
                  id="group-name"
                  type="text"
                  disabled={locked}
                  aria-describedby={createForm.formState.errors.name ? 'group-name-err' : undefined}
                  {...createForm.register('name')}
                  placeholder="Team Alpha"
                />
                <FieldError id="group-name-err" message={createForm.formState.errors.name?.message} />
              </div>

              <Button type="submit" disabled={locked || createGroup.isPending}>
                {createGroup.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Creating...
                  </>
                ) : (
                  'Create group'
                )}
              </Button>
            </form>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-semibold text-fg">
                    {group?.name ?? 'Active group'}
                  </h2>
                  <p className="text-xs text-muted-fg tabular-nums">
                    {group
                      ? `${group.members.length}${maxGroupSize ? ` of ${maxGroupSize}` : ''} members`
                      : maxGroupSize
                        ? `Max ${maxGroupSize} members`
                        : 'Active group'}
                    {attemptsCount > 0 ? ` · ${attemptsCount} shared submission${attemptsCount === 1 ? '' : 's'}` : ''}
                  </p>
                </div>
              </div>

              {me && !locked && (
                confirmRemoveId === me.id ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={removeMember.isPending}
                      onClick={() => handleRemoveMember(me.id)}
                    >
                      Confirm leave
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmRemoveId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={removeMember.isPending}
                    onClick={() => setConfirmRemoveId(me.id)}
                  >
                    Leave group
                  </Button>
                )
              )}
            </CardHeader>
            <CardBody className="p-5">
              {group && group.members.length > 0 ? (
                <ul className="divide-y divide-border rounded-md border border-border bg-bg px-4">
                  {group.members.map((m) => {
                    const isSelf = me?.id === m.student_id;
                    const isCreator = m.student_id === group.created_by;
                    const label = isSelf
                      ? `${me.name} (${me.email})`
                      : memberEmails[m.student_id] ?? `Student ${m.student_id.slice(0, 8)}`;

                    return (
                      <li
                        key={m.student_id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-fg">{label}</span>
                          {isCreator ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              Creator
                            </span>
                          ) : (
                            <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-muted-fg">
                              Member
                            </span>
                          )}
                        </div>

                        {!locked && (isSelf || me?.id === group.created_by) && (
                          confirmRemoveId === m.student_id ? (
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                disabled={removeMember.isPending}
                                onClick={() => handleRemoveMember(m.student_id)}
                              >
                                Confirm remove
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmRemoveId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmRemoveId(m.student_id)}
                              disabled={removeMember.isPending}
                              aria-label={`Remove ${label}`}
                              className="text-danger hover:bg-danger/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Remove
                            </Button>
                          )
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-fg">
                  Your group is active. Any group member can upload submissions, and all members
                  share the latest attempt.
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-heading text-base font-semibold text-fg">Add group member</h3>
            </CardHeader>
            <CardBody>
              <form onSubmit={memberForm.handleSubmit(handleAddMember)} className="space-y-4">
                <div>
                  <Label htmlFor="member-email">Classmate @tce.edu email</Label>
                  <Input
                    id="member-email"
                    type="email"
                    disabled={locked}
                    aria-describedby={memberForm.formState.errors.email ? 'member-email-err' : undefined}
                    {...memberForm.register('email')}
                    placeholder="student2@tce.edu"
                  />
                  <FieldError
                    id="member-email-err"
                    message={memberForm.formState.errors.email?.message}
                  />
                </div>

                <Button type="submit" disabled={locked || addMember.isPending}>
                  {addMember.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Adding...
                    </>
                  ) : (
                    'Add member'
                  )}
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
