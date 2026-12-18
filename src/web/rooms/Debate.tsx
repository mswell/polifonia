import { ChevronDown, ChevronUp, Maximize2, RotateCcw } from "lucide-react";
import { CloseModal, Modal } from "@/components/ui/dialog";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Room } from "../../rooms";
import type { SessionState } from "../session/SessionPage";
import { useT } from "../i18n";
import { md } from "../lib/markdown";
import { Playback } from "./Playback";
import { RoomTabs, Scene } from "./Scene";

// Playback only consumes recorded turns. It never starts, stops or reissues model calls.
export function Debate({
  state,
  room,
  onRoom,
  onFinish,
  renderBar,
}: {
  state: SessionState;
  room: Room;
  onRoom: (room: Room) => void;
  onFinish: () => void;
  renderBar: (controls: ReactNode) => ReactNode;
}) {
  const t = useT();
  const reader = useRef<HTMLQuoteElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = document.getElementById("debate-topic");
    if (!el || expanded) return;
    const measure = () => {
      const height = parseFloat(getComputedStyle(el).lineHeight);
      setOverflow(el.scrollHeight > height + 3);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [expanded, state.topic]);
  const [index, setIndex] = useState(0);
  const turns = state.rounds.flatMap((r) => r.turns);
  const turn = turns[index];
  // Keep an expanded turn readable while playback continues behind the dialog.
  const [reading, setReading] = useState<typeof turn>();
  const fullTurn = reading ?? turn;
  const round = state.rounds.find((r) => r.round === turn?.round) ?? state.rounds.at(-1);
  const people = state.personas;
  const fullRole = people.find((p) => p.id === fullTurn?.personaId)?.role;
  const seat = people.findIndex((p) => p.id === turn?.personaId);
  // The room may be replaying an older round while the next one is already running.
  const live = !state.ended && !state.synthesis && !state.generating && !state.connectionError ? state.rounds.at(-1) : undefined;
  const thinking = people.flatMap((p, i) =>
    live && !live.notes &&
    !live.turns.some((x) => x.personaId === p.id) &&
    !live.failed.some((x) => x.personaId === p.id)
      ? [i]
      : [],
  );
  const pending = live === round ? thinking : [];
  const readySeats = people.flatMap((p, i) => round?.turns.some(x => x.personaId === p.id) ? [i] : []);
  const lit = people.flatMap((p, i) =>
    turns.slice(0, index + 1).some((x) => x.personaId === p.id && x.round === round?.round) ? [i] : [],
  );
  const next = turns[index + 1];
  const nextRound = turns.findIndex((x) => x.round > (round?.round ?? 0));
  const previousRound = turns.findIndex((x) => x.round === (round?.round ?? 0) - 1);
  const finished = !!state.ended && !next;
  const duration = turn && (next || state.synthesis) ? Math.max(6200, turn.text.length * 40) : undefined;
  const select = (i: number) => {
    const target = turns.findIndex((x) => x.round === round?.round && x.personaId === people[i].id);
    if (target !== -1) setIndex(target);
  };
  return (
    <section className="debate">
      <div className="room-head">
        <div className="min-w-0 flex-1 basis-96">
          <p className="room-kicker">
            {round
              ? t(state.ended ? "room.recordedRound" : "session.roundOf", {
                  round: String(round.round),
                  max: String(state.ended ? state.rounds.length : state.maxRounds),
                })
              : t("session.now")}
          </p>
          <h1 className={expanded ? "" : "line-clamp-1"} id="debate-topic">
            {state.topic}
          </h1>
        </div>
        {(overflow || expanded) && (
          <button
            aria-controls="debate-topic"
            aria-expanded={expanded}
            className="topic-toggle"
            onClick={() => setExpanded((e) => !e)}
          >
            <span className="sr-only">{t(expanded ? "room.collapse" : "room.expand")}</span>
            {expanded ? <ChevronUp /> : <ChevronDown />}
          </button>
        )}
        <RoomTabs room={room} onChange={onRoom} />
      </div>
      <div className="room-stage">
        <Scene
          key={room}
          room={room}
          active={seat}
          speech={turn?.text}
          people={people}
          lit={lit}
          pending={pending}
          onSeat={select}
          selectable={readySeats}
        />
        <aside>
          <Playback
            key={index}
            thinking={thinking.length}
            laterRound={live !== round ? live?.round : undefined}
            disconnected={!!state.connectionError}
            ended={!!state.ended}
            generating={state.generating}
            reader={reader}
            duration={duration}
            replay={state.synthesis && turn ? { current: index + 1, total: turns.length } : undefined}
            advance={next ? () => setIndex(index + 1) : onFinish}
          />
          <div className="speech" aria-live="polite" aria-atomic="true">
            {turn ? (
              <>
                <div className="speech-byline">
                  <i style={{ background: `var(--seat-${seat})` }} />
                  <div>
                    <b title={turn.name}>{turn.name}</b>
                    {people[seat]?.role !== turn.name && <small>{people[seat]?.role}</small>}
                  </div>
                  <Modal
                    title={fullTurn.name}
                    onOpenChange={(open) => setReading(open ? turn : undefined)}
                    trigger={
                      <button className="speech-open" title={t("room.fullTurn")} aria-label={t("room.fullTurn")}>
                        <Maximize2 size={17} />
                      </button>
                    }
                  >
                    {fullRole !== fullTurn.name && <p className="mb-3 text-muted-foreground">{fullRole}</p>}
                    <blockquote className="whitespace-pre-wrap">{md(fullTurn.text)}{fullTurn.truncated && " " + t("session.truncated")}</blockquote>
                    <div className="sticky -bottom-5 bg-card py-3">
                      <CloseModal asChild><Button>{t("session.back")}</Button></CloseModal>
                    </div>
                  </Modal>
                </div>
                <blockquote key={index} ref={reader} tabIndex={0}>
                  {md(turn.text)}
                  {turn.truncated && " " + t("session.truncated")}
                </blockquote>
              </>
            ) : (
              <p>{state.ended ? t("room.noTurns") : t("room.first")}</p>
            )}
          </div>
          {finished && turn && (
            <Button className="mt-2" variant="outline" onClick={() => setIndex(0)}>
              {t("room.repeat")} <RotateCcw />
            </Button>
          )}
        </aside>
        <div className="voices">
          {people.map((p, i) => {
            const failed = round?.failed.some((f) => f.personaId === p.id);
            const upNext = next?.round === round?.round && next?.personaId === p.id;
            const ready = readySeats.includes(i);
            let label = p.role;
            if (pending.includes(i)) label = t("room.thinking");
            else if (failed) label = t("session.failed");
            else if (seat === i) label = t("room.speaking");
            else if (upNext) label = t("room.upNext");
            else if (ready && !lit.includes(i)) label = t("room.ready");
            else if (ready && p.name === p.role) label = t("session.spoke");
            return (
              <button
                key={p.id}
                onClick={() => select(i)}
                data-thinking={pending.includes(i)}
                data-next={upNext}
                aria-pressed={seat === i}
                disabled={!ready}
                title={p.name + " · " + label}
              >
                <i style={{ background: `var(--seat-${i})` }} />
                <span>{p.name}</span>
                <small>{label}</small>
              </button>
            );
          })}
        </div>
      </div>
      {renderBar(
        <>
          {previousRound >= 0 && (
            <Button variant="outline" onClick={() => setIndex(previousRound)}>
              ← {t("session.round", { round: String(turns[previousRound].round) })}
            </Button>
          )}
          {nextRound >= 0 && (
            <Button variant="outline" onClick={() => setIndex(nextRound)}>
              {t("session.round", { round: String(turns[nextRound].round) })} →
            </Button>
          )}
          {state.synthesis && <Button onClick={onFinish}>{t("room.result")} →</Button>}
        </>,
      )}
    </section>
  );
}
