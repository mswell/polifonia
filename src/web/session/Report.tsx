import { Brand } from "../Brand";
import type { Room } from "../../rooms";
import type { Synthesis } from "../../server/session.ts";
import { useLocale, useMoney, useT } from "../i18n";
import { md } from "../lib/markdown";
import { Pixel, Portrait, Scene } from "../rooms/Scene";
import type { SessionState } from "./SessionPage";
import "./report.css";

type Source = { persona: string; round: number };
type Item = { text: string; sources: Source[] };

// A section starts on a new sheet. Longer sessions can flow onto more sheets.
// Named destinations stay valid even when more than one sheet is needed per round.
export function Report({
  room,
  state,
  synthesis,
  withTranscript,
  notice,
}: {
  room: Room;
  state: SessionState;
  synthesis: Synthesis;
  withTranscript: boolean;
  notice?: string;
}) {
  const t = useT();
  const money = useMoney();
  const locale = useLocale();
  const { header, recommendation, consensus, disagreements } = synthesis;
  const partial = ["stopped_by_user", "failure", "spending_limit"].includes(header.reason);
  const [first, ...steps] = recommendation.actions;
  const people = state.personas;
  const positionRounds = state.rounds.filter((r) => r.notes && Object.keys(r.notes.positions).length);
  const positions = positionRounds.length > 2 ? [positionRounds[0], positionRounds.at(-1)!] : positionRounds;
  const risks = [
    ["session.conditions", recommendation.conditions],
    ["session.risks", synthesis.risks],
    ["session.openQuestions", synthesis.open_questions],
    ["session.unverified", synthesis.unverified],
  ] as const;
  const hasRisks = risks.some(([, list]) => list.length);
  const hasPositions = positions.length + consensus.length + disagreements.length > 0;
  const transcript = withTranscript && state.rounds.length > 0;
  const longTopic = header.topic.length > 250 || header.topic.split("\n").length > 3;
  const shortTopic = !longTopic && header.topic.length <= 64;
  const compact = longTopic || header.topic.length > 130 || state.tableName.length > 28;
  const sectionTitle = t(partial ? "room.partial" : "session.summary");
  const mast = (
    <header className="paper-mast">
      <a href="#paper-cover"><Brand /></a>
      <span>
        <Pixel icon={room} />
        {t(`room.${room}`)}
      </span>
    </header>
  );
  const sources = (list: Source[]) =>
    list.length > 0 && (
      <div className="paper-sources">
        {list.map((s) => {
          const p = people.find((x) => x.name === s.persona);
          const turn = state.rounds.find((r) => r.round === s.round)?.turns.find((x) => x.personaId === p?.id);
          return (
            <a key={s.persona + "-" + s.round} href={transcript && turn ? `#paper-${s.round}-${p?.seat}` : undefined}>
              {p && <Portrait seat={p.seat} />}
              {s.persona} · {t("session.roundShort", { round: String(s.round) })}
            </a>
          );
        })}
      </div>
    );
  const list = (items: Item[], offset = 0) =>
    items.map((x, i) => (
      <div key={i} className="paper-item">
        <Pixel icon={(i + offset) % 3 === 0 ? "coin" : (i + offset) % 3 === 1 ? "undo" : "file"} />
        <div>
          <p>{md(x.text)}</p>
          {sources(x.sources)}
        </div>
      </div>
    ));
  return (
    <article className="report" data-paper={room}>
      <section id="paper-cover" className="paper-cover" data-compact={compact}>
        {mast}
        <Scene room={room} people={people} result={partial ? "partial" : "complete"} />
        <div className="paper-label">
          {t("room.report")} · {new Date(header.date).toLocaleDateString(locale)}
        </div>
        <h1>{shortTopic ? header.topic : state.tableName.length > 45 ? sectionTitle : state.tableName}</h1>
        {!shortTopic && (
          <p>{longTopic ? Array.from(header.topic.replace(/\s+/g, " ")).slice(0, 130).join("") + "…" : header.topic}</p>
        )}
        {shortTopic && first && first.text.length < 130 && <p>{md(first.text)}</p>}
        <div className="paper-metrics">
          <span>
            {t("report.table")}
            <b>{state.tableName}</b>
          </span>
          <span>
            {t("personas.title")}
            <b>{people.length}</b>
          </span>
          <span>
            {t("report.rounds")}
            <b>{header.rounds}</b>
          </span>
          <span>
            {t("report.cost")}
            <b>
              {header.personas[0]?.model.provider === "chatgpt" ? t("chatgpt.plan") : money(header.cost) + (header.costUnknown ? " " + t("session.costUnknown") : "")}
            </b>
          </span>
        </div>
        <nav>
          <a href="#paper-decision">{t("session.synthesis")}</a>
          {hasPositions && <a href="#paper-positions">{t("room.positions")}</a>}
          {hasRisks && <a href="#paper-risks">{t("session.risks")}</a>}
          {transcript && <a href="#paper-transcript">{t("session.transcript")}</a>}
        </nav>
        <div className="paper-end">
          <Pixel icon={room} />
          {t("session.ended", { reason: t(`session.reason.${header.reason}`) })}
        </div>
      </section>

      <section id="paper-decision">
        {mast}
        <div className="paper-label">{sectionTitle}</div>
        <h2>{t("room.summary")}</h2>
        {longTopic && <p className="paper-topic">{header.topic}</p>}
        {notice && <p>{notice}</p>}
        {first && (
          <div className="paper-decision">
            <b>
              <Pixel icon={partial ? "split" : "check"} />
              {t(partial ? "room.open" : "session.lead")}
            </b>
            <h3>{md(first.text)}</h3>
            {sources(first.sources)}
          </div>
        )}
        {steps.length > 0 && (
          <>
            <h3>{t("session.plan")}</h3>
            {list(steps)}
          </>
        )}
        <aside>{t("session.notice")}</aside>
        <p className="paper-facts">
          {t("report.agreeSplit")} · {consensus.length} / {disagreements.length}
        </p>
        <p className="paper-facts">{header.personas.map((p) => p.name + " · " + p.model.model).join("   /   ")}</p>
      </section>

      {hasPositions && (
        <section id="paper-positions">
          {mast}
          <div className="paper-label">{t("room.positions")}</div>
          <h2>{t("report.whereTheyStand")}</h2>
          {positions.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>{t("personas.title")}</th>
                  {positions.map((r) => (
                    <th key={r.round}>{t("session.round", { round: String(r.round) })}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <th>
                      <Portrait seat={p.seat} />
                      {p.name}
                      <small>{p.role !== p.name && p.role}</small>
                    </th>
                    {positions.map((r) => {
                      const value = Object.entries(r.notes!.positions).find(
                        ([name]) => name.toLowerCase() === p.name.toLowerCase(),
                      )?.[1];
                      return <td key={r.round}>{value && md(value)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {consensus.length > 0 && (
            <>
              <h3>{t("session.consensus")}</h3>
              {consensus.map((c, i) => (
                <aside key={i}>
                  {md(c.text)}
                  {sources(c.sources)}
                </aside>
              ))}
            </>
          )}
          {disagreements.length > 0 && <h3>{t("session.disagreements")}</h3>}
          {disagreements.map((d, i) => (
            <div key={i}>
              <h4>{md(d.topic)}</h4>
              {d.sides.map((side, j) => (
                <div key={j} className="paper-side">
                  <b>{md(side.position)}</b>
                  <p>{md(side.argument)}</p>
                  {sources(side.sources)}
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {hasRisks && (
        <section id="paper-risks">
          {mast}
          <div className="paper-label">{t("report.beforeDeciding")}</div>
          <h2>{t("report.whatCouldGoWrong")}</h2>
          {risks.map(
            ([title, items], index) =>
              items.length > 0 && (
                <div key={title}>
                  <h3>{t(title)}</h3>
                  {list(items, index)}
                </div>
              ),
          )}
        </section>
      )}

      {transcript &&
        state.rounds.map((r, i) => (
          <section key={r.round} id={i === 0 ? "paper-transcript" : undefined}>
            {mast}
            <div className="paper-label">
              {t("session.transcript")} · {t("session.round", { round: String(r.round) })}
            </div>
            <h2>{i === 0 ? t("room.leading") : t("session.round", { round: String(r.round) })}</h2>
            {r.turns.map((turn) => {
              const p = people.find((x) => x.id === turn.personaId)!;
              return (
                <div className="paper-item paper-turn" key={turn.personaId} id={`paper-${r.round}-${p.seat}`}>
                  <Portrait seat={p.seat} />
                  <div>
                    <b>{turn.name}</b> <small>{turn.model.model}</small>
                    <p>
                      {md(turn.text)} {turn.truncated && t("session.truncated")}
                    </p>
                  </div>
                </div>
              );
            })}
            {r.failed.map((p) => (
              <p key={p.personaId}>{t("session.turnFailed", { name: p.name })}</p>
            ))}
            {r.notes && i < state.rounds.length - 1 && (
              <aside>
                <b>{t("session.moderatorAsks")} · </b>
                {md(r.notes.provocation)}
              </aside>
            )}
            <a className="paper-end" href="#paper-decision">
              <Pixel icon={room} />↑ {sectionTitle}
            </a>
          </section>
        ))}
    </article>
  );
}
