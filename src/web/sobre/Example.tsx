import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { CloseModal, Modal } from "@/components/ui/dialog";
import { Brand } from "../Brand";
import { useLocale, useT } from "../i18n";
import { Pixel, Portrait } from "../rooms/Scene";
import { samples, sampleTopics, type Finding, type Sample, type SampleTopic } from "../translations";
import "./example.css";

const points = ["plan", "consensus", "disagreements", "risks", "openQuestions"] as const;
type Person = Sample["people"][number];

function Sources({ sample, finding }: { sample: Sample; finding: Finding }) {
  const t = useT();
  const [, ...refs] = finding;
  return (
    <div className="voice-sources">
      {refs.map(([index, round]) => {
        const person = sample.people[index];
        const number = String(round);
        return (
          <Modal key={index + "-" + round} title={person.name} trigger={
            <button className="voice-source" data-ref={`${index}-${round}`}
              aria-label={t("about.sourceAt", { name: person.name, round: number })}>
              <Portrait seat={index} />{person.name} · {t("session.roundShort", { round: number })}
            </button>
          }>
            <p className="text-muted-foreground">{person.expertise} · {t("session.round", { round: number })}</p>
            <blockquote className="my-5 text-lg">“{person.turns[round - 1]}”</blockquote>
            <CloseModal className="inline-flex min-h-11 items-center gap-2 font-bold"><X size={18} />{t("about.close")}</CloseModal>
          </Modal>
        );
      })}
    </div>
  );
}

function Sheet({ sample, topic }: { sample: Sample; topic: SampleTopic }) {
  const t = useT();
  const locale = useLocale();
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("sheet-arrived");
      observer.disconnect();
    }, { threshold: 0.12 });
    observer.observe(sheet.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <article className="example-sheet" ref={sheet}>
      <h3><Pixel icon="check" />{t("session.summary")}</h3>
      <p>{sample.recommendation[0]}</p>
      <Sources sample={sample} finding={sample.recommendation} />
      <aside>{t("about.sourceHint")}</aside>
      <dl>
        {points.map(point => (
          <div key={point}>
            <dt>{t(`session.${point}`)}</dt>
            <dd>{sample[point][0]}<Sources sample={sample} finding={sample[point]} /></dd>
          </div>
        ))}
      </dl>
      <small>{t("about.disclaimer")}</small>
      <a download href={`/examples/polifonia-${topic}-${locale}.pdf`}><Download size={19}/>{t("about.pdf")}</a>
    </article>
  );
}

function Profile({ person, index }: { person: Person; index: number }) {
  const t = useT();
  return (
    <div className="demo-profile" style={{ "--person": `var(--seat-${index})` } as React.CSSProperties}>
      <div className="profile-title">
        <Portrait seat={index} />
        <div><h4>{person.name}</h4><span>{person.expertise}</span></div>
      </div>
      <p><b>{t("about.stake")}</b> {person.stake}</p>
      {person.turns.map((quote, i) => (
        <div className="sample-turn" key={i}>
          <b>{t("session.round", { round: String(i + 1) })}</b>
          <blockquote>“{quote}”</blockquote>
        </div>
      ))}
    </div>
  );
}

function Voices({ sample }: { sample: Sample }) {
  const t = useT();
  const [seat, select] = useState(0);
  return (
    <div className="sample-voices" id="personas">
      <h3>{t("about.voices")}</h3>
      <p>{t("about.voicesHelp")}</p>
      <div role="group" aria-label={t("about.voices")}>
        {sample.people.map((person, index) => (
          <button key={index} aria-pressed={seat === index} onClick={() => select(index)} aria-controls="contribution">
            <Portrait seat={index} />{person.name}
          </button>
        ))}
      </div>
      <div id="contribution" aria-live="polite">
        <Profile key={seat} person={sample.people[seat]} index={seat} />
      </div>
    </div>
  );
}

// Print the selected example from the same quotes and references as the interactive view.
function Paper({ sample }: { sample: Sample }) {
  const t = useT();
  const mast = <div className="demo-mast"><Brand />{t("about.reportSample")} · {sample.label}</div>;
  return (
    <div className="sample-paper">
      <section>
        {mast}
        <h2>{sample.question}</h2>
        {(["recommendation", ...points] as const).map(point => {
          const [text, ...refs] = sample[point];
          return (
            <div key={point} className={point === "recommendation" ? "paper-lead" : "paper-point"}>
              <h3>{point === "recommendation" ? t("session.lead") : t(`session.${point}`)}</h3>
              <p>{text}</p>
              {refs.map(([seat, round]) => (
                <a href={`#voice-${seat}`} key={seat + "-" + round}>{sample.people[seat].name} · {t("session.round", { round: String(round) })}</a>
              ))}
            </div>
          );
        })}
        <small>{t("about.disclaimer")}</small>
      </section>
      <section>
        {mast}
        <h2>{t("session.transcript")}</h2>
        {sample.people.map((person, index) => (
          <div id={`voice-${index}`} key={index}><Profile person={person} index={index} /></div>
        ))}
      </section>
    </div>
  );
}

export function Example({ topic, onChange }: { topic: SampleTopic; onChange: (next: SampleTopic) => void }) {
  const t = useT();
  const options = samples[useLocale()];
  const sample = options[topic];
  return (
    <section id="exemplo" className="showcase-wrap demo" aria-labelledby="demo-title">
      <div className="demo-head">
        <h2 id="demo-title">{t("about.try")}</h2>
        <p>{t("about.demoIntro")}</p>
      </div>
      <div className="demo-topics" role="group" aria-label={t("about.topics")}>
        {sampleTopics.map(key => (
          <button key={key} data-topic={key} aria-pressed={topic === key} onClick={() => onChange(key)}>
            {options[key].label}
          </button>
        ))}
      </div>
      <div className="example" key={topic}>
        <div className="example-question">
          <p className="sample-caption"><Pixel icon="mirante" />{t("about.demo")}</p>
          <h3 id="example-title" aria-live="polite">{sample.question}</h3>
        </div>
        <Sheet sample={sample} topic={topic} />
        <Voices sample={sample} />
      </div>
      <Paper sample={sample} />
    </section>
  );
}
