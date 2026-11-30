import { Suspense } from "react";
import { listDevices, listUsers } from "@/modules/auth/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import { type DeviceData, type UserData, UsersScreen } from "./users-screen";

// O-13 (FR-OW-05, Figma 22:2347): users (add, PIN reset, deactivate) and
// devices (register this one, revoke).
export default function OwnerUsersPage() {
  return (
    <Suspense fallback={null}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  const session = await ownerSessionOrLogin();
  const [users, devices] = await Promise.all([
    listUsers(session),
    listDevices(session),
  ]);
  // Same JSON shapes as GET /api/owner/users and /api/owner/devices.
  return (
    <UsersScreen
      initialUsers={asJson<UserData[]>(users)}
      initialDevices={asJson<DeviceData[]>(devices)}
    />
  );
}
