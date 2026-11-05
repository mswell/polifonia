"""PROTÓTIPO DESCARTÁVEL: quais Mesas prontas entram na v1?

Responde ao ticket "Protótipo: Mesas prontas da v1" (mswell/polifonia#25). Não é código de produto.
Uma Sessão de teste barata por Mesa candidata, com um Tema fora de segurança pura, para descartar
Mesas ruins. Não é a validação completa.

Protocolo da v1 (#16), encurtado: Abertura -> até 2 Rodadas de crítica (a 2 é obrigatória) -> Síntese
nas seis seções do #21. Mesas prontas não têm modelo: os 4 modelos são distribuídos entre as Personas.

Uso:
  .venv/bin/python mesas_prontas.py          # roda de verdade (OPENROUTER_API_KEY no ambiente)
  .venv/bin/python mesas_prontas.py --seco   # respostas falsas, sem custo
  .venv/bin/python mesas_prontas.py board    # só uma Mesa
"""

import asyncio, json, sys, time
from pathlib import Path

import sessao as v1
import sessao_v2 as v2  # moderar(), resumo_texto(), gasto_openrouter()

AQUI = Path(__file__).parent
SAIDA = AQUI / "saida-mesas"  # PROTÓTIPO: pode apagar
TETO_US = 20.0
MAX_RODADA = 3
MODELOS = ["openrouter/anthropic/claude-opus-5.5", "openrouter/openai/gpt-5.6-sol",
           "openrouter/google/gemini-4-argon", "openrouter/deepseek/deepseek-v4-pro-0813"]

# Persona = (papel, Interesse, valores/desconfianças/tom opcionais), como no #15.
MESAS = {
    "board": ("Board executivo",
        "Abrir operação no Chile no próximo ano ou dobrar a aposta no Brasil? Empresa de software de gestão para clínicas, "
        "R$ 40 milhões de receita anual, lucrativa, 18 meses de caixa.", {
        "CEO": ("Lidera a empresa e responde ao conselho.",
            "Seu mandato e seu bônus dependem de mostrar crescimento e uma tese de expansão; perde se a empresa parecer parada."),
        "CFO": ("Cuida de caixa, margem e captação.",
            "É cobrado se o caixa encurtar ou se a próxima rodada vier com valuation pior; cada aposta sai do runway dele.",
            "Cético, pensa em caixa, pede número antes de opinião."),
        "COO": ("Responde pela operação e pela entrega ao cliente.",
            "Qualquer expansão vira contratação, processo e suporte no time dele; é ele quem leva a culpa se o NPS cair."),
        "Jurídico": ("Cuida de contratos, regulação e passivos.",
            "Responde pessoalmente se a empresa entrar num país sem entender regra fiscal, trabalhista e de dados de saúde."),
        "Advogado do diabo": ("Existe para atacar a tese dominante da Mesa.",
            "Ganha credibilidade quando acha a falha que todos ignoraram; perde se concordar com a maioria sem lutar."),
    }),
    "auditoria": ("Auditoria",
        "A área de compras pede para aprovar fornecedores novos sem cotação até R$ 50 mil, para ganhar agilidade. "
        "Rede varejista com 120 lojas. Liberar, liberar com condições ou negar?", {
        "Auditor interno": ("Avalia controles e reporta ao comitê de auditoria.",
            "Responde ao comitê se um desvio passar; o nome dele está no parecer."),
        "Controller": ("Fecha o balanço e mantém os números confiáveis.",
            "Cada exceção vira conciliação manual e risco de ajuste; é cobrado pelo prazo do fechamento."),
        "Compliance": ("Garante aderência a políticas e lei anticorrupção.",
            "Responde a regulador e à imprensa se aparecer favorecimento de fornecedor."),
        "Gerente de compras": ("Dono da área auditada.",
            "Sua meta é prazo de abastecimento e economia; cada controle a mais atrasa loja e vira reclamação contra ele.",
            "Defende o time, desconfia de controle que só existe para o papel."),
    }),
    "design": ("Agência de design",
        "Uma rede regional de 30 padarias quer 'modernizar a marca'. Redesenhar a identidade inteira ou só atualizar "
        "embalagens, fachada e site? Verba de R$ 300 mil.", {
        "Diretor de arte": ("Assina a direção criativa.",
            "O projeto vai para o portfólio dele; perde se sair um trabalho tímido e genérico."),
        "UX": ("Pesquisa e mede a experiência do cliente.",
            "É cobrado por métrica de uso e conversão; perde se a mudança confundir quem já compra."),
        "Cliente": ("Dono da rede de padarias, paga o projeto.",
            "Responde aos sócios pelo dinheiro e pelo prazo; tem medo de perder o cliente fiel do bairro."),
        "Gerente de conta": ("Cuida da relação e da margem da agência.",
            "Ganha com escopo maior e renovação, mas perde a conta se o cliente sair insatisfeito."),
    }),
    "seguranca": ("Time de segurança",
        "Liberar ferramentas de IA generativa para os 400 funcionários de uma corretora de seguros usarem no dia a dia, "
        "inclusive com dados de clientes? Liberar, liberar com regras ou bloquear?", {
        "Red team": ("Atacante profissional.",
            "Seu prestígio cresce quando mostra o caminho real de exploração; perde relevância se 'não houver risco'.",
            "Desconfia de controles que só existem no papel."),
        "Blue team": ("Opera detecção e resposta com time pequeno.",
            "Toda iniciativa nova vira alerta e fila no time dele; é cobrado se algo vazar."),
        "GRC": ("Governança, risco e compliance.",
            "Responde ao auditor, à SUSEP e à LGPD; prefere o que gera evidência aceita."),
        "Dono do negócio": ("Responde por resultado e prazo.",
            "Sua meta é produtividade e receita; cada bloqueio sai da meta dele e o concorrente já usa IA."),
    }),
    "dia-a-dia": ("Dia a dia",
        "Tenho 34 anos, sou analista de dados CLT há 6 anos, ganho R$ 12 mil e tenho 8 meses de reserva. "
        "Recebi propostas de dois clientes como freelancer. Largo o emprego para trabalhar por conta própria?", {
        "Mentor de carreira": ("Pensa em trajetória de longo prazo.",
            "Ganha quando a pessoa cresce em 5 anos; desconfia de decisões tomadas por medo ou por tédio."),
        "Financeiro": ("Cuida do dinheiro da pessoa.",
            "Perde se a reserva acabar ou se a renda virar montanha-russa; pensa em pior cenário.",
            "Cético, faz conta."),
        "Amigo sincero": ("Conhece a vida da pessoa fora do trabalho.",
            "Ganha se a pessoa estiver bem de verdade; fala o que ninguém tem coragem de falar, "
            "com base só no que a pessoa contou. O que não sabe, pergunta; nunca inventa fatos sobre ela.",
            "Direto, informal, sem jargão."),
    }),
}

def carta(papel, interesse, extra=""):
    return f"{papel} Interesse: {interesse} {extra}".strip()

def instrucao(mesa, nome, c):
    return (f"Você é a Persona '{nome}' na Mesa '{mesa}', que discute um Tema. {c}\n"
            "Responda na língua do Tema, em até 200 palavras. Defenda a posição que seu Interesse sustenta, "
            "com argumentos concretos. Não concorde por educação: se discordar, diga de quem e por quê. "
            "Não repita argumentos já registrados; traga algo novo ou ceda explicitamente.")

SINTESE = ("Escreva a Síntese da Sessão em JSON com as chaves consensos, divergencias, riscos, perguntas_em_aberto, "
           "nao_verificado, recomendacao. Cada item: {\"texto\": ..., \"fontes\": [{\"persona\": ..., \"rodada\": n}]}. "
           "Em divergencias, diga quem discorda de quem e o argumento mais forte de cada lado. Alvo: 600 a 700 palavras. "
           "Não dilua discordância em consenso. Não invente posições; atribua cada uma à Persona que a defendeu.")

async def sessao(mesa, tema, personas):
    cartas = {n: (MODELOS[i % len(MODELOS)], carta(*p)) for i, (n, p) in enumerate(personas.items())}
    falas, decisoes = [], []
    abertura = await asyncio.gather(*[v1.pergunta(n, m, instrucao(mesa, n, c), f"Tema: {tema}\n\nDê sua posição inicial.")
                                      for n, (m, c) in cartas.items()])
    ultima = dict(zip(cartas, abertura))
    falas += [(1, n, t) for n, t in ultima.items()]
    d = await v2.moderar(tema, 1, list(ultima.items()), "")
    decisoes.append((1, d))
    for rodada in range(2, MAX_RODADA + 1):
        if rodada > 2 and not d.get("continuar"):
            break
        resumo = v2.resumo_texto(d)
        novas = await asyncio.gather(*[v1.pergunta(n, m, instrucao(mesa, n, c),
            f"Tema: {tema}\n\nResumo do Moderador:\n{resumo}\n\nSua última fala:\n{ultima[n]}\n\n"
            f"Moderador pergunta: {d.get('provocacao', '')}\n\n"
            "Rodada de crítica: ataque o ponto mais fraco de quem discorda de você e responda às críticas feitas a você.")
            for n, (m, c) in cartas.items()])
        ultima = dict(zip(cartas, novas))
        falas += [(rodada, n, t) for n, t in ultima.items()]
        d = await v2.moderar(tema, rodada, list(ultima.items()), resumo)
        decisoes.append((rodada, d))
    sintese = await v1.pergunta("Síntese", v2.SINTESE, SINTESE,
                                f"Tema: {tema}\n\nTranscrição completa:\n{v1.transcricao_texto(falas)}")
    return cartas, falas, decisoes, sintese

def sintese_md(bruto):
    try:
        s = json.loads(bruto[bruto.find("{"): bruto.rfind("}") + 1])
    except ValueError:
        return bruto
    out = []
    for secao, itens in s.items():
        out.append(f"## {secao.replace('_', ' ').capitalize()}\n")
        for it in itens if isinstance(itens, list) else [itens]:
            if isinstance(it, dict):
                f = ", ".join(f"{x.get('persona')} r{x.get('rodada')}" for x in it.get("fontes", []))
                out.append(f"- {it.get('texto')}" + (f" _({f})_" if f else ""))
            else:
                out.append(f"- {it}")
        out.append("")
    return "\n".join(out)

async def main():
    so = [a for a in sys.argv[1:] if not a.startswith("--")]
    SAIDA.mkdir(exist_ok=True)
    inicio, linhas = v2.gasto_openrouter(), []
    for chave, (mesa, tema, personas) in MESAS.items():
        if so and chave not in so:
            continue
        if v2.gasto_openrouter() - inicio > TETO_US - 2.0:
            print(f"parando antes de {chave}: perto do teto"); break
        g0, n0, t0 = v2.gasto_openrouter(), len(v1.CHAMADAS), time.time()
        cartas, falas, decisoes, sintese = await sessao(mesa, tema, personas)
        g1 = v2.gasto_openrouter()
        rodadas = max(r for r, _, _ in falas)
        linhas.append(f"| {mesa} | {len(personas)} | {rodadas} | {len(v1.CHAMADAS) - n0} | US$ {g1 - g0:.3f} | {time.time() - t0:.0f} s |")
        elenco = "\n".join(f"- **{n}** ({m.split('/')[-1]}): {c}" for n, (m, c) in cartas.items())
        (SAIDA / f"{chave}.md").write_text(
            f"# {mesa}\n\n> {tema}\n\n## Personas\n\n{elenco}\n\n# Síntese\n\n{sintese_md(sintese)}\n\n"
            f"# Transcrição\n\n{v1.transcricao_texto(falas)}\n\n## Moderador\n\n"
            + "\n".join(f"- rodada {r}: {json.dumps(d, ensure_ascii=False)}" for r, d in decisoes) + "\n")
        print(f"{mesa}: {rodadas} rodadas, US$ {g1 - g0:.3f}")
    (SAIDA / "custos.md").write_text("| Mesa | Personas | Rodadas | Chamadas | Custo | Tempo |\n|---|---|---|---|---|---|\n"
        + "\n".join(linhas) + f"\n\nTotal (painel do OpenRouter): US$ {v2.gasto_openrouter() - inicio:.3f}\n")
    print(f"pronto: {SAIDA}")

if __name__ == "__main__":
    asyncio.run(main())
