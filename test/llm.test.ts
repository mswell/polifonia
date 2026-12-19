import { fauxAssistantMessage, fauxText, fauxThinking } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openDb } from "../src/server/db.ts";
import { createLlm, PROVIDER_KINDS } from "../src/server/llm.ts";
import { fakeEnv, makeFaux, SECRET } from "./helpers.ts";

function llmWithFaux() {
  const f = makeFaux();
  const llm = createLlm(openDb(":memory:"), SECRET, {
    extraProviders: [f.kind],
    authContext: fakeEnv({ FAUX_API_KEY: "k" }),
  });
  return { llm, ...f };
}

describe("complete", () => {
  it("returns only the answer text, with tokens and cost", async () => {
    const { llm, faux } = llmWithFaux();
    faux.setResponses([fauxAssistantMessage([fauxThinking("secret plan"), fauxText("The answer.")])]);

    const res = await llm.complete({ provider: "faux", model: "faux-strong" }, { system: "Be brief.", prompt: "Question?", reasoning: "low", maxTokens: 500 });
    expect(res.text).toBe("The answer.");
    expect(res.inputTokens).toBeGreaterThan(0);
    expect(res.outputTokens).toBeGreaterThan(0);
    expect(res.cost).toBeGreaterThan(0);
    expect(res.costUnknown).toBe(false);
  });

  it("flags unknown cost for a zero-priced model that is not :free", async () => {
    const { llm, faux } = llmWithFaux();
    faux.setResponses([fauxAssistantMessage("a"), fauxAssistantMessage("b")]);
    const opts = { prompt: "Hi", reasoning: "off" as const };
    expect((await llm.complete({ provider: "faux", model: "faux-router" }, opts)).costUnknown).toBe(true);
    expect((await llm.complete({ provider: "faux", model: "faux-gift:free" }, opts)).costUnknown).toBe(false);
  });

  it("throws the provider's error", async () => {
    const { llm, faux } = llmWithFaux();
    faux.setResponses([fauxAssistantMessage("", { stopReason: "error", errorMessage: "rate limited" })]);
    await expect(llm.complete({ provider: "faux", model: "faux-strong" }, { prompt: "Hi", reasoning: "off" })).rejects.toThrow(
      "rate limited",
    );
  });
});

describe("recommended models", () => {
  it("all exist in the pinned pi-ai catalog", () => {
    const llm = createLlm(openDb(":memory:"), SECRET, { authContext: fakeEnv() });
    for (const kind of PROVIDER_KINDS)
      for (const id of [...kind.strong, ...kind.intermediate])
        expect(llm.catalog(kind.id, id).map((m) => m.id), `${kind.id}/${id}`).toContain(id);
  });
});

describe("OpenRouter response pricing", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function complete(model: string, stream: string) {
    vi.stubGlobal("fetch", async () => new Response(stream, { headers: { "content-type": "text/event-stream" } }));
    const llm = createLlm(openDb(":memory:"), SECRET, { authContext: fakeEnv({ OPENROUTER_API_KEY: "test" }) });
    await llm.ready;
    return llm.complete({ provider: "openrouter", model }, { prompt: "Hi", reasoning: "off" });
  }

  const flash = "google/gemini-3.1-flash-lite";
  function chat(cost?: unknown) {
    const usage = { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110, cost };
    const final = { choices: [], usage };
    return [
      { choices: [{ index: 0, delta: { role: "assistant", content: "OK" }, finish_reason: "stop" }] },
      final, final,
    ].map((chunk) => `data: ${JSON.stringify({ id: "gen-test", object: "chat.completion.chunk", ...chunk })}\n\n`).join("") + "data: [DONE]\n\n";
  }

  it("counts repeated final usage once even when the catalog gives a different price", async () => {
    expect(await complete(flash, chat(0.015))).toMatchObject({
      text: "OK", inputTokens: 100, outputTokens: 10, cost: 0.015, costUnknown: false,
    });
  });

  it("treats a reported zero as known even without a catalog price", async () => {
    expect(await complete("openrouter/auto", chat(0))).toMatchObject({ cost: 0, costUnknown: false });
    expect(await complete(flash, chat(0))).toMatchObject({ cost: 0, costUnknown: false });
  });

  it.each([undefined, null, -1, "0.05"])("falls back to catalog pricing for %s", async (cost) => {
    const priced = await complete(flash, chat(cost));
    expect(priced.cost).toBeCloseTo((100 * 0.25 + 10 * 1.5) / 1e6, 10);
    expect(priced.costUnknown).toBe(false);
    expect(await complete("openrouter/auto", chat(cost))).toMatchObject({ cost: 0, costUnknown: true });
  });

  it("uses the final message_delta price for Anthropic models routed through OpenRouter", async () => {
    const stream = [
      { type: "message_start", message: { id: "gen-test", role: "assistant", usage: { input_tokens: 100, output_tokens: 0 } } },
      { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "OK" } },
      { type: "content_block_stop", index: 0 },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 10, cost: 0.012345 } },
      { type: "message_stop" },
    ].map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
    expect(await complete("anthropic/claude-haiku-5.5", stream)).toMatchObject({
      text: "OK", inputTokens: 100, outputTokens: 10, cost: 0.012345, costUnknown: false,
    });
  });
});
