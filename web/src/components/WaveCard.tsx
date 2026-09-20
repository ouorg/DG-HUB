import { Button } from "./ui/button";
import { Text } from "./ui/text";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface Props {
  name: string;
  hint?: string;
  canControl: boolean;
  holdingA: boolean;
  holdingB: boolean;
  onHold: (ch: 0 | 1) => void;
  onStop: (ch: 0 | 1) => void;
  onBlocked: () => void;
  extra?: ReactNode;
}

export function WaveCard({
  name,
  hint,
  canControl,
  holdingA,
  holdingB,
  onHold,
  onStop,
  onBlocked,
  extra,
}: Props) {
  const { t } = useTranslation();
  return (
    <article className="dg-panel flex flex-col gap-3 p-4">
      <Text variant="heading3" as="h2">
        {name}
      </Text>
      {hint ? (
        <Text variant="secondary" size="xs">
          {hint}
        </Text>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!canControl}
          variant={holdingA ? "primary" : "secondary"}
          onClick={() => (holdingA ? onStop(0) : onHold(0))}
          onPointerDown={() => {
            if (!canControl) onBlocked();
          }}
        >
          {holdingA ? t("waves.stopA") : t("waves.loopA")}
        </Button>
        <Button
          size="sm"
          disabled={!canControl}
          variant={holdingB ? "primary" : "secondary"}
          onClick={() => (holdingB ? onStop(1) : onHold(1))}
          onPointerDown={() => {
            if (!canControl) onBlocked();
          }}
        >
          {holdingB ? t("waves.stopB") : t("waves.loopB")}
        </Button>
        {extra}
      </div>
    </article>
  );
}
