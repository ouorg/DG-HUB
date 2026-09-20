import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ThemeLocaleControls } from "../../layout/ThemeLocaleControls";
import { publicApi, type PublicDeviceCard } from "../../lib/api/public";
import { StatusDot } from "../../components/StatusDot";

export function PublicHomePage() {
  const { t } = useTranslation();
  const [cards, setCards] = useState<PublicDeviceCard[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void publicApi.devices().then((d) => {
      if (!cancelled) setCards(d.devices);
    }).catch(() => {
      if (!cancelled) setCards([]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="mb-8 flex justify-end">
        <ThemeLocaleControls />
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{t("public.kicker")}</p>
      <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight">DG-HUB</h1>
      <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{t("public.blurb")}</p>
      <Link
        to="/admin/login"
        className="mt-8 inline-flex h-10 items-center rounded-[8px] bg-[var(--primary)] px-5 text-sm text-[var(--primary-fg)]"
      >
        {t("public.adminLogin")}
      </Link>

      {cards && cards.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-medium">{t("public.published")}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {cards.map((c, i) => (
              <li
                key={`${c.name}-${i}`}
                className="flex items-center justify-between rounded-[10px] border border-[var(--border)] bg-[var(--bg-muted)] px-4 py-3 text-sm"
              >
                <span className="min-w-0 truncate">{c.title || c.name}</span>
                <StatusDot online={c.status === "online"} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[var(--muted)]">{t("public.publishedHint")}</p>
        </section>
      ) : null}
    </div>
  );
}
