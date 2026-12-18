import { FilePenLine } from "lucide-react";
import { useEffect, useEffectEvent, type RefObject } from "react";
import { useT } from "../i18n";

// Each turn mounts a fresh reader. Start advancing only once the next turn or result is available.
function useAutoAdvance({ duration, advance, reader }: Props) {
  const finish = useEffectEvent(advance);
  // Follow the text inside the speech only. Leave the first and last lines in view
  // long enough to read. Never take the reader backwards after a manual scroll.
  const follow = useEffectEvent((elapsed: number) => {
    const el = reader.current;
    if (!duration || !el || el.scrollHeight <= el.clientHeight || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const line = parseFloat(getComputedStyle(el).lineHeight);
    const progress = (elapsed / duration) * el.scrollHeight - el.clientHeight / 2;
    const top = Math.floor(progress / line) * line;
    if (top > el.scrollTop) el.scrollTop = top;
  });
  useEffect(() => {
    if (!duration) return;
    const deadline = performance.now() + duration;
    let timer: number;
    const tick = () => {
      const ms = deadline - performance.now();
      if (ms <= 0) return finish();
      follow(duration - ms);
      timer = window.setTimeout(tick, Math.min(1000, ms));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [duration]);
}

type Props = {
  reader: RefObject<HTMLQuoteElement | null>;
  thinking: number;
  laterRound?: number;
  disconnected: boolean;
  ended: boolean;
  generating: boolean;
  duration?: number;
  replay?: { current: number; total: number };
  advance: () => void;
};

export function Playback(props: Props) {
  const { thinking, laterRound, disconnected, ended, generating, duration, replay } = props;
  const t = useT();
  useAutoAdvance(props);
  const done = ended && !duration;
  const mode = disconnected ? "session.connectionLost"
    : generating ? "room.generating"
    : ended && !replay ? "room.finished"
    : replay ? "room.replaying" : "room.live";
  const waiting = thinking ? "room.wait" : "room.processing";
  return (
    <div className="playback">
      <div className="playback-mode" role="status">
        <strong>
          {generating ? <FilePenLine aria-hidden="true" /> : (
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
              <path d={done ? "M2 2h12v12H2z" : "M2 1h3v2h3v2h3v2h3v2h-3v2H8v2H5v2H2z"} />
            </svg>
          )}
          {t(mode)}
        </strong>
        {replay && (
          <span className="playback-thinking">
            {t("room.turnOf", { current: String(replay.current), total: String(replay.total) })}
          </span>
        )}
        {thinking > 0 && (
          <span className="playback-thinking">
            {laterRound && t("session.round", { round: String(laterRound) }) + " · "}
            {t("room.thinkingCount", { count: String(thinking) })}
          </span>
        )}
      </div>
      {!done && !duration && !generating && !disconnected && <p>{t(waiting)}</p>}
    </div>
  );
}
