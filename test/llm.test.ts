import { fauxAssistantMessage, fauxText, fauxThinking } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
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
