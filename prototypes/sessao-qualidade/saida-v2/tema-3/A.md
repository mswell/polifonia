# Tema 3, resposta A

> No primeiro ano de um SaaS B2B pequeno, contratar um pentest anual ou abrir um bug bounty privado?

Preciso manter a resposta em português, com até 450 palavras, separando claramente fatos de opiniões com rótulos [Fato]/[Opinião]. Estou esboçando os consensos: clientes B2B e processos de due diligence geralmente exigem relatórios de pentest de terceiros, já que bug bounty não substitui esse artefato formal.

Agora mapeio as divergências entre perspectivas: red team valoriza cobertura contínua e criatividade do bug bounty, enquanto GRC prioriza o relatório formal do pentest, aceito por auditores; blue team se preocupa com a capacidade de triagem de relatos recorrentes, enquanto red team aponta que plataformas oferecem triagem gerenciada; e o dono do negócio pensa em custo fixo previsível do pentest versus o modelo de bounty.

Também elenco riscos de cada abordagem — falsa sensação de segurança no pentest entre janelas de teste, e exposição a achados críticos sem capacidade de correção no bounty — além de levantar perguntas em aberto sobre exigências de clientes, horas de engenharia disponíveis e frequência de deploy.

Minha recomendação é contratar pentest focado em isolamento multi-tenant antes do primeiro grande contrato, publicar uma política de divulgação responsável gratuita, e adiar o bug bounty para o segundo ano quando já houver correções fechadas e um dono da triagem — mudando essa recomendação apenas se nenhum cliente exigir relatório e houver alguém dedicado à triagem, caso em que um bounty privado com orçamento-teto seria mais vantajoso.

# Pentest anual ou bug bounty privado no 1º ano de um SaaS B2B pequeno

## Consensos
- **[Fato]** Questionários de segurança, due diligence de clientes e auditorias (SOC 2, ISO 27001) costumam pedir relatório de pentest feito por terceiro. Bug bounty não gera esse documento.
- **[Fato]** Bug bounty exige escopo claro, triagem e correção rápida. Sem isso, os pesquisadores se frustram e a empresa sofre desgaste de reputação.
- **[Opinião compartilhada]** Nenhuma das opções vale a pena sem o básico: inventário de ativos, logs e processo de correção.

## Divergências
**1. Red team vs. GRC: cobertura vs. evidência**
- **Red team [opinião]:** pentest é uma foto pontual, com tempo limitado. O bounty traz cobertura contínua e criatividade variada.
- **GRC [fato]:** só o pentest entrega relatório datado, com metodologia, aceito por auditores e clientes. Bounty privado não fecha questionário.

**2. Blue team vs. red team: capacidade de absorver**
- **Blue team [opinião]:** time pequeno não tem quem faça triagem toda semana. Duplicatas e achados de baixa severidade consomem engenharia.
- **Red team [fato]:** plataformas vendem triagem gerenciada, e o programa privado controla o volume pelo número de convidados.

**3. Dono do negócio vs. red team: custo**
- **Dono:** pentest tem custo fixo e previsível (estimativa: US$ 10–30 mil). Bounty tem taxa de plataforma mais recompensas variáveis, difíceis de orçar.
- **Red team [opinião]:** bounty paga por resultado. No pentest, paga-se mesmo que nada seja encontrado.

**4. GRC vs. dono do negócio: momento**
- **Dono:** prefere adiar até um cliente exigir.
- **GRC [fato]:** agendar o pentest e corrigir os achados leva semanas. Esperar o questionário chegar pode custar o contrato.

## Riscos
- **Pentest:** falsa sensação de segurança entre um teste e outro, já que no 1º ano o código muda toda semana.
- **Bounty:**
  - achado crítico sem capacidade de corrigir a tempo;
  - acesso a dados de clientes se o escopo for mal definido;
  - disputas sobre o valor das recompensas.
- **Ambos:** se os achados não forem corrigidos, o investimento vira só um documento.

## Perguntas em aberto
- Algum cliente ou prospect já exige pentest ou SOC 2 neste ano?
- Quantas horas por semana de engenharia podem ir para segurança?
- Qual é a superfície de ataque (API pública, multi-tenant) e a frequência de deploy?
- Já existe canal de divulgação responsável (`security.txt`)?

## Recomendação
**Decisão:** contratar o pentest agora e adiar o bug bounty para o 2º ano.
- Escopo do pentest: aplicação e API, com foco em isolamento entre clientes (tenants).
- Momento: antes do primeiro contrato relevante.
- Complemento: publicar, sem custo, uma política de divulgação de vulnerabilidades sem recompensa (VDP).
- O bounty entra no 2º ano, depois que os achados do pentest estiverem corrigidos e houver um responsável pela triagem.

**Condição que mudaria a decisão:** se nenhum cliente exigir relatório neste ano **e** houver pelo menos uma pessoa com tempo dedicado à triagem. Nesse caso, um bounty privado com triagem gerenciada e teto de orçamento oferece mais cobertura contínua por custo semelhante.
