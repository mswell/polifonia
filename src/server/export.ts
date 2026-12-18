// The Synthesis as Markdown, to download or copy (docs/v1.md §6, Exportação). Titles in the interface language.
import { moneyFormat, translate, type Locale, type MessageKey } from "../web/translations.ts";
import type { ModeratorNotes, SessionEvent, Snapshot, Synthesis } from "./session.ts";

type Source = { persona: string; round: number };

/** Model text is data: no raw HTML in the file, and one line where a list item needs one. */
const safe = (text: string) => text.replace(/</g, "&lt;");
const oneLine = (text: string) => safe(text).replace(/\s*\n\s*/g, " ");

/** Null when the Session has no Synthesis. With the transcript, sources link to the turns. */
export function synthesisMarkdown(events: SessionEvent[], locale: Locale, withTranscript: boolean): string | null {
  const s = events.findLast((e) => e.type === "synthesis")?.data as Synthesis | undefined;
  if (!s) return null;
  const t = (key: MessageKey, vars?: Record<string, string>) => translate(locale, key, vars);
  const { personas } = events.find((e) => e.type === "session.started")!.data as Snapshot;
  const anchor = (round: number, name: string) => `turn-${round}-${personas.find((p) => p.name === name)?.seat}`;
  const roundLabel = (round: number) => t("session.round", { round: String(round) });
  const sources = (list: Source[]) =>
    list.length === 0
      ? ""
      : ` (${list
          .map(({ persona, round }) => {
            const label = `${persona} · ${roundLabel(round)}`;
            return withTranscript ? `[${label}](#${anchor(round, persona)})` : label;
          })
          .join("; ")})`;
  const list = (items: { text: string; sources: Source[] }[], bullet = (_: number) => "-") =>
    items.map((x, i) => `${bullet(i)} ${oneLine(x.text)}${sources(x.sources)}`).join("\n");
  const section = (title: string, ...body: string[]) => (body.some(Boolean) ? [`## ${title}`, ...body.filter(Boolean)] : []);

  const { header: h, recommendation: rec } = s;
  const blocks = [
    `# ${oneLine(h.topic)}`,
    t("session.header", {
      date: new Date(h.date).toLocaleDateString(locale),
      rounds: String(h.rounds),
      reason: t(`session.reason.${h.reason}`),
      cost: h.personas[0]?.model.provider === "chatgpt" ? t("chatgpt.plan") : moneyFormat(locale)(h.cost) + (h.costUnknown ? ` ${t("session.costUnknown")}` : ""),
    }),
    h.personas.map((p) => `- **${p.name}**: ${p.role} · ${p.model.model}`).join("\n"),
    h.reason === "spending_limit" ? `**${t(h.rounds === 1 ? "session.limitBeforeCritique" : "session.limitReached")}**` : "",
    ...section(
      t("session.recommendation"),
      list(rec.actions, (i) => `${i + 1}.`),
      rec.conditions.length ? `### ${t("session.conditions")}\n\n${list(rec.conditions)}` : "",
    ),
    ...section(t("session.consensus"), list(s.consensus)),
    ...section(
      t("session.disagreements"),
      ...s.disagreements.map(
        (d) =>
          `### ${oneLine(d.topic)}\n\n${d.sides.map((x) => `- **${oneLine(x.position)}**: ${oneLine(x.argument)}${sources(x.sources)}`).join("\n")}`,
      ),
    ),
    ...section(t("session.risks"), list(s.risks)),
    ...section(t("session.openQuestions"), list(s.open_questions)),
    ...section(t("session.unverified"), list(s.unverified)),
  ];

  if (withTranscript) {
    blocks.push(`## ${t("session.transcript")}`);
    for (const { type, data: d } of events) {
      if (type === "round.started") blocks.push(`### ${roundLabel(d.round as number)}${d.round === 1 ? ` · ${t("session.opening")}` : ""}`);
      if (type === "turn")
        blocks.push(
          `<a id="${anchor(d.round as number, d.name as string)}"></a>**${d.name}** · ${(d.model as { model: string }).model}`,
          `${safe(d.text as string)}${d.truncated ? ` ${t("session.truncated")}` : ""}`,
        );
      if (type === "turn.failed") blocks.push(`_${t("session.turnFailed", { name: d.name as string })}_`);
      if (type === "moderator.summary") {
        const n = d as unknown as ModeratorNotes;
        blocks.push(
          `**${t("session.moderatorAsks")}**`,
          Object.entries(n.positions).map(([name, p]) => `- ${name}: ${oneLine(p)}`).join("\n"),
          n.clashes.length ? `${t("session.clashes")}:\n\n${n.clashes.map((c) => `- ${oneLine(c)}`).join("\n")}` : "",
          `> ${oneLine(n.provocation)}`,
        );
      }
    }
  }
  return `${blocks.filter(Boolean).join("\n\n")}\n`;
}

/** A file name from the Topic: "Abrir loja no Chile?" → "abrir-loja-no-chile.md". */
export function exportFileName(topic: string) {
  const slug = topic
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${slug || "synthesis"}.md`;
}
