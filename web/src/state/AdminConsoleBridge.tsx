import { useMemo, type ReactNode } from "react";
import { useConsole, type ConsoleValue } from "./ConsoleProvider";

/** Admin-only view of the shared console: recorder is live and settings are writable. */
export interface AdminConsoleValue extends ConsoleValue {
  recorder: NonNullable<ConsoleValue["recorder"]>;
  patchSettings: NonNullable<ConsoleValue["patchSettings"]>;
}

/**
 * Narrows `useConsole()` for pages under the admin shell, where the provider is
 * always mounted with `mode="admin"`. Keeps one console implementation while
 * giving admin pages non-null `recorder` / `patchSettings`.
 */
export function useAdminConsole(): AdminConsoleValue {
  const value = useConsole();
  return useMemo(
    () => value as AdminConsoleValue,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value],
  );
}

export function AdminConsoleBridge({ children }: { children: ReactNode }) {
  useAdminConsole();
  return <>{children}</>;
}
