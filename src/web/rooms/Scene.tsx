import { memo, useId } from "react";
import { rooms, isRoom, type Room } from "../../rooms";
import { useT } from "../i18n";
import cafe from "./art/cafe.svg?raw";
import mirante from "./art/mirante.svg?raw";
import farol from "./art/farol.svg?raw";
import "./scene.css";

// Only static, bundled artwork enters the SVG layer. Session text is rendered by React.
const backgrounds = { mirante, cafe, farol };
const files = import.meta.glob<string>(["./art/*.svg", "!./art/mirante.svg", "!./art/cafe.svg", "!./art/farol.svg"], {
  eager: true,
  query: "?url",
  import: "default",
});
const sprites = import.meta.glob<string>("./art/seat*.svg", { eager: true, query: "?raw", import: "default" });
function actorSprite(seat: number) {
  return sprites[`./art/seat${seat}.svg`].replace(
    "<svg ",
    '<svg x="-46" y="-124" width="92" height="126" overflow="visible" ',
  );
}

const positions = {
  mirante: [
    [257, 224],
    [545, 224],
    [216, 385],
    [590, 384],
  ],
  cafe: [
    [281, 229],
    [522, 229],
    [215, 376],
    [587, 376],
  ],
  farol: [
    [285, 237],
    [515, 237],
    [222, 382],
    [578, 382],
  ],
};
const crowded = [
  [258, 217],
  [542, 217],
  [230, 411],
  [570, 411],
  [100, 304],
  [700, 304],
];
const examples = ["Lia", "Bento", "Sol", "Ivo"].map((name) => ({ name }));
const colors = ["#ff806c", "#59d4ff", "#ffcf4a", "#55edbd", "#d8a2ff", "#ff86ba"];

export function lastRoom(id: string, initial: Room = "mirante"): Room {
  try {
    const value = localStorage.getItem("room:" + id);
    if (isRoom(value)) return value;
  } catch {
    /* Storage can be disabled. */
  }
  return initial;
}

export function Portrait({ seat }: { seat: number }) {
  return <img alt="" className="pixel-person" src={files[`./art/seat${seat % 6}.svg`]} />;
}

export function Pixel({ icon }: { icon: "check" | "split" | "file" | "coin" | "undo" | Room }) {
  const asset = isRoom(icon) ? icon + "-badge" : icon;
  return <img className="pixel-icon" alt="" src={files[`./art/${asset}.svg`]} />;
}

export function RoomTabs({ room, onChange }: { room: Room; onChange: (room: Room) => void }) {
  const t = useT();
  return (
    <div className="room-tabs" role="group" aria-label={t("room.switch")}>
      {rooms.map((r) => (
        <button key={r} type="button" aria-pressed={room === r} onClick={() => onChange(r)}>
          {t(`room.${r}.short`)}
        </button>
      ))}
    </div>
  );
}

const SetDesign = memo(function SetDesign({ room }: { room: Room }) {
  // Gradient and clip IDs must stay unique across previews and the hidden print tree.
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const svg = backgrounds[room].replaceAll('id="', 'id="' + id).replaceAll("url(#", "url(#" + id);
  return <g dangerouslySetInnerHTML={{ __html: svg }} />;
});

function shorten(text: string, limit: number) {
  const chars = Array.from(text.trim());
  return chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : chars.join("");
}

type SceneProps = {
  room: Room;
  people?: { name: string }[];
  active?: number;
  speech?: string;
  pending?: number[];
  lit?: number[];
  result?: "partial" | "complete";
  paused?: boolean;
  welcome?: boolean;
  selectable?: number[];
  onSeat?: (seat: number) => void;
};

export function Scene({
  room,
  people = examples,
  active = -1,
  speech,
  pending = [],
  lit = [],
  result,
  paused,
  welcome,
  selectable,
  onSeat,
}: SceneProps) {
  const t = useT();
  const points = people.length > 4 ? crowded : positions[room];
  const spots = new Set(result === "complete" ? people.map((_, i) => i % 4) : lit.map((n) => n % 4));
  const scale = people.length > 4 ? 0.84 : 0.98;
  const slots = people.map((p, i) => ({ ...p, i })).sort((a, b) => Number(a.i === active) - Number(b.i === active));
  return (
    <svg
      className="room-scene"
      viewBox="0 0 800 540"
      strokeLinejoin="round"
      role="img"
      aria-label={t(`room.${room}`)}
      data-paused={paused}
      data-speaker={active < 0 ? undefined : active % 4}
      data-lit={[...spots].join(" ")}
    >
      <SetDesign room={room} />
      {slots.map(({ name, i }) => {
        const [x, y] = points[i];
        const clickable = onSeat && (!selectable || selectable.includes(i));
        const hot = i === active;
        const partial = result === "partial";
        // Keep the front row's balloons clear of the name plates behind it.
        const front = i === 2 || i === 3;
        const balloonX = front && people.length <= 4 ? (i === 2 ? 118 : 682) - x : 0;
        const balloonY = front && people.length <= 4 ? -180 : -157;
        const width = Math.max(94, Math.min(170, 14 + 10 * Array.from(name).length));
        return (
          <g
            key={i}
            className="room-actor"
            data-active={hot}
            transform={`translate(${x} ${y}) scale(${scale})`}
            data-selectable={clickable}
            onClick={clickable ? () => onSeat(i) : undefined}
          >
            <title>{name}</title>
            <ellipse rx="39" ry="12" fill="#27142f77" stroke={hot ? colors[i] : "none"} strokeWidth="5" />
            <g dangerouslySetInnerHTML={{ __html: actorSprite(i) }} />
            <rect
              x={-width / 2}
              y="13"
              width={width}
              height="29"
              rx="14"
              fill="#211934"
              stroke={colors[i]}
              strokeWidth="1.5"
            />
            <text textAnchor="middle" fontSize="16" y="33" fill={colors[i]}>
              {shorten(name, 15)}
            </text>
            {welcome && (
              <g transform={`translate(${front ? (i === 2 ? -35 : 35) : 0} -144)`}>
                <path className="login-heart" style={{ animationDelay: i * 65 + "ms" }}
                  stroke="#251d39" strokeWidth="3" fill="#ff786d"
                  d="M-14 -9h4v-4h7v4h6v-4h7v4h4v10h-4v4H6v4H2v4h-4V9h-4V5h-4V1h-4z" />
              </g>
            )}
            {result ? (
              <g transform={`translate(${front && people.length <= 4 ? (i === 2 ? -42 : 42) : 0} -143)`}>
                <g className="stamp" style={{ animationDelay: i * 120 + "ms" }}>
                  <path fill="#211934" d="M-23 -17h46v36H6l-6 6 -6 -6h-17Z" />
                  <path fill={partial ? "#ffdb97" : "#80f7c5"} d="M-19 -13h38v28h-38Z" />
                  <path
                    fill="#211934"
                    d={
                      partial
                        ? "M-9 -10H7v4h3v7H4v4h-5v-7h5v-4h-5v4h-5ZM-2 8h5v5h-5Z"
                        : "M-11 -2h5v5h4v-4h4v-4h4v-4h5v7H7v4H3v4h-4v4h-5V6h-5Z"
                    }
                  />
                </g>
              </g>
            ) : hot && speech ? (
              <g transform={`translate(${balloonX} ${balloonY})`} className="bubble">
                <path
                  d="M-94 -21h188v4h4v34h-4v4H9L0 30l-9-9h-85v-4h-4v-34h4Z"
                  fill="#fff6da"
                  stroke="#211934"
                  strokeWidth="4"
                />
                <text fontSize="18" textAnchor="middle" y="6" fill="#211934">
                  {shorten(speech.replace(/[*_#]/g, ""), 16)}
                </text>
              </g>
            ) : (
              pending.includes(i) && (
                <g transform="translate(0 -142)">
                  <rect x="-31" y="-13" width="62" height="26" rx="10" fill="#211934" />
                  {[-12, 0, 12].map((x, k) => (
                    <rect
                      key={k}
                      x={x - 3}
                      y="-3"
                      width="6"
                      height="6"
                      fill="#fff0cd"
                      className="typing-dot"
                      style={{ animationDelay: k * 130 + "ms" }}
                    />
                  ))}
                </g>
              )
            )}
          </g>
        );
      })}
    </svg>
  );
}
