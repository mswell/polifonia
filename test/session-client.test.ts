import { afterEach, expect, it, vi } from "vitest";
import { apply, empty, subscribe } from "../src/web/session/events";

class Stream extends EventTarget {
  close = vi.fn();
  onerror?: () => void;
  send(type: string, seq: number, data: unknown) {
    if (!this.close.mock.calls.length)
      this.dispatchEvent(new MessageEvent(type, { lastEventId: String(seq), data: JSON.stringify(data) }));
  }
}

function mockStreams() {
  const streams: Stream[] = [];
  vi.stubGlobal("EventSource", class extends Stream {
    constructor() {
      super();
      streams.push(this);
    }
  });
  return streams;
}

afterEach(() => vi.unstubAllGlobals());

it("reopens a Session with its recovered Synthesis and final cost after the Rounds ended", () => {
  const streams = mockStreams();
  let state = empty;
  const error = vi.fn();
  subscribe("id", (event) => { state = apply(state, event); }, error);
  const [source] = streams;
  source.send("session.started", 1, { topic: "Topic", personas: [] });
  source.send("round.started", 2, { round: 1 });
  source.send("turn", 3, { round: 1, text: "Try a pilot" });
  source.send("session.ended", 4, { reason: "moderator" });
  source.send("synthesis", 5, { consensus: [{ text: "Pilot" }] });
  source.send("cost", 6, { total: 0.12 });
  source.send("stream.complete", 6, {});
  expect(state).toMatchObject({
    ended: "moderator",
    rounds: [{ turns: [{ text: "Try a pilot" }] }],
    synthesis: { consensus: [{ text: "Pilot" }] },
    cost: { total: 0.12 },
  });
  expect(source.close).toHaveBeenCalledOnce();
  expect(error).not.toHaveBeenCalledWith(true);
});

it("shows live turns, reports a dropped connection and ignores replayed Rounds on retry", () => {
  const streams = mockStreams();
  let state = empty;
  const error = vi.fn();
  const connect = () => {
    subscribe("id", (event) => { state = apply(state, event); }, error);
    const source = streams.at(-1)!;
    source.send("round.started", 1, { round: 1 });
    source.send("turn", 2, { round: 1, text: "First" });
    return source;
  };
  const first = connect();
  expect(state.rounds[0].turns).toHaveLength(1);
  first.send("session.ended", 3, { reason: "failure" });
  expect(state.ended).toBeUndefined();
  first.onerror!();
  expect(first.close).toHaveBeenCalledOnce();
  expect(error).toHaveBeenLastCalledWith(true);
  const second = connect();
  second.send("session.ended", 3, { reason: "failure" });
  second.send("stream.complete", 3, {});
  expect(state.rounds).toMatchObject([{ turns: [{ text: "First" }] }]);
  expect(state.ended).toBe("failure");
  expect(state.synthesis).toBeUndefined();
  expect(error).toHaveBeenLastCalledWith(false);
  expect(second.close).toHaveBeenCalledOnce();
});
