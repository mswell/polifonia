import { useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Copy, Terminal, X } from "lucide-react";
import license from "../../../LICENSE?raw";
import { CloseModal, Modal } from "../components/ui/dialog";
import { useLocale, useT } from "../i18n";
import { Pixel } from "../rooms/Scene";
import { samples } from "../translations";
import script from "./install.sh?raw";
import "./install.css";

const commands = script.trim();
const [download, run] = commands.split(" &&\n\n");
const steps = ["download", "run", "account", "session"] as const;

function Commands({ text }: { text: string }) {
  const t = useT();
  const [copy, setCopy] = useState<"copy" | "copied" | "copyError">("copy");
  async function copyCommands() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
    } catch {
      setCopy("copyError");
    }
  }
  return (
    <div className="install-terminal">
      <div>
        <Terminal aria-hidden="true" />
        <button className="copy-command" onClick={copyCommands} aria-live="polite">
          {copy === "copied" ? <Check /> : <Copy />}{t(`about.${copy}`)}
        </button>
      </div>
      <pre tabIndex={0}><code>{text}</code></pre>
    </div>
  );
}

export function Install() {
  const t = useT();
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);
  const step = steps[index];
  const panel = useRef<HTMLDivElement>(null);
  function revealStep() {
    requestAnimationFrame(() => {
      const current = panel.current;
      if (!current) return;
      const { top } = current.getBoundingClientRect();
      if (top < 0 || top > window.innerHeight / 2) current.scrollIntoView({ block: "start" });
    });
  }
  function select(next: number) {
    setIndex(next);
    setAll(false);
    revealStep();
  }
  return (
    <section className="installation" id="instalar" aria-labelledby="local-title">
      <div className="showcase-wrap">
        <div>
          <p className="sample-caption"><Terminal />{t("about.docker")}</p>
          <h2 id="local-title">{t("about.local")}</h2>
          <p className="install-intro">{t("about.setup")}</p>
          <ol aria-label={t("about.install")}>
            {steps.map((key, i) => (
              <li key={key}>
                <button aria-current={index === i ? "step" : undefined} aria-controls="docker" onClick={() => select(i)}>
                  <span>{i + 1}</span>
                  <strong>{t(`install.${key}Title`)}</strong><b>{t(`install.${key}`)}</b>
                </button>
              </li>
            ))}
          </ol>
          <Modal title={t("about.license")} trigger={<button className="license-link">{t("about.license")} <ArrowUpRight /></button>}>
            <p lang="en" className="whitespace-pre-line text-sm">{license}</p>
            <CloseModal className="mt-5 inline-flex items-center gap-2 font-bold"><X size={18} />{t("about.close")}</CloseModal>
          </Modal>
        </div>
        <div id="docker" className="install-panel" ref={panel} tabIndex={-1} aria-labelledby="install-heading" role="region">
          <div aria-live="polite" aria-atomic="true">
            <div key={all ? "all" : step} className="install-instructions">
              <small>{all ? t("about.docker") : t("install.progress", { current: String(index + 1), total: String(steps.length) })}</small>
              <h3 id="install-heading">{all ? t("install.all") : t(`install.${step}Title`)}</h3>
              <p>{all ? t("install.allHint") : t(`install.${step}Body`)}</p>
            </div>
          </div>
          {index < 2 && <>
            <Commands key={all ? "all" : step} text={all ? commands : index === 0 ? download : run} />
            <p className="install-note">{t(!all && index === 0 ? "install.downloadHint" : "install.runHint")}</p>
          </>}
          {step === "account" && <>
            <code className="install-address">http://localhost:3000/app/</code>
            <p>{t("install.accountHint")}</p>
          </>}
          {step === "session" && <>
            <div className="install-topic"><Pixel icon="mirante" />{samples[locale].product.question}</div>
            <p>{t("install.sessionHint")}</p>
            <p className="install-note">{t("about.cost")}</p>
          </>}
          <div className="install-actions">
            {index < 2 && <button className="install-all" onClick={() => { setAll(!all); revealStep(); }}>
              {t(all ? "install.only" : "install.all")}
            </button>}
            {step === "session"
              ? <a href="#exemplo">{t("about.example")} <ArrowRight /></a>
              : <button className="install-next" onClick={() => {
                  select(all ? 2 : index + 1);
                  panel.current?.focus({ preventScroll: true });
                }}>
                  {t(all ? "install.account" : "install.next")} <ArrowRight />
                </button>}
          </div>
        </div>
      </div>
    </section>
  );
}
