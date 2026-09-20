import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Text } from "../components/ui/text";
import { useAppToast } from "../lib/toast";
import { Waveform } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { WaveCard } from "../components/WaveCard";
import { useUserWaves } from "../hooks/useUserWaves";
import { PageHeader } from "../layout/PageHeader";
import { V4Channel } from "../lib/protocol";
import { useDeviceState } from "../app/DeviceProvider";
import { adminApi } from "../lib/api/admin";
import { WAVE_PRESETS } from "../lib/waves";
import { useAdminConsole as useConsole } from "../state/AdminConsoleBridge";
import { useTranslation } from "react-i18next";

export function WavesPage() {
  const { t } = useTranslation();
  const { canControl, recorder, requirePaired, pulse } = useConsole();
  const { device } = useDeviceState();
  const { waves, importFiles, remove, rename } = useUserWaves();
  const toast = useAppToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [removeId, setRemoveId] = useState<string | null>(null);

  function hold(name: string, frames: readonly string[], ch: 0 | 1) {
    if (!requirePaired()) return;
    const channel = ch === 0 ? V4Channel.A : V4Channel.B;
    const ok = pulse.start(channel, name, frames);
    if (ok) {
      recorder.markWave(name);
      if (device?.id) {
        void adminApi.logActivity(device.id, "wave", { channel: ch === 0 ? "A" : "B", wave: name });
      }
      toast.add({
        title: t("waves.holding", { channel: ch === 0 ? "A" : "B", name }),
        variant: "success",
      });
    }
  }

  function stop(ch: 0 | 1) {
    pulse.stop(ch === 0 ? "A" : "B");
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImporting(true);
    try {
      const { ok, fail } = await importFiles(files);
      if (ok && fail.length === 0) {
        toast.add({ title: t("waves.imported", { count: ok }), variant: "success" });
      } else if (ok) {
        toast.add({
          title: t("waves.importPartial", { ok, fail: fail.length }),
          description: fail.slice(0, 3).join("；"),
          variant: "warning",
        });
      } else {
        toast.add({
          title: t("waves.importFailed"),
          description: fail.slice(0, 3).join("；") || t("waves.unparsed"),
          variant: "error",
        });
      }
    } catch (e) {
      toast.add({
        title: t("waves.importFailed"),
        description: e instanceof Error ? e.message : String(e),
        variant: "error",
      });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("waves.library")}
        description={t("waves.libraryDesc")}
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".pulse,.zip,application/zip"
              multiple
              className="hidden"
              onChange={(e) => void onFiles(e.target.files)}
            />
            <Button size="sm" disabled={importing} onClick={() => fileRef.current?.click()}>
              {t("waves.import")}
            </Button>
          </>
        }
      />

      {!canControl ? (
        <div className="dg-panel px-4 py-3">
          <Text variant="secondary">{t("waves.needPair")}</Text>
        </div>
      ) : null}

      <section
        className="flex flex-col gap-3"
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          void onFiles(e.dataTransfer.files);
        }}
      >
        <Text variant="heading3" as="h2">
          {t("waves.builtin")}
        </Text>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
          {WAVE_PRESETS.map((w) => (
            <WaveCard
              key={w.id}
              name={w.name}
              hint={t("waves.loopHint")}
              canControl={canControl}
              holdingA={pulse.active.A === w.name}
              holdingB={pulse.active.B === w.name}
              onBlocked={() => requirePaired()}
              onHold={(ch) => hold(w.name, w.frames, ch)}
              onStop={stop}
            />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Text variant="heading3" as="h2">
          {t("waves.mine")}
        </Text>
        {waves.length === 0 ? (
          <EmptyState
            icon={Waveform}
            title={t("waves.noImported")}
            description={t("waves.noImportedDesc")}
            action={{ label: t("waves.import"), onClick: () => fileRef.current?.click() }}
          />
        ) : (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
            {waves.map((w) => (
              <WaveCard
                key={w.id}
                name={w.name}
                hint={t("waves.framesHint", {
                  seconds: Math.max(1, Math.round(w.durationMs / 1000)),
                  frames: w.frames.length,
                })}
                canControl={canControl}
                holdingA={pulse.active.A === w.name}
                holdingB={pulse.active.B === w.name}
                onBlocked={() => requirePaired()}
                onHold={(ch) => hold(w.name, w.frames, ch)}
                onStop={stop}
                extra={
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRenameId(w.id);
                        setRenameVal(w.name);
                      }}
                    >
                      {t("waves.rename")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRemoveId(w.id)}
                    >
                      {t("common.delete")}
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        )}
      </section>
      <Text variant="secondary" size="xs">
        {t("waves.credit")}
      </Text>

      {renameId ? (
        <Dialog.Root open onOpenChange={(o) => !o && setRenameId(null)}>
          <Dialog className="p-6">
            <Dialog.Title>{t("waves.rename")}</Dialog.Title>
            <div className="mt-4 flex flex-col gap-3">
              <Input
                label={t("waves.name")}
                value={renameVal}
                onChange={(e) => setRenameVal(e.currentTarget.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setRenameId(null)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  onClick={() => {
                    const n = renameVal.trim();
                    if (n) rename(renameId, n);
                    setRenameId(null);
                  }}
                >
                  {t("common.save")}
                </Button>
              </div>
            </div>
          </Dialog>
        </Dialog.Root>
      ) : null}

      {removeId ? (
        <Dialog.Root open onOpenChange={(o) => !o && setRemoveId(null)}>
          <Dialog className="p-6">
            <Dialog.Title>{t("waves.removeTitle")}</Dialog.Title>
            <Dialog.Description>{t("waves.removeDesc")}</Dialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRemoveId(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  remove(removeId);
                  setRemoveId(null);
                }}
              >
                {t("common.delete")}
              </Button>
            </div>
          </Dialog>
        </Dialog.Root>
      ) : null}
    </div>
  );
}
