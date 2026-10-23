# Tema 3, resposta B

> No primeiro ano de um SaaS B2B pequeno, contratar um pentest anual ou abrir um bug bounty privado?

I'm drafting a synthesis under 450 words in Portuguese with clear sections, making sure to attribute points carefully and separate fact from opinion—noting the consensus around VDP/security.txt, a lean minimum-viable pentest in the R$18-30k range with retest included, and the agreement that bug bounty alone isn't sufficient evidence of compliance.

I'm also mapping out divergences: due diligence before signing lacks full consensus since Dono didn't concede, percentages with small n are seen as invalid by Red/Blue/GRC, and there's tension in Dono's position on bounty timing—favoring it in year 1 while also listing prerequisites that seem to apply more to year 2, which I should flag as an open contradiction. The core divergence remains pentest-vs-bounty in year 1 (Dono alone vs. the rest), plus differing views on what triggers action—Dono wants concrete blocked revenue tied to a signing clause, Red proposes linking it to the first deal questionnaire with ACV≥2x cost, Blue wants written demand with ARR-weighted threshold, and GRC suggests either 2 prospects or R$50k ARR.

Other splits: annual reserve vs R$8k monthly floor divides Dono from the rest; SLA timing differs between GRC's more conservative 5/15-day window and Blue/Red's tighter 2/7-day proposal, justified by GRC's audit-exception argument; technical timing has Blue wanting a 30-day auth freeze versus Red's enterprise-deal trigger, though Red partially conceded; and on who absorbs delay costs, Red/GRC point to Dono while Blue ties it to the commercial reserve of the opportunity, which Dono accepts. I need to lay out risks, open questions, and a recommendation, clearly labeling persona estimates as opinions rather than facts, and keep the whole thing under 450 words.

# Síntese da Sessão: Pentest ou bug bounty privado no ano 1

## Consensos
- **VDP gratuito já** (security.txt e e-mail): proposto por Red e Blue, sem objeção.
- **Pentest enxuto viável**: web e API, grey-box, multi-tenant, com reteste, na faixa estimada de R$ 18–30k. Red, Blue e GRC defendem; o Dono também propôs um escopo de R$ 25k. Os valores são estimativas das Personas, não cotações.
- **Bounty não serve como evidência de conformidade**: GRC e Blue afirmam; o Dono concordou ("Verdade").
- **Percentuais não servem como gatilho com pipeline pequeno**: Red, Blue e GRC cederam. O Dono não usou mais percentuais na rodada 4.
- **Bounty no ano 2 exige pré-requisitos**: todos listaram, inclusive o Dono, com triagem ≤48h e backlog alto zerado.

## Divergências
1. **Bounty ou pentest no ano 1**: Dono contra Red, Blue e GRC.
   - Dono: preservar caixa para aquisição de clientes. Ele estima que só 1 em 10 prospects pede SOC 2; é opinião, sem dado apresentado.
   - Red, Blue e GRC: bounty "pago por resultado" esconde o custo de triagem. Nas palavras do Blue, "a severidade só é conhecida depois de reproduzir".
2. **Gatilho do pentest.**
   - Dono: só com receita bloqueada concreta, isto é, proposta com cláusula ou contrato parado.
   - Blue: exigência escrita de um deal qualificado com ARR ponderado ≥ custo do teste.
   - Red: primeiro questionário de deal com ACV ≥ 2x o custo, mais fornecedor pré-contratado com sinal, o que reduziria o prazo para ~20 dias.
   - GRC: 2 prospects ou R$ 50k de ARR travado.
   - Argumento mais forte contra o Dono (Red e GRC): a due diligence ocorre antes da assinatura, e pentest com reteste leva 45–60 dias. O prazo é estimativa das Personas.
3. **Orçamento do bounty**: Dono contra Red, Blue e GRC.
   - Dono: piso mensal de R$ 8k, porque reserva anual é "dinheiro parado".
   - Red: são ~R$ 96k/ano imobilizados por esse mesmo critério.
   - GRC: estourar o teto com crítico reportado configura negligência.
4. **Rigor dos SLAs**: GRC contra Blue e Red.
   - GRC: SLA formal conservador (triagem em 5 dias, críticos em 15), porque meta agressiva descumprida gera exceção de auditoria.
   - Blue e Red: triagem em 2 dias e críticos em 7, para controle real.
5. **Prontidão técnica**: Blue contra Red. Blue propõe versão de auth/RBAC congelada por 30 dias. Red cedeu parcialmente: esperar se o auth mudar em 60 dias.
6. **Quem arca com o atraso**:
   - Red e GRC: o Dono.
   - Blue: a reserva comercial da oportunidade.
   - Dono: aceita pagar com a perda do deal.

## Riscos
- IDOR ou vazamento entre tenants não detectado (Red). Os bounty hunters raramente testam isso sem credenciais.
- Deal perdido por gatilho tardio.
- Backlog de vulnerabilidades conhecidas sem correção vira bloqueio de contrato (GRC).
- Reserva mensal insuficiente quando os achados chegam em pico.

## Perguntas em aberto
- Quantos deals qualificados, e de qual ACV, estão hoje no funil? O Dono cobrou esse dado e ninguém o trouxe.
- Qual o intervalo real entre o questionário de segurança e a assinatura?
- O auth/RBAC muda nos próximos 30–60 dias?
- A pré-contratação com sinal reduz mesmo o prazo para ~20 dias?

## Recomendação
**Não abrir bug bounty no ano 1.** Fazer o seguinte:
- Publicar o VDP agora.
- Pré-contratar um fornecedor de pentest enxuto, com escopo fechado e sinal pago.
- Executar o teste quando surgir a primeira exigência escrita de um deal qualificado com ARR ponderado ≥ custo do teste.
- Avaliar o bounty no ano 2, com reserva anual e os pré-requisitos acima.

**Condição de mudança:** se o CRM mostrar ciclo de venda mais curto que o lead time do pentest e nenhum deal com exigência de relatório em dois trimestres, a pré-contratação deixa de se justificar. Nesse caso, prevalece o gatilho reativo do Dono, com o VDP mantido.
