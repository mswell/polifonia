"""PROTÓTIPO DESCARTÁVEL: as Sessões do Polifonia saem úteis ou rasas?

Responde ao ticket "Protótipo: as Sessões saem úteis ou rasas?" (mswell/polifonia#6).
Não é código de produto. Vive numa branch descartável.

Para cada Tema em temas.txt, roda:
  - uma Sessão (Mesa de segurança, protocolo do HANDOFF.md) via ADK + LiteLLM -> OpenRouter;
  - uma linha de base: o mesmo Tema num único prompt a um modelo forte.
Grava A.md e B.md (Síntese e linha de base, em ordem aleatória) para avaliação às cegas.

Uso:
  export OPENROUTER_API_KEY=...       # chave com limite de US$ 20 no painel do OpenRouter
  .venv/bin/python sessao.py          # roda de verdade
  .venv/bin/python sessao.py --seco   # respostas falsas, sem chave e sem custo (testa o encanamento)
"""

import asyncio, json, random, sys, time, uuid
from pathlib import Path

import litellm
from litellm.integrations.custom_logger import CustomLogger
from google.adk.agents import LlmAgent
from google.adk.models.lite_llm import LiteLlm
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

SECO = "--seco" in sys.argv
AQUI = Path(__file__).parent
SAIDA = AQUI / "saida"  # PROTÓTIPO: pode apagar

# Cada Persona num fornecedor diferente, para gerar divergência real.
PERSONAS = {
    "Red team": ("openrouter/anthropic/claude-sonnet-5.5",
        "Atacante profissional. Valoriza achar o caminho real de exploração antes do adversário. "
        "Desconfia de controles que só existem no papel e de 'ninguém vai tentar isso'. Tom direto, concreto, com cenários de ataque."),
    "Blue team": ("openrouter/openai/gpt-5.6-terra",
        "Defensor que opera detecção e resposta. Valoriza o que dá para monitorar e sustentar com o time que existe. "
        "Desconfia de soluções que geram alerta demais ou dependem de herói. Tom pragmático, fala de custo operacional."),
    "GRC": ("openrouter/google/gemini-4-argon",
        "Governança, risco e compliance. Valoriza risco documentado, dono claro e evidência para auditoria. "
        "Desconfia de decisões sem registro e de 'depois a gente formaliza'. Tom cuidadoso, cita frameworks quando ajudam."),
    "Dono do negócio": ("openrouter/deepseek/deepseek-v4-pro-0813",
        "Responde pelo resultado do produto e pelo caixa. Valoriza velocidade, cliente e custo. "
        "Desconfia de segurança que trava entrega sem mostrar o risco em dinheiro. Tom objetivo, pergunta 'quanto custa e o que ganho'."),
}
MODERADOR = "openrouter/anthropic/claude-haiku-5.5"   # barato
SINTESE = "openrouter/anthropic/claude-opus-5.5"      # forte
BASE = SINTESE                                         # linha de base usa o mesmo modelo da Síntese, para ser justo
MAX_CRITICAS = 3                                       # rodadas de crítica cruzada depois da abertura

# --- custo e tempo de cada chamada, via callback do LiteLLM ---
CHAMADAS = []
class _Registra(CustomLogger):
    def _anota(self, kwargs, start_time, end_time):
        CHAMADAS.append({"modelo": kwargs.get("model"), "custo": kwargs.get("response_cost") or 0.0,
                         "seg": (end_time - start_time).total_seconds()})
    def log_success_event(self, kwargs, response_obj, start_time, end_time):
        self._anota(kwargs, start_time, end_time)
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        self._anota(kwargs, start_time, end_time)
litellm.callbacks = [_Registra()]

def _modelo(nome):
    extra = {"mock_response": f"[resposta falsa de {nome}]"} if SECO else {}
    return LiteLlm(model=nome, **extra)

async def pergunta(nome_agente, modelo, instrucao, texto):
    """Uma chamada isolada a um agente ADK (sessão nova, sem histórico)."""
    agente = LlmAgent(name="a" + uuid.uuid4().hex[:8], model=_modelo(modelo), instruction=instrucao)
    sessoes = InMemorySessionService()
    runner = Runner(agent=agente, app_name="polifonia", session_service=sessoes)
    s = await sessoes.create_session(app_name="polifonia", user_id="u")
    msg = types.Content(role="user", parts=[types.Part(text=texto)])
    resposta = ""
    async for ev in runner.run_async(user_id="u", session_id=s.id, new_message=msg):
        if ev.is_final_response() and ev.content and ev.content.parts:
            resposta = "".join(p.text or "" for p in ev.content.parts)
    return resposta.strip()

def instrucao_persona(nome, carta):
    return (f"Você é a Persona '{nome}' numa Mesa de segurança que discute um Tema. {carta}\n"
            "Fale em português, em até 250 palavras. Defenda sua posição com argumentos concretos. "
            "Não concorde por educação: se discordar, diga de quem e por quê. Não repita o que já foi dito.")

def transcricao_texto(falas):
    return "\n\n".join(f"**{quem}** (rodada {r}): {txt}" for r, quem, txt in falas)

async def sessao(tema):
    falas = []  # (rodada, quem, texto)
    # 1. Opinião independente: em paralelo, ninguém vê ninguém.
    abertura = await asyncio.gather(*[
        pergunta(n, m, instrucao_persona(n, c), f"Tema: {tema}\n\nDê sua posição inicial.")
        for n, (m, c) in PERSONAS.items()])
    falas += [(1, n, t) for n, t in zip(PERSONAS, abertura)]
    provocacao = ""
    resumos = []
    # 2. Crítica cruzada e réplica, com o Moderador decidindo se continua.
    for rodada in range(2, 2 + MAX_CRITICAS):
        hist = transcricao_texto(falas)
        novas = await asyncio.gather(*[
            pergunta(n, m, instrucao_persona(n, c),
                     f"Tema: {tema}\n\nTranscrição até aqui:\n{hist}\n\n"
                     f"{('Moderador: ' + provocacao) if provocacao else ''}\n\n"
                     "Rodada de crítica: aponte onde discorda das outras Personas e responda às críticas feitas a você.")
            for n, (m, c) in PERSONAS.items()])
        falas += [(rodada, n, t) for n, t in zip(PERSONAS, novas)]
        dec = await pergunta("Moderador", MODERADOR,
            "Você é o Moderador de uma Mesa. Responda APENAS um JSON: "
            '{"resumo": "<resumo da rodada em 3 linhas>", "continuar": true|false, "provocacao": "<pergunta para a próxima rodada>"}. '
            "Continue se há divergência relevante não resolvida OU se todos concordaram rápido demais (aí cobre divergência na provocação).",
            f"Tema: {tema}\n\nTranscrição:\n{transcricao_texto(falas)}")
        try:
            d = json.loads(dec[dec.find("{"): dec.rfind("}") + 1])
        except ValueError:
            d = {"resumo": dec, "continuar": False, "provocacao": ""}
        resumos.append((rodada, d.get("resumo", "")))
        provocacao = d.get("provocacao", "")
        if not d.get("continuar"):
            break
    # 3. Síntese.
    sintese = await pergunta("Síntese", SINTESE,
        "Você escreve a Síntese de uma Sessão de uma Mesa de segurança, em português. Seções: "
        "Consensos; Divergências (quem defende o quê); Riscos; Perguntas em aberto; Recomendação. "
        "Separe fato de opinião. Não invente posições que não aparecem na transcrição.",
        f"Tema: {tema}\n\nTranscrição completa:\n{transcricao_texto(falas)}")
    return falas, resumos, sintese

async def linha_de_base(tema):
    return await pergunta("Base", BASE,
        "Responda em português.",
        f"Analise o tema abaixo como um time de segurança (red team, blue team, GRC e dono do negócio) faria, e entregue: "
        f"Consensos; Divergências; Riscos; Perguntas em aberto; Recomendação.\n\nTema: {tema}")

async def main():
    temas = [t.strip() for t in (AQUI / "temas.txt").read_text().splitlines() if t.strip() and not t.startswith("#")]
    SAIDA.mkdir(exist_ok=True)
    custos = []
    for i, tema in enumerate(temas, 1):
        pasta = SAIDA / f"tema-{i}"; pasta.mkdir(exist_ok=True)
        n0, t0 = len(CHAMADAS), time.time()
        falas, resumos, sintese = await sessao(tema)
        t_sessao, n1 = time.time() - t0, len(CHAMADAS)
        base = await linha_de_base(tema)
        c_sessao = sum(c["custo"] for c in CHAMADAS[n0:n1])
        c_base = sum(c["custo"] for c in CHAMADAS[n1:])
        rodadas = max(r for r, _, _ in falas)
        custos.append(f"| {i} | {rodadas} | {n1 - n0} | US$ {c_sessao:.3f} | {t_sessao:.0f} s | US$ {c_base:.3f} |")
        # Avaliação às cegas: A/B em ordem aleatória, gabarito separado.
        par = [("sessao", sintese), ("base", base)]
        random.shuffle(par)
        for letra, (_, txt) in zip("AB", par):
            (pasta / f"{letra}.md").write_text(f"# Tema {i}, resposta {letra}\n\n> {tema}\n\n{txt}\n")
        (pasta / "gabarito.json").write_text(json.dumps({"A": par[0][0], "B": par[1][0]}))
        (pasta / "transcricao.md").write_text(
            f"# Tema {i}: transcrição da Sessão (leia DEPOIS de dar as notas)\n\n> {tema}\n\n"
            + transcricao_texto(falas) + "\n\n## Moderador\n\n"
            + "\n".join(f"- rodada {r}: {s}" for r, s in resumos) + f"\n\n## Síntese\n\n{sintese}\n")
        print(f"tema {i}: {rodadas} rodadas, US$ {c_sessao:.3f}, {t_sessao:.0f} s")
    (SAIDA / "custos.md").write_text(
        "| Tema | Rodadas | Chamadas | Custo da Sessão | Tempo da Sessão | Custo da base |\n|---|---|---|---|---|---|\n"
        + "\n".join(custos) + f"\n\nTotal gasto: US$ {sum(c['custo'] for c in CHAMADAS):.3f}\n"
        # ponytail: LiteLLM não conhece o preço de modelos muito novos; aí o painel do OpenRouter é a fonte.
        + ("\n**Atenção:** algumas chamadas vieram com custo 0 (modelo sem preço no LiteLLM). "
           "Confira o gasto real em https://openrouter.ai/activity.\n"
           if not SECO and any(c["custo"] == 0 for c in CHAMADAS) else ""))
    print(f"pronto: {SAIDA}")

if __name__ == "__main__":
    asyncio.run(main())
