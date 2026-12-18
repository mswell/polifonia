import { Pixel, lastRoom } from "../rooms/Scene";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, type SessionSummary } from "../api";
import { useCostText, useLocale, useT } from "../i18n";
import { ConfirmDelete } from "../library/PersonasPage";

export function SessionsPage({ sessions, reload }: { sessions: SessionSummary[]; reload: () => void }) {
  const t = useT();
  const cost = useCostText();
  const locale = useLocale();
  const [deleting, setDeleting] = useState<string>();
  return (
    <section className="mx-auto grid max-w-[880px] grid-cols-1 gap-4 py-4">
      <p className="room-kicker">{t("room.history")}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">{t("sessions.title")}</h1>
        <Button asChild>
          <a href="#">{t("sessions.new")}</a>
        </Button>
      </div>
      {!sessions.length && <p className="text-muted-foreground">{t("sessions.empty")}</p>}
      {sessions.map((session) => {
        const room = lastRoom(session.id, session.room);
        return (
          <article key={session.id} className="grid grid-cols-1 gap-3 rounded-panel border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Pixel icon={room} />
              {t(`room.${room}`)}
            </div>
            <h2 className="font-display text-xl font-bold">{session.topic}</h2>
            <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {session.tableName} · {new Date(session.createdAt).toLocaleDateString(locale)}
              </span>
              <span className="font-mono text-xs">{cost(session)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              {session.status !== "running" && (
                <Button variant="ghost" className="text-destructive" onClick={() => setDeleting(session.id)}>
                  {t("action.delete")}
                </Button>
              )}
              <Button asChild>
                <a href={`#session/${session.id}`}>{t("sessions.open")}</a>
              </Button>
            </div>
            {deleting === session.id && (
              <ConfirmDelete
                ask={t("session.deleteAsk")}
                confirmLabel={t("session.delete")}
                onCancel={() => setDeleting(undefined)}
                onConfirm={async () => {
                  await api("DELETE", `/api/sessions/${session.id}`);
                  setDeleting(undefined);
                  reload();
                }}
              />
            )}
          </article>
        );
      })}
    </section>
  );
}
