import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorLine } from "../admin/ProviderForms";
import { api, useErrorText, type ModelRef } from "../api";
import { useCostText, useT, type Cost } from "../i18n";

export type ReviewedPersona = {
  name: string;
  role: string;
  stake: string;
  values: string | null;
  distrusts: string | null;
  tone: string | null;
  model: ModelRef;
  /** The seat it replaces on a full Table; null when it is added. */
  replaces: number | null;
};

/**
 * "Read the Table" (docs/v1.md §7): the note, its cost and up to 2 Personas, each with a button to accept it.
 * `request` says which Table: `{ tableId }`, or the Personas being assembled. Accepting closes the review.
 */
export function TableReview({
  request,
  seats,
  onAccept,
  onReviewed,
  hint,
  closeOnAccept,
  paidHint = true,
  disabled = false,
  onBusyChange,
}: {
  request: object;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  /** Names at the Table, by seat: shown as "In place of …". */
  seats: string[];
  onAccept: (p: ReviewedPersona) => Promise<void> | void;
  onReviewed?: (id: string) => void;
  hint?: string;
  /** Close after one accept instead of keeping the other suggestion (a built-in Table: each accept is a new copy). */
  closeOnAccept?: boolean;
  /** Off where the page says it once for many Tables. */
  paidHint?: boolean;
}) {
  const t = useT();
  const errorText = useErrorText();
  const costText = useCostText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<(Cost & { note: string; personas: ReviewedPersona[] }) | null>(null);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    onBusyChange?.(true);
    setError(null);
    try {
      await job();
    } catch (err) {
      const c = err as Partial<Cost>;
      setError(errorText(err) + (typeof c.cost === "number" ? ` (${t("review.cost", { cost: costText(c as Cost) })})` : ""));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  const read = () =>
    run(async () => {
      const r = await api<Cost & { id: string; note: string; personas: ReviewedPersona[] }>("POST", "/api/suggestions/review", request);
      onReviewed?.(r.id);
      setReview(r);
    });

  const costParts = review ? t("review.cost", { cost: "\u0000" }).split("\u0000") : null;

  return (
    <div className="grid min-w-0 flex-1 basis-96 gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button variant="secondary" size="sm" disabled={busy || disabled} onClick={read}>
          {busy && !review ? t("review.reading") : t("review.read")}
        </Button>
        {paidHint && !review && <span className="text-sm text-muted-foreground">{t("review.paid")}</span>}
      </div>
      <ErrorLine text={error} />
      <div aria-live="polite">
        {review && costParts && (
          <div className="grid gap-2 rounded-panel border p-3 text-sm">
            <p className="font-medium">{review.note}</p>
            {review.personas.map((p) => (
              <div key={p.name} className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <b className="font-display">{p.name}</b> <span className="text-muted-foreground">{p.role}</span>
                  <p>{p.stake}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy || disabled}
                  aria-label={p.replaces === null ? `${t("review.add")} ${p.name}` : undefined}
                  onClick={() =>
                    run(async () => {
                      await onAccept(p);
                      setReview((r) => (closeOnAccept || !r ? null : { ...r, personas: r.personas.filter((x) => x !== p) }));
                    })
                  }
                >
                  {p.replaces === null ? t("review.add") : t("review.inPlaceOf", { name: seats[p.replaces] ?? "" })}
                </Button>
              </div>
            ))}
            {hint && review.personas.length > 0 && <p className="text-muted-foreground">{hint}</p>}
            <p className="text-xs text-muted-foreground">
              {costParts[0]}
              <span className="font-mono text-xs text-muted-foreground">{costText(review)}</span>
              {costParts[1]}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
