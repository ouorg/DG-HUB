import { Link, Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

export function LegacyAdminRedirect() {
  const splat = useParams()["*"] ?? "";
  if (!splat || splat === "devices") return <Navigate to="/devices" replace />;
  if (splat === "settings") return <Navigate to="/settings" replace />;
  if (splat.startsWith("devices/")) return <Navigate to={`/${splat}`} replace />;
  return <Navigate to="/devices" replace />;
}

export function NeedDevice({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{t("device.needOne")}</p>
      <Link to="/admin/devices" className="mt-4 inline-block text-sm">
        {t("device.back")}
      </Link>
    </div>
  );
}
