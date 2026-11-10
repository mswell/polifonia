import type { EnabledModel, ModelRef } from "../api";
import { useT } from "../i18n";

const key = (r: ModelRef) => `${r.provider}/${r.model}`;
const keyOf = (m: EnabledModel) => key({ provider: m.provider, model: m.id });

/** Only enabled models: readable name, vendor and $/$$/$$$ or "local". The technical id sits under "details". */
export function ModelSelect(props: { id: string; label: string; value: ModelRef | null; models: EnabledModel[]; onChange: (ref: ModelRef) => void }) {
  const t = useT();
  const { value, models } = props;
  const current = value && models.find((m) => keyOf(m) === key(value));
  const price = (m: EnabledModel) =>
    m.local ? t("model.local") : m.costUnknown ? t("model.costUnknown") : (m.priceTier ?? t("model.free"));

  return (
    <div className="grid gap-1.5">
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.label}
      </label>
      <select
        id={props.id}
        value={value ? key(value) : ""}
        onChange={(e) => {
          const m = models.find((x) => keyOf(x) === e.target.value);
          if (m) props.onChange({ provider: m.provider, model: m.id });
        }}
        className="h-9 rounded-md border bg-transparent px-2 text-sm"
      >
        {value && !current && (
          <option value={key(value)} disabled>
            {value.model} · {t("model.unavailable")}
          </option>
        )}
        {models.map((m) => (
          <option key={keyOf(m)} value={keyOf(m)}>
            {m.name} · {m.vendor} · {price(m)}
          </option>
        ))}
      </select>
      {value && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t("model.details")}</summary>
          <span className="font-mono">{key(value)}</span>
        </details>
      )}
    </div>
  );
}
