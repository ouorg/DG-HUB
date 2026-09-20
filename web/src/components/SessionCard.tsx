import { ClipboardText } from "./ui/clipboard-text";
import { Text } from "./ui/text";
import { useAppToast } from "../lib/toast";
import { useTranslation } from "react-i18next";

interface Props {
  targetId: string | null;
  appId: string | null;
  slotId: string | null;
  deviceName?: string | null;
  error: string | null;
}

export function SessionCard({ targetId, appId, slotId, deviceName, error }: Props) {
  const { t } = useTranslation();
  const toast = useAppToast();
  const copied = () => toast.add({ title: t("common.copied"), variant: "success" });
  return (
    <div className="flex flex-col gap-3">
      <Text variant="heading3" as="h2">
        {t("session.title")}
      </Text>
      <Field label={t("session.targetId")} value={targetId} onCopy={copied} />
      <Field label={t("session.appId")} value={appId} onCopy={copied} />
      <Field label={t("control.device")} value={deviceName ?? slotId} onCopy={copied} />
      {error ? <Text variant="error">{error}</Text> : null}
    </div>
  );
}

function Field({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string | null;
  onCopy: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Text variant="secondary" size="xs">
        {label}
      </Text>
      {value ? (
        <ClipboardText text={value} size="sm" onCopy={onCopy} />
      ) : (
        <Text variant="mono" as="code">
          —
        </Text>
      )}
    </div>
  );
}
