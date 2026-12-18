import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, Check, ChevronDown, FileText, Globe, Terminal } from "lucide-react";
import { Install } from "./Install";
import { Brand } from "../Brand";
import { LocaleProvider, useLocale, useT } from "../i18n";
import { Pixel, Scene } from "../rooms/Scene";
import { browserLocale, samples, type SampleTopic } from "../translations";
import "../index.css";
import "../rooms/journey.css";
import "./showcase.css";

import { rooms, type Room } from "../../rooms";
import { Example } from "./Example";
import openai from "./providers/openai.svg";
import anthropic from "./providers/anthropic.svg";
import gemini from "./providers/gemini-color.svg";
import router from "./providers/openrouter.svg";
import ollama from "./providers/ollama.svg";

function AnimatedTable({ room, topic, rooftop = false }: { room: Room; topic: SampleTopic; rooftop?: boolean }) {
  const { people, bubbles } = samples[useLocale()][topic];
  const stage = useRef<HTMLDivElement>(null);
  const [speaker, setSpeaker] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => setPlaying(visible && !reduced.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(stage.current!);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSpeaker(i => (i + 1) % people.length), 3400);
    return () => clearInterval(timer);
  }, [playing, people.length]);
  return (
    <div className={rooftop ? "rooftop" : "tour-stage"} ref={stage}>
      {rooftop && <div className="sun" aria-hidden="true" />}
      <Scene key={room} room={room} people={people}
        active={speaker} speech={bubbles[speaker]} lit={[speaker]} paused={!playing} />
    </div>
  );
}

function RoomTour({ topic }: { topic: SampleTopic }) {
  const t = useT();
  const [room, choose] = useState<Room>("cafe");
  return (
    <section className="showcase-wrap room-tour" id="salas" aria-labelledby="rooms-title">
      <div>
        <h2 id="rooms-title">{t("about.roomsTitle")}</h2>
        <p>{t("about.roomsIntro")}</p>
        <div role="group" aria-label={t("room.choose")}>
          {rooms.map(id => (
            <button key={id} data-room={id} aria-pressed={id === room} onClick={() => choose(id)}>
              <Pixel icon={id} />
              <span>{t(`room.${id}`)}<small>{t(`room.${id}.hint`)}</small></span>
              {id === room && <Check />}
            </button>
          ))}
        </div>
      </div>
      <figure data-room={room}>
        <AnimatedTable room={room} topic={topic} />
      </figure>
    </section>
  );
}

const providers = [
  ["ChatGPT", openai, "planLabel"],
  ["OpenAI", openai, "providerApi"],
  ["Anthropic", anthropic, "providerApi"],
  ["Gemini", gemini, "providerApi"],
  ["OpenRouter", router, "providerApi"],
  ["Ollama", ollama, "localLabel"],
] as const;

function Providers() {
  const t = useT();
  return (
    <section id="modelos" className="showcase-wrap models" aria-labelledby="models-title">
      <h2 id="models-title">{t("about.modelsTitle")}</h2>
      <p>{t("about.modelsLead")}</p>
      <ul>
        {providers.map(([name, icon, type]) => (
          <li key={name}>
            <img alt="" src={icon} width="36" height="36" data-provider={name} />
            {name}<small>{t(`about.${type}`)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Faq() {
  const t = useT();
  return (
    <section className="showcase-wrap faq" id="perguntas" aria-labelledby="faq-title">
      <h2 id="faq-title">{t("about.faq")}</h2>
      <div>
        {(["Debate", "Cost", "Install", "Privacy", "Local", "Plan"] as const).map(key => (
          <details key={key}>
            <summary>{t(`about.faq${key}`)}<ChevronDown /></summary>
            <p>{t(`about.faq${key}Answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Community() {
  const t = useT();
  const locale = useLocale();
  const readme = locale === "en" ? "README.md" : "README.pt-BR.md";
  return (
    <section className="showcase-wrap community" id="comunidade" aria-labelledby="community-title">
      <div>
        <p className="sample-caption"><Pixel icon="split" />{t("about.community")}</p>
        <h2 id="community-title">{t("about.communityTitle")}</h2>
        <p>{t("about.communityIntro")}</p>
      </div>
      <div>
        <a href={repository + "/blob/main/" + readme}>{t("about.docs")}<ArrowUpRight /></a>
        <a href={repository + "/issues"}>{t("about.issues")}<ArrowUpRight /></a>
        <a href={repository + "/blob/main/" + (locale === "en" ? "CONTRIBUTING.md" : "CONTRIBUTING.pt-BR.md")}>{t("about.contribute")}<ArrowUpRight /></a>
        <a href={repository + "/blob/main/LICENSE"}>{t("about.license")}<ArrowUpRight /></a>
      </div>
    </section>
  );
}

const repository = "https://github.com/mswell/polifonia";

function RepositoryLink() {
  return (
    <a className="repository" href={repository}>
      {/* GitHub Octicons, mark-github-16 */}
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
        <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
      </svg>
      GitHub
    </a>
  );
}

function Showcase({ switchLanguage }: { switchLanguage: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [topic, setTopic] = useState<SampleTopic>("product");
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = "Polifonia | " + t("about.title").replaceAll("\n", " ");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("about.intro"));
  }, [locale, t]);
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <div className="showcase" id="inicio">
      <header className="showcase-wrap">
        <a href="#inicio"><Brand /></a>
        <nav>
          <a href="#exemplo">{t("about.nav")}</a>
          <a href="#salas">{t("about.rooms")}</a>
          <a href="#modelos">{t("about.providers")}</a>
          <a href="#instalar">{t("about.install")}</a>
          <a href="#comunidade">{t("about.code")}</a>
        </nav>
        <button onClick={switchLanguage} aria-label={t("login.language")}>
          <Globe />{locale === "en" ? "EN" : "PT"}
        </button>
        <RepositoryLink />
      </header>
      <main>
        <section className="showcase-hero">
          <div className="city" aria-hidden="true" />
          <div className="showcase-wrap">
            <div className="pitch">
              <h1>{t("about.title")}</h1>
              <p>{t("about.intro")}</p>
              <div className="pitch-actions">
                <a href="#exemplo"><FileText />{t("about.example")}</a>
                <a href="#instalar">
                  <Terminal />{t("about.install")}
                </a>
              </div>
            </div>
            <AnimatedTable room="mirante" topic={topic} rooftop />
          </div>
        </section>
        <Example topic={topic} onChange={setTopic} />
        <RoomTour topic={topic} />
        <Providers />
        <Install />
        <Faq />
        <Community />
      </main>
      <footer className="showcase-wrap">
        <a href="#inicio"><Brand /></a>
        <RepositoryLink />
      </footer>
    </div>
  );
}

function Page() {
  const [locale, setLocale] = useState(() => browserLocale());
  return (
    <LocaleProvider value={locale}>
      <Showcase switchLanguage={() => setLocale(locale === "en" ? "pt-BR" : "en")} />
    </LocaleProvider>
  );
}

// Keep pre-split Session, invitation and account bookmarks on self-hosted installations.
if (import.meta.env.MODE !== "site" && /^#(session|sessions|table|tables|personas|link|admin|chatgpt)(\/|$)/.test(location.hash)) {
  location.replace("/app/" + location.hash);
} else {
  createRoot(document.getElementById("root")!).render(<Page />);
}
