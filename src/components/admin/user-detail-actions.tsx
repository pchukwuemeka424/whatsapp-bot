"use client";

import { useRouter } from "next/navigation";
import { UserActions, type AdminUserRow } from "./user-actions";

export function UserDetailActions(props: { user: AdminUserRow; currentUserId: string; isSuperAdmin: boolean }) {
  const router = useRouter();
  return (
    <UserActions
      {...props}
      onChanged={() => router.refresh()}
      onDeleted={() => {
        router.push("/admin/users");
        router.refresh();
      }}
    />
  );
}
