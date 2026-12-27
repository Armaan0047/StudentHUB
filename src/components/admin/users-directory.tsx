"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Edit3,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  bulkAssignStudentSection,
  updateUserProfile,
} from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorState,
  SuccessState,
} from "@/components/ui/state-feedback";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/roles";
import type {
  AdminSectionItem,
  AdminUserItem,
} from "@/lib/queries/admin-helpers";

export interface UsersDirectoryProps {
  users: AdminUserItem[];
  sections: AdminSectionItem[];
  currentAdminId: string;
}

const roleBadgeVariant: Record<AppRole, "default" | "accent" | "success"> = {
  student: "default",
  teacher: "accent",
  admin: "success",
};

export function UsersDirectory({
  users,
  sections,
  currentAdminId,
}: UsersDirectoryProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<"all" | AppRole>("all");
  const [sectionFilter, setSectionFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "active" | "inactive"
  >("all");

  // Bulk student selection state
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(
    [],
  );
  const [bulkSectionId, setBulkSectionId] = React.useState<string>("");
  const [bulkBusy, setBulkBusy] = React.useState(false);

  // Inline / panel editing state
  const [editingUser, setEditingUser] = React.useState<AdminUserItem | null>(
    null,
  );
  const [editRole, setEditRole] = React.useState<AppRole>("student");
  const [editSectionId, setEditSectionId] = React.useState<string>("");
  const [editRollNumber, setEditRollNumber] = React.useState<string>("");
  const [editDepartment, setEditDepartment] = React.useState<string>("");
  const [editIsActive, setEditIsActive] = React.useState<boolean>(true);
  const [saveBusy, setSaveBusy] = React.useState(false);

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.isActive) return false;
      if (statusFilter === "inactive" && u.isActive) return false;
      if (sectionFilter === "unassigned") {
        if (u.role !== "student" || u.sectionId !== null) return false;
      } else if (sectionFilter !== "all" && u.sectionId !== sectionFilter) {
        return false;
      }
      if (q.length > 0) {
        const matchesName = u.fullName.toLowerCase().includes(q);
        const matchesEmail = u.email.toLowerCase().includes(q);
        const matchesRoll = (u.rollNumber ?? "").toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesRoll) return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter, sectionFilter, statusFilter]);

  const visibleStudents = React.useMemo(
    () => filteredUsers.filter((u) => u.role === "student"),
    [filteredUsers],
  );

  const allVisibleStudentsSelected =
    visibleStudents.length > 0 &&
    visibleStudents.every((s) => selectedStudentIds.includes(s.id));

  function toggleStudentSelection(studentId: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  }

  function toggleAllVisibleStudents() {
    if (allVisibleStudentsSelected) {
      const visibleSet = new Set(visibleStudents.map((s) => s.id));
      setSelectedStudentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedStudentIds,
        ...visibleStudents.map((s) => s.id),
      ]);
      setSelectedStudentIds(Array.from(merged));
    }
  }

  function openEditUser(user: AdminUserItem) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingUser(user);
    setEditRole(user.role);
    setEditSectionId(user.sectionId ?? "");
    setEditRollNumber(user.rollNumber ?? "");
    setEditDepartment(user.department);
    setEditIsActive(user.isActive);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaveBusy(true);

    const res = await updateUserProfile({
      userId: editingUser.id,
      role: editRole,
      sectionId: editRole === "student" ? editSectionId || null : null,
      rollNumber: editRollNumber.trim() || null,
      department: editDepartment,
      isActive: editIsActive,
    });

    setSaveBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to update user profile.");
      return;
    }

    setSuccessMsg(`Updated profile for ${editingUser.fullName}.`);
    setEditingUser(null);
    router.refresh();
  }

  async function handleBulkAssign() {
    if (selectedStudentIds.length === 0) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBulkBusy(true);

    const targetSectionId =
      bulkSectionId === "__unassign__" ? null : bulkSectionId || null;

    const res = await bulkAssignStudentSection({
      studentIds: selectedStudentIds,
      sectionId: targetSectionId,
    });

    setBulkBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Bulk section assignment failed.");
      return;
    }

    setSuccessMsg(
      `Updated section assignment for ${res.data?.updatedCount ?? selectedStudentIds.length} student(s).`,
    );
    setSelectedStudentIds([]);
    router.refresh();
  }

  const isEditingSelf = editingUser?.id === currentAdminId;

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-3 py-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search users by name, email, or roll number"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, @poornima.org email, or roll no..."
              className="h-9 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-xs text-ink focus:border-navy focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter users by role"
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as "all" | AppRole)
            }
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Roles ({users.length})</option>
            <option value="student">Students</option>
            <option value="teacher">Faculty / Teachers</option>
            <option value="admin">Administrators</option>
          </select>

          <select
            aria-label="Filter users by section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Sections</option>
            <option value="unassigned">Unassigned Students</option>
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.displayName} ({sec.semesterName})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter users by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "all" | "active" | "inactive",
              )
            }
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </CardContent>
      </Card>

      {errorMsg ? (
        <ErrorState title="Could not update user directory" description={errorMsg} />
      ) : null}
      {successMsg ? (
        <SuccessState title="Directory updated" description={successMsg} />
      ) : null}

      {/* Bulk Student Section Assignment Bar */}
      {selectedStudentIds.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-navy/25 bg-navy-soft/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>
              {selectedStudentIds.length}{" "}
              {selectedStudentIds.length === 1 ? "student" : "students"} selected
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Target section for bulk assignment"
              value={bulkSectionId}
              onChange={(e) => setBulkSectionId(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink focus:border-navy focus:outline-none"
            >
              <option value="">Select target section...</option>
              <option value="__unassign__">Remove section assignment</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.displayName} — {sec.semesterName}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!bulkSectionId}
              isLoading={bulkBusy}
              onClick={handleBulkAssign}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Apply Section
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedStudentIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      {/* Edit User Panel */}
      {editingUser ? (
        <Card className="border-navy/30">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Edit User — {editingUser.fullName}</CardTitle>
                {isEditingSelf ? (
                  <Badge variant="success">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Current Admin — Protected
                  </Badge>
                ) : null}
              </div>
              <CardDescription>{editingUser.email}</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Close user editor"
              onClick={() => setEditingUser(null)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardHeader>
          <CardContent>
            {isEditingSelf ? (
              <p className="mb-4 rounded-xl border border-success/25 bg-success-soft/60 px-3.5 py-2.5 text-xs text-ink">
                Self-lockout protection is active on your own administrator
                account. Role demotion and account deactivation are disabled.
              </p>
            ) : null}

            <form
              onSubmit={handleSaveUser}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <label
                  htmlFor="edit-user-role"
                  className="block text-xs font-semibold text-ink"
                >
                  Role
                </label>
                <select
                  id="edit-user-role"
                  value={editRole}
                  disabled={isEditingSelf}
                  onChange={(e) => {
                    const nextRole = e.target.value as AppRole;
                    setEditRole(nextRole);
                    if (nextRole !== "student") {
                      setEditSectionId("");
                    }
                  }}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none disabled:opacity-60"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Faculty / Teacher</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-user-section"
                  className="block text-xs font-semibold text-ink"
                >
                  Assigned Section (Students Only)
                </label>
                <select
                  id="edit-user-section"
                  value={editRole === "student" ? editSectionId : ""}
                  disabled={editRole !== "student"}
                  onChange={(e) => setEditSectionId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.displayName} ({sec.semesterName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-user-roll"
                  className="block text-xs font-semibold text-ink"
                >
                  Roll Number
                </label>
                <input
                  id="edit-user-roll"
                  type="text"
                  value={editRollNumber}
                  onChange={(e) => setEditRollNumber(e.target.value)}
                  placeholder="PIET24CS001"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-user-dept"
                  className="block text-xs font-semibold text-ink"
                >
                  Department
                </label>
                <input
                  id="edit-user-dept"
                  type="text"
                  required
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
                />
              </div>

              <div className="flex items-center sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-ink cursor-pointer">
                  <input
                    id="edit-user-active"
                    type="checkbox"
                    checked={editIsActive}
                    disabled={isEditingSelf}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-navy disabled:opacity-60"
                  />
                  Active institutional account
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" isLoading={saveBusy}>
                  Save Profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Directory Table */}
      {filteredUsers.length === 0 ? (
        <EmptyState
          title="No matching institutional accounts"
          description="Try broadening your search query or clearing role and section filters."
        />
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/70 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="w-10 px-4 py-3">
                    {visibleStudents.length > 0 ? (
                      <input
                        type="checkbox"
                        aria-label="Select all visible students"
                        checked={allVisibleStudentsSelected}
                        onChange={toggleAllVisibleStudents}
                        className="h-4 w-4 rounded border-border accent-navy"
                      />
                    ) : null}
                  </th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Roll No / Dept</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  const isStudent = u.role === "student";
                  const isSelected = selectedStudentIds.includes(u.id);

                  return (
                    <tr key={u.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3">
                        {isStudent ? (
                          <input
                            type="checkbox"
                            aria-label={`Select ${u.fullName}`}
                            checked={isSelected}
                            onChange={() => toggleStudentSelection(u.id)}
                            className="h-4 w-4 rounded border-border accent-navy"
                          />
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">
                            {u.fullName}
                          </span>
                          {isSelf ? (
                            <Badge variant="success">
                              <ShieldCheck
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              You (Protected)
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={roleBadgeVariant[u.role]}>
                          {ROLE_LABELS[u.role]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs text-ink">
                          {u.rollNumber ?? "—"}
                        </p>
                        <p className="text-xs text-muted">{u.department}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.role === "student" ? (
                          u.sectionDisplayName ? (
                            <span className="font-medium text-ink">
                              {u.sectionDisplayName}
                            </span>
                          ) : (
                            <Badge variant="warning">Unassigned</Badge>
                          )
                        ) : u.role === "teacher" ? (
                          <span className="text-muted">
                            {u.mappingCount}{" "}
                            {u.mappingCount === 1 ? "mapping" : "mappings"}
                          </span>
                        ) : (
                          <span className="text-muted">Institution-wide</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.isActive ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="danger">Inactive</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditUser(u)}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
