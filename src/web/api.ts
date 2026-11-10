import type { PersonaView, TableView } from "../server/library.ts";
import type { Snapshot, SnapshotPersona } from "../server/session.ts";
import type { Llm, ModelRef } from "../server/llm.ts";
import { isMessageKey, useT } from "./i18n";

export type ModelsInfo = ReturnType<Llm["enabledModels"]>;
export type EnabledModel = ModelsInfo["models"][number];
export type ProvidersInfo = Awaited<ReturnType<Llm["providers"]>>;
export type CatalogModel = ReturnType<Llm["catalog"]>[number];
/** Mirrors COMPATIBLE in llm.ts (a value import would bundle pi-ai into the page). */
export const COMPATIBLE = "compatible";

export type { ModelRef };
export type Persona = PersonaView;
export type Table = TableView;

export type { Snapshot, SnapshotPersona };
export type SessionSummary = { id: string; topic: string; status: "running" | "ended" | "interrupted"; tableName: string; createdAt: string };

export type ApiError = { error: string; message?: string };

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "generic" }));
  if (!res.ok) throw data as ApiError;
  return data as T;
}

/** Turns an API error into a sentence in the UI language. */
export function useErrorText() {
  const t = useT();
  return (err: unknown) => {
    const { error = "generic", message = "" } = (err ?? {}) as Partial<ApiError>;
    const key = `error.${error}`;
    return isMessageKey(key) ? t(key, { message }) : t("error.generic");
  };
}
