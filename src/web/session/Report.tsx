// The printed Synthesis: an editorial report that only exists on paper (Print / Save as PDF, docs/v1.md §6).
// Cover, then one section per page; the transcript follows when "Include transcript" is checked.
import type { CSSProperties, ReactNode } from "react";
import type { Synthesis } from "../../server/session.ts";
import type { SnapshotPersona } from "../api";
import { useLocale, useMoney, useT } from "../i18n";
import { md } from "../lib/markdown";
import type { SessionState } from "./SessionPage";
import "./report.css";

const SHAPES = ["▲", "●", "◆", "■", "⬟", "★"];
type Source = { persona: string; round: number };
const seatColor = (seat: number) =>
  ({ "--c": `var(--seat-${seat % 6})` }) as CSSProperties;

export function Report({
  state,
  synthesis,
  withTranscript,
  notice,
}: {
  state: SessionState;
  synthesis: Synthesis;
  withTranscript: boolean;
  notice?: string;
}) {
  const t = useT();
  const money = useMoney();
  const locale = useLocale();
  const { header, recommendation } = synthesis;
  const seatOf = (name: string) =>
    state.personas.find((p) => p.name === name)?.seat ?? 0;
  const glyph = (seat: number) => (
    <span key={seat} aria-hidden="true" className="glyph" style={seatColor(seat)}>
      {SHAPES[seat % 6]}
    </span>
  );
  const backers = (sources: Source[]) => (
    <span className="backers">
      {[...new Set(sources.map((s) => seatOf(s.persona)))].map(glyph)}
    </span>
  );
  const chips = (sources: Source[]) =>
    sources.map((s) => (
      <span
        key={`${s.persona}-${s.round}`}
        className="chip"
        style={seatColor(seatOf(s.persona))}
      >
        {s.persona} · {t("session.roundShort", { round: String(s.round) })}
      </span>
    ));
  const items = (xs: { text: string; sources: Source[] }[]) => (
    <ul>
      {xs.map((x, i) => (
        <li key={i} className="avoid">
          {md(x.text)}
          {chips(x.sources)}
        </li>
      ))}
    </ul>
  );
  const head = (kicker: string) => (
    <div className="phead">
      <span className="kicker">{kicker}</span>
      <i />
    </div>
  );
  const lists = [
    ["session.risks", synthesis.risks],
    ["session.openQuestions", synthesis.open_questions],
    ["session.unverified", synthesis.unverified],
  ] as const;
  const first = recommendation.actions[0];

  return (
    <article className="report">
      <section className="page cover">
        <div className="wash" />
        <div className="cover-top">
          <span className="logo">polifonia</span>
          <span>
            {t("session.synthesis")} ·{" "}
            {new Date(header.date).toLocaleDateString(locale, {
              dateStyle: "long",
            })}
          </span>
        </div>
        <div className="mesa-badge">
          <div className="mesa-oval" aria-hidden="true">
            <span className="mesa-count">{header.personas.length}/6</span>
            {header.personas.map((p, idx) => (
              <span
                key={p.name}
                className={`mesa-seat mesa-seat-${idx % 6}`}
                style={seatColor(seatOf(p.name))}
              >
                {SHAPES[seatOf(p.name) % 6]}
              </span>
            ))}
          </div>
          <div className="mesa-meta">
            <span className="kicker">{state.tableName}</span>
            <p>
              {header.rounds} {t("report.rounds")} · {money(header.cost)}
            </p>
          </div>
        </div>
        <h1 className={header.topic.length > 260 ? "longer" : header.topic.length > 140 ? "long" : ""}>{header.topic}</h1>
        {first && (
          <div className="verdict">
            <span className="kicker">{t("report.firstMove")}</span>
            <p>{md(first.text)}</p>
          </div>
        )}
        {notice && <p className="notice">{notice}</p>}
        <div className="roster">
          {header.personas.map((p) => (
            <div key={p.name}>
              {glyph(seatOf(p.name))}
              <b>{p.name}</b>
              <small>{p.model.model.split("/").pop()}</small>
            </div>
          ))}
        </div>
        <div className="facts">
          <span>
            <b>{state.tableName}</b>
            {t("report.table")}
          </span>
          <span>
            <b>{header.rounds}</b>
            {t("report.rounds")}
          </span>
          <span>
            <b>{money(header.cost)}</b>
            {header.costUnknown ? t("session.costUnknown") : t("report.cost")}
          </span>
          <span>
            <b>
              {synthesis.consensus.length} · {synthesis.disagreements.length}
            </b>
            {t("report.agreeSplit")}
          </span>
        </div>
        <p className="ended">{t("session.ended", { reason: t(`session.reason.${header.reason}`) })}</p>
      </section>

      <section className="page">
        {head(t("report.recommendation"))}
        <h2>{t("session.recommendation")}</h2>
        <ol className="actions">
          {recommendation.actions.map((a, i) => (
            <li key={i} className="avoid">
              <span className="n">
                {i + 1}
              </span>
              <div>
                <p>{md(a.text)}</p>
                <div className="sources">{chips(a.sources)}</div>
              </div>
            </li>
          ))}
        </ol>
        {recommendation.conditions.length > 0 && (
          <div className="cond avoid">
            <h3>{t("session.conditions")}</h3>
            {items(recommendation.conditions)}
          </div>
        )}
      </section>

      {(synthesis.consensus.length > 0 ||
        synthesis.disagreements.length > 0) && (
        <section className="page">
          {head(t("report.debate"))}
          <h2>{t("report.whereTheyStand")}</h2>
          {synthesis.consensus.length > 0 && (
            <>
              <h3 className="kicker" style={{ marginBottom: "2mm" }}>
                {t("session.consensus")}
              </h3>
              <ul className="agree">
                {synthesis.consensus.map((x, i) => (
                  <li key={i} className="avoid">
                    {backers(x.sources)}
                    {md(x.text)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {synthesis.disagreements.length > 0 && (
            <div className="split">
              <h3 className="kicker">{t("session.disagreements")}</h3>
              {synthesis.disagreements.map((d, i) => (
                <div key={i} className="avoid">
                  <h4>{md(d.topic)}</h4>
                  <div className="cols">
                    {d.sides.map((s, j) => (
                      <div
                        key={j}
                        className="col"
                        style={seatColor(seatOf(s.sources[0]?.persona ?? ""))}
                      >
                        {backers(s.sources)}
                        <b>{md(s.position)}</b>
                        {md(s.argument)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {lists.some(([, xs]) => xs.length > 0) && (
        <section className="page">
          {head(t("report.beforeDeciding"))}
          <h2>{t("report.whatCouldGoWrong")}</h2>
          <div className="lists">
            {lists.map(
              ([title, xs]) =>
                xs.length > 0 && (
                  <div key={title}>
                    <h3>
                      <i />
                      {t(title)}
                    </h3>
                    {items(xs)}
                  </div>
                ),
            )}
          </div>
        </section>
      )}

      {withTranscript && <Transcript state={state} glyph={glyph} />}
    </article>
  );
}

function Transcript({
  state,
  glyph,
}: {
  state: SessionState;
  glyph: (seat: number) => ReactNode;
}) {
  const t = useT();
  const seatOf = (id: string) =>
    state.personas.find((p: SnapshotPersona) => p.id === id)?.seat ?? 0;
  return (
    <section className="page">
      <div className="phead">
        <span className="kicker">{t("session.transcript")}</span>
        <i />
      </div>
      {state.rounds.map((r, i) => (
        <div key={r.round}>
          <p className="round">
            {t("session.round", { round: String(r.round) })}
          </p>
          {r.turns.map((turn) => (
            <div
              key={turn.personaId}
              className="turn"
              style={seatColor(seatOf(turn.personaId))}
            >
              {glyph(seatOf(turn.personaId))}
              <div>
                <span className="who">
                  {turn.name}
                  <small>{turn.model.model}</small>
                </span>
                <p>{md(turn.text)}</p>
              </div>
            </div>
          ))}
          {/* The last Round's provocation was never asked. */}
          {r.notes && i < state.rounds.length - 1 && (
            <p className="moderator avoid">
              <b>{t("session.moderatorAsks")}:</b> {md(r.notes.provocation)}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
