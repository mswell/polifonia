import { Brand } from "./Brand";
import { useState, type FormEventHandler } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Eye, EyeOff, Globe, Lock, Mail, Pause, Play } from "lucide-react";
import { rooms } from "../rooms";
import { useLocale, useT } from "./i18n";
import { Pixel, Scene } from "./rooms/Scene";
import type { Locale, MessageKey } from "./translations";
import { useRoomMotion } from "./theme";
import "./login.css";

type Props = {
  busy: boolean;
  error: MessageKey | null;
  welcome: string;
  onLocale: (locale: Locale) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

function LoginHeader({ onLocale }: Pick<Props, "onLocale">) {
  const t = useT();
  const english = useLocale() === "en";
  return (
    <header>
      <Brand />
      <a className="hit ml-auto mr-4 hover:underline" href="/">{t("about.link")}</a>
      <button
        type="button"
        aria-label={t("login.language")}
        onClick={() => onLocale(english ? "pt-BR" : "en")}
      >
        <Globe /> {english ? "EN" : "PT"}
      </button>
    </header>
  );
}

function RoomPreview({ paused, toggle, welcome }: { paused: boolean; toggle: () => void; welcome: boolean }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const room = rooms[index];
  const move = (delta: number) => setIndex((i) => (i + delta + rooms.length) % rooms.length);
  return (
    <section className="login-preview" data-room={room} aria-label={t("room.switch")}>
      <Scene key={room} room={room} paused={paused} welcome={welcome} />
      <div className="login-slider">
        <div className="login-caption" aria-live="polite">
          <Pixel icon={room} />
          {t(`room.${room}`)}
          <span className="login-dots" aria-hidden="true">
            {rooms.map((id) => <i key={id} data-active={room === id} />)}
          </span>
        </div>
        <button type="button" className="login-motion" aria-label={t(paused ? "login.resume" : "login.pause")} onClick={toggle}>
          {paused ? <Play /> : <Pause />}
        </button>
        <button type="button" aria-label={t("login.previous")} onClick={() => move(-1)}><ChevronLeft /></button>
        <button type="button" aria-label={t("login.next")} onClick={() => move(1)}><ChevronRight /></button>
      </div>
    </section>
  );
}

export function LoginView({ busy, error, welcome, onLocale, onSubmit }: Props) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const [help, setHelp] = useState(false);
  const [motion, setMotion] = useRoomMotion();

  return (
    <div className="login-page" data-paused={!motion}>
      <LoginHeader onLocale={onLocale} />
      <main>
        <RoomPreview paused={!motion} toggle={() => setMotion(!motion)} welcome={!!welcome} />
        {welcome ? (
          <div className="login-form" role="status">
            <Pixel icon="check" />
            <h1>{t("login.success", { name: welcome })}</h1>
          </div>
        ) : (
          <form className="login-form" onSubmit={onSubmit}>
            <h1>
              {t("login.title")}
              <svg viewBox="0 0 44 44" className="login-spark" aria-hidden="true">
                <path fill="#ffca88" d="M11 12h5v7h5v4h6v5h-6v4h-5v7h-5v-7H6v-4H0v-5h6v-4h5z" />
                <path fill="#ff8674" d="M30 2h4v5h5v4h-5v5h-4v-5h-5V7h5z" />
                <path fill="#59e2b3" d="M36 30h3v4h4v3h-4v4h-3v-4h-4v-3h4z" />
              </svg>
            </h1>
            <p>{t("login.intro")}</p>
            <label htmlFor="email">{t("field.email")}</label>
            <div className="login-field">
              <Mail />
              <input id="email" name="email" type="email" required autoComplete="email" spellCheck={false}
                placeholder={t("login.emailHint")} readOnly={busy} />
            </div>
            <label htmlFor="password">{t("field.password")}</label>
            <div className="login-field">
              <Lock />
              <input id="password" name="password" type={visible ? "text" : "password"} required
                autoComplete="current-password" placeholder={t("login.passwordHint")} readOnly={busy} />
              <button type="button" aria-label={t(visible ? "login.hide" : "login.show")} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <p role="alert">{t(error)}</p>}
            <button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? t("login.busy") : t("login.submit")}
              {busy ? <span className="login-progress" aria-hidden="true"><i /><i /><i /></span> : <ArrowRight />}
            </button>
            <button type="button" className="login-help" aria-expanded={help} aria-controls="login-help" onClick={() => setHelp(!help)}>
              {t("login.help")}
            </button>
            <p id="login-help" hidden={!help}>{t("login.instructions")}</p>
          </form>
        )}
      </main>
    </div>
  );
}
