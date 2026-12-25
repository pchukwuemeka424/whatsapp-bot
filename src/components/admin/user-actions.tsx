"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FilterSelect } from "@/components/filter-select";
import { Switch } from "@/components/ui/switch";
import { apiFetch, errorMessage } from "@/lib/client/api";

export interface AdminUserRow {
  id: string;
  username: string;
  role: string;
  isActive: boolean;
}

/** Active toggle, role picker and delete button for one user, enforcing the same rules as the API. */
export function UserActions({
  user,
  currentUserId,
  isSuperAdmin,
  onChanged,
  onDeleted,
}: {
  user: AdminUserRow;
  currentUserId: string;
  isSuperAdmin: boolean;
  onChanged?: () => void;
  onDeleted?: () => void;
}) {
  const [state, setState] = useState({ isActive: user.isActive, role: user.role });
  const self = user.id === currentUserId;
  const locked = self || (user.role === "super_admin" && !isSuperAdmin);

  async function update(patch: Partial<typeof state>) {
    const previous = state;
    setState({ ...state, ...patch });
    try {
      await apiFetch(`/api/admin/users/${user.id}`, { method: "PATCH", body: patch });
      toast.success("User updated");
      onChanged?.();
    } catch (error) {
      setState(previous);
      toast.error(errorMessage(error));
    }
  }

  async function remove() {
    try {
      await apiFetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      toast.success("User deleted");
      onDeleted?.();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <Switch checked={state.isActive} disabled={locked} onCheckedChange={(checked) => update({ isActive: checked })} />
        {state.isActive ? "Active" : "Inactive"}
      </label>
      <FilterSelect
        value={state.role}
        onChange={(value) => value && update({ role: value })}
        placeholder="Role"
        allowEmpty={false}
        disabled={locked || !isSuperAdmin}
        aria-label="Role"
        options={[
          { value: "user", label: "User" },
          { value: "admin", label: "Admin" },
          { value: "super_admin", label: "Super admin" },
        ]}
      />
      {isSuperAdmin && !self && (
        <ConfirmButton
          variant="ghost"
          size="icon-sm"
          aria-label="Delete user"
          title={`Delete ${user.username}?`}
          description="The account and all of its devices, blocklists, words and logs will be permanently deleted."
          confirmLabel="Delete user"
          onConfirm={remove}
        >
          <Trash2 />
        </ConfirmButton>
      )}
    </div>
  );
}
