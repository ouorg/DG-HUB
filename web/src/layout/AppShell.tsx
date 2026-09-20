import { useEffect, useState, type ReactNode } from "react";
import { Outlet, useParams } from "react-router-dom";
import { DeviceProvider } from "../app/DeviceProvider";
import { ConsoleProvider } from "../state/ConsoleProvider";
import { useAuth } from "../app/auth/AuthProvider";
import { useDevice } from "../app/DeviceProvider";
import { AppSidebar } from "./AppSidebar";
import { AppTopbar } from "./AppTopbar";

function useControllerSessionId(): string | null {
  const { me } = useAuth();
  const device = useDevice();
  return me && device?.session_id ? device.session_id : null;
}

export function AppShell() {
  const [menu, setMenu] = useState(false);
  const sessionId = useControllerSessionId();

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <DeviceProvider>
      <ConsoleProvider sessionId={sessionId}>
        <Shell menu={menu} setMenu={setMenu}>
          <Outlet />
        </Shell>
      </ConsoleProvider>
    </DeviceProvider>
  );
}

export function Shell({
  menu,
  setMenu,
  children,
}: {
  menu: boolean;
  setMenu: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="dg-shell">
      <div className="lg:hidden">
        <AppTopbar menuOpen={menu} onMenu={() => setMenu(!menu)} onCloseMenu={() => setMenu(false)} />
      </div>
      <div className="dg-frame">
        <aside className="dg-aside hidden lg:block">
          <AppSidebar />
        </aside>
        <main className="dg-main">
          <div className="dg-card p-4 sm:p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Used by pages under /devices/:deviceId to keep the console bound to the URL device. */
export function useRouteDeviceId(): string | null {
  const params = useParams();
  return params.deviceId ?? null;
}
