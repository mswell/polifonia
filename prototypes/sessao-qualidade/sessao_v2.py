"""PROTÓTIPO DESCARTÁVEL: a Sessão v2 vence a linha de base?

Responde ao ticket "Protótipo: a Sessão v2 vence a linha de base?" (mswell/polifonia#11).
Não é código de produto. Parte de sessao.py (v1) e muda só o protocolo:

  1. Personas em modelos fortes (um fornecedor por Persona).
  2. Personas com conflito de interesse explícito (o que cada uma ganha ou perde).
  3. Moderador mais forte que encerra de fato: só continua se a última Rodada trouxe argumento novo.
  4. Rodadas recebem o resumo do Moderador (posição de cada Persona + choques abertos), não a transcrição.
  5. Síntese limitada em tamanho e obrigada a dizer quem discorda de quem.

Para ser justo, a linha de base recebe o MESMO formato e o MESMO limite de tamanho da Síntese.

Uso:
  .venv/bin/python sessao_v2.py          # roda de verdade (OPENROUTER_API_KEY no ambiente)
  .venv/bin/python sessao_v2.py --seco   # respostas falsas, sem custo
"""

import asyncio, json, os, random, sys, time, urllib.request
from pathlib import Path

import sessao as v1  # reaproveita pergunta(), o registro de custo e o modo --seco

AQUI = Path(__file__).parent
SAIDA = AQUI / "saida-v2"  # PROTÓTIPO: pode apagar
TETO_US = 5.0              # orçamento do ticket

PERSONAS = {
    "Red team": ("openrouter/anthropic/claude-opus-5.5",
        "Atacante profissional. Valoriza achar o caminho real de exploração antes do adversário. "
        "Desconfia de controles que só existem no papel. "
        "Conflito de interesse: seu prestígio e seu orçamento crescem quando a empresa testa mais e expõe mais falhas; "
        "você perde relevância se a decisão for 'não testar agora'."),
    "Blue team": ("openrouter/openai/gpt-5.6-sol",
        "Defensor que opera detecção e resposta com um time pequeno. "
        "Conflito de interesse: é você quem acorda de madrugada para triar relatório, corrigir e responder incidente; "
        "toda iniciativa nova vira fila no seu time, e você é cobrado se algo vazar."),
    "GRC": ("openrouter/google/gemini-4-argon",
        "Governança, risco e compliance. Valoriza risco documentado, dono claro e evidência para auditoria. "
        "Conflito de interesse: você responde ao auditor e ao cliente enterprise no questionário de segurança; "
        "prefere o que gera papel aceito por auditor, mesmo que ache menos falhas."),
    "Dono do negócio": ("openrouter/deepseek/deepseek-v4-pro-0813",
        "Responde pelo resultado do produto e pelo caixa. "
        "Conflito de interesse: sua meta do trimestre é receita e prazo de entrega; cada real e cada sprint gastos em segurança "
        "saem da sua meta, e você só aceita se enxergar o risco em dinheiro ou um contrato que depende disso."),
}
MODERADOR = "openrouter/anthropic/claude-sonnet-5.5"  # v1 usava Haiku e nunca encerrava
SINTESE = "openrouter/anthropic/claude-opus-5.5"
BASE = SINTESE
MAX_CRITICAS = 3

FORMATO = (
    "Entregue em português, em NO MÁXIMO 450 palavras, com estas seções: "
    "Consensos; Divergências (para cada uma: quem discorda de quem, sobre o quê, e o argumento mais forte de cada lado); "
    "Riscos; Perguntas em aberto; Recomendação (uma decisão clara, com a condição que a faria mudar). "
    "Não dilua discordância em consenso. Separe fato de opinião.")

def instrucao_persona(nome, carta):
    return (f"Você é a Persona '{nome}' numa Mesa de segurança que discute um Tema. {carta}\n"
            "Fale em português, em até 200 palavras. Defenda a posição que seu interesse e sua experiência sustentam, "
            "com argumentos concretos. Não concorde por educação: se discordar, diga de quem e por quê. "
            "Não repita argumentos já registrados; traga algo novo ou ceda explicitamente.")

async def moderar(tema, rodada, falas_da_rodada, resumo_anterior):
    txt = "\n\n".join(f"**{n}**: {t}" for n, t in falas_da_rodada)
    dec = await v1.pergunta("Moderador", MODERADOR,
        "Você é o Moderador de uma Mesa. Responda APENAS um JSON: "
        '{"posicoes": {"<Persona>": "<posição atual e argumento principal, 2 linhas>"}, '
        '"choques": ["<quem x quem: sobre o quê>"], '
        '"argumentos_novos": ["<argumento que NÃO estava no resumo anterior>"], '
        '"continuar": true|false, "provocacao": "<pergunta para a próxima Rodada>"}. '
        "Seja rigoroso: reformular o mesmo ponto não é argumento novo. "
        "Encerre (continuar=false) se a Rodada não trouxe argumento novo relevante. "
        "Na abertura (rodada 1), continue se houver choque; se todos concordarem, provoque a divergência.",
        f"Tema: {tema}\n\nResumo anterior:\n{resumo_anterior or '(nenhum, é a abertura)'}\n\nFalas da rodada {rodada}:\n{txt}")
    try:
        d = json.loads(dec[dec.find("{"): dec.rfind("}") + 1])
    except ValueError:
        d = {"posicoes": {}, "choques": [], "argumentos_novos": [], "continuar": False, "provocacao": "", "bruto": dec}
    if rodada > 1 and not d.get("argumentos_novos"):
        d["continuar"] = False  # ponytail: trava dura, o Moderador da v1 sempre pedia mais uma
    return d

def resumo_texto(d):
    pos = "\n".join(f"- {n}: {p}" for n, p in d.get("posicoes", {}).items())
    ch = "\n".join(f"- {c}" for c in d.get("choques", []))
    return f"Posições:\n{pos or d.get('bruto', '')}\n\nChoques abertos:\n{ch or '- nenhum'}"

async def sessao(tema):
    falas, decisoes = [], []
    abertura = await asyncio.gather(*[
        v1.pergunta(n, m, instrucao_persona(n, c), f"Tema: {tema}\n\nDê sua posição inicial.")
        for n, (m, c) in PERSONAS.items()])
    falas += [(1, n, t) for n, t in zip(PERSONAS, abertura)]
    d = await moderar(tema, 1, list(zip(PERSONAS, abertura)), "")
    decisoes.append((1, d))
    ultima = dict(zip(PERSONAS, abertura))
    for rodada in range(2, 2 + MAX_CRITICAS):
        if not d.get("continuar"):
            break
        resumo = resumo_texto(d)
        novas = await asyncio.gather(*[
            v1.pergunta(n, m, instrucao_persona(n, c),
                f"Tema: {tema}\n\nResumo do Moderador:\n{resumo}\n\nSua última fala:\n{ultima[n]}\n\n"
                f"Moderador pergunta: {d.get('provocacao', '')}\n\n"
                "Rodada de crítica: ataque o ponto mais fraco de quem discorda de você e responda às críticas feitas a você.")
            for n, (m, c) in PERSONAS.items()])
        falas += [(rodada, n, t) for n, t in zip(PERSONAS, novas)]
        ultima = dict(zip(PERSONAS, novas))
        d = await moderar(tema, rodada, list(zip(PERSONAS, novas)), resumo)
        decisoes.append((rodada, d))
    sintese = await v1.pergunta("Síntese", SINTESE,
        "Você escreve a Síntese de uma Sessão de uma Mesa de segurança. " + FORMATO +
        " Não invente posições que não aparecem na transcrição; atribua cada posição à Persona que a defendeu.",
        f"Tema: {tema}\n\nTranscrição completa:\n{v1.transcricao_texto(falas)}")
    return falas, decisoes, sintese

async def linha_de_base(tema):
    return await v1.pergunta("Base", BASE, "Responda em português.",
        "Analise o tema abaixo como um time de segurança (red team, blue team, GRC e dono do negócio, "
        f"cada um com seus interesses) faria. {FORMATO}\n\nTema: {tema}")

def gasto_openrouter():
    """Uso acumulado da chave, em US$ (fonte de verdade: o LiteLLM não sabe o preço de modelos novos)."""
    if v1.SECO:
        return 0.0
    req = urllib.request.Request("https://openrouter.ai/api/v1/key",
                                 headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"})
    return json.load(urllib.request.urlopen(req))["data"]["usage"]

async def main():
    temas = [t.strip() for t in (AQUI / "temas-v2.txt").read_text().splitlines() if t.strip() and not t.startswith("#")]
    SAIDA.mkdir(exist_ok=True)
    inicio, linhas = gasto_openrouter(), []
    for i, tema in enumerate(temas, 1):
        if gasto_openrouter() - inicio > TETO_US - 1.0:
            print(f"parando antes do tema {i}: perto do teto de US$ {TETO_US}"); break
        pasta = SAIDA / f"tema-{i}"; pasta.mkdir(exist_ok=True)
        g0, n0, t0 = gasto_openrouter(), len(v1.CHAMADAS), time.time()
        falas, decisoes, sintese = await sessao(tema)
        t_sessao, n1, g1 = time.time() - t0, len(v1.CHAMADAS), gasto_openrouter()
        base = await linha_de_base(tema)
        g2 = gasto_openrouter()
        rodadas = max(r for r, _, _ in falas)
        linhas.append(f"| {i} | {rodadas} | {n1 - n0} | US$ {g1 - g0:.3f} | {t_sessao:.0f} s | US$ {g2 - g1:.3f} | "
                      f"{len(sintese.split())} / {len(base.split())} |")
        par = [("sessao", sintese), ("base", base)]
        random.shuffle(par)
        for letra, (_, txt) in zip("AB", par):
            (pasta / f"{letra}.md").write_text(f"# Tema {i}, resposta {letra}\n\n> {tema}\n\n{txt}\n")
        (pasta / "gabarito.json").write_text(json.dumps({"A": par[0][0], "B": par[1][0]}))
        (pasta / "transcricao.md").write_text(
            f"# Tema {i}: transcrição da Sessão v2 (leia DEPOIS de dar as notas)\n\n> {tema}\n\n"
            + v1.transcricao_texto(falas) + "\n\n## Moderador\n\n"
            + "\n".join(f"- rodada {r}: {json.dumps(d, ensure_ascii=False)}" for r, d in decisoes)
            + f"\n\n## Síntese\n\n{sintese}\n")
        print(f"tema {i}: {rodadas} rodadas, US$ {g1 - g0:.3f}, {t_sessao:.0f} s")
    (SAIDA / "custos.md").write_text(
        "| Tema | Rodadas | Chamadas | Custo da Sessão | Tempo da Sessão | Custo da base | Palavras (Síntese / base) |\n"
        "|---|---|---|---|---|---|---|\n" + "\n".join(linhas)
        + f"\n\nTotal gasto (painel do OpenRouter): US$ {gasto_openrouter() - inicio:.3f}\n")
    print(f"pronto: {SAIDA}")

if __name__ == "__main__":
    asyncio.run(main())
