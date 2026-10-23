# Tema 1, resposta A

> Vale abrir um programa de bug bounty público para um SaaS B2B pequeno?

Preciso montar a síntese em português, com até 450 palavras, separando fato de opinião e atribuindo corretamente as posições: consenso contra bounty público imediato, VDP/security.txt como mínimo, piloto privado de 60 dias com 10 pesquisadores, e uso de tenants sintéticos conforme aceito pelas áreas.

Ainda listo os pontos de quase-consenso como critério de continuidade (achado inédito de isolamento entre tenants), backlog de críticos (com GRC propondo variante mais rígida por SLA), e triagem semanal de 2h com exceções para P1/P2.

Nas divergências reais, registro: plataforma versus convite direto a pesquisadores (Dono isolado contra Red, Blue e GRC, cada um com justificativa distinta sobre custo, tributação e gestão de identidade); teto de pagamento R$12k vs R$15k atrelado a essa disputa; horas extras fixas vs escalonáveis para P1/P2; e a obrigatoriedade do pentest anual, onde GRC o considera inegociável enquanto Dono e Red discordam sobre sua necessidade e valor.

Mapeio os riscos principais (divulgação indevida, acesso a dados reais, não-conformidade, custos ocultos, venda travada) e separo fatos de opiniões — por exemplo, a afirmação de Red sobre questionários de compliance e as estimativas de preço de pentest são claims não verificadas, não fatos.

Por fim, formulo as perguntas-chave pendentes (histórico de pentest, custo real da plataforma, quem cobre diferenças) e esboço a recomendação final: não abrir programa público, manter VDP e security.txt, e rodar um piloto privado via plataforma por 60 dias dentro de R$15k, com condições de triagem e isolamento — além de definir qual condição inverteria essa recomendação.

# Síntese da Sessão: bug bounty público para SaaS B2B pequeno

## Consensos
- **Não abrir bounty público agora.** As quatro Personas concordaram desde a rodada 1.
- **VDP com `security.txt`** é o mínimo. Red, Blue e GRC defendem isso explicitamente, e o Dono o trata como fallback.
- **Piloto privado de 60 dias, com 10 pesquisadores.** Todos chegaram a esse formato na rodada 3 ou 4.
- **Critério de continuidade:** um achado inédito de isolamento entre tenants, não detectado pelo pentest. Na rodada 4, o GRC retirou a exigência de contrato Tier 1.
- **Ambiente e controles:** tenants sintéticos e pausa automática com fila acima de 5. Red, Blue e GRC os defendem. O Dono os aceita desde que fiquem prontos em 15 dias, e o Blue aceita cancelar o piloto se isso não ocorrer.
- **Backlog:** a régua "nenhum crítico aberto há mais de 30 dias" foi aceita por Red, Blue e Dono. O GRC aceita uma variante: críticos e altos dentro do SLA da política (15 e 30 dias), com plano documentado.

## Divergências
1. **Plataforma intermediária vs. convite direto** (Dono vs. Red, Blue e GRC)
   - **Dono:** a plataforma não zera as horas internas, e os R$3k a mais "compram relatório bonito". Ele prefere escolher pesquisadores com reputação rastreável.
   - **Outros:** pagar pessoas físicas exige recibo, retenção de tributo e contrato de dados, além de não oferecer safe harbor padronizado (Red). O NDA com autônomo é juridicamente inócuo e viola o background check exigido pelo SOC 2 (GRC). Essa gestão não cabe em 2h por semana (Blue).
2. **Teto de R$12k vs. R$15k** (Dono vs. demais). A diferença decorre da divergência 1. O Dono quer que o GRC pague a diferença.
3. **Horas de triagem.**
   - Dono e GRC defendem **2h fixas por semana**.
   - Blue e Red aceitam 2h como base, com escalonamento para P1/P2 (o Blue fala em até 4h).
   - **Argumento do Blue:** uma triagem lenta gera contato fora da plataforma e aumenta o risco de divulgação.
4. **Pentest anual** (GRC vs. Dono, com o Red parcialmente contra).
   - **GRC:** sem um laudo dos últimos 12 meses, a venda trava no due diligence. Os deploys semanais são cobertos por SAST/DAST no CI.
   - **Dono e Red:** o pentest é um retrato que não pega falhas de isolamento entre releases.
5. **Condições extras de continuidade.** O Blue exige também capacidade operacional demonstrada. O GRC exige 100% dos achados corrigidos dentro do SLA.

**Ressalva:** os valores citados (pentest de US$15–25k, custos de plataforma) e a afirmação de que "nenhum questionário pede crowdsourcing" (Red) são estimativas ou opiniões. Não foram verificados.

## Riscos
- Divulgação pública por pesquisador sem resposta (Red, Blue).
- Acesso acidental a dados reais de clientes (Blue).
- Não-conformidade auditável se os achados estourarem o SLA (GRC).
- Custo oculto de reprodução e correção, mesmo para duplicatas (Blue).
- Exposição jurídica e fiscal no modelo de convite direto (Red, GRC).

## Perguntas em aberto
- Existe pentest válido dos últimos 12 meses? O Dono condiciona o piloto a isso.
- Uma plataforma com triagem gerenciada cabe em R$15k?
- Quanto essa triagem realmente reduz das horas internas? Este é o ponto central do Dono.
- Quem absorve a diferença de orçamento?

## Recomendação
**Fazer agora:**
- Publicar VDP com `security.txt`.
- Lançar piloto privado **via plataforma**, com 60 dias, teto de R$15k e 10 pesquisadores.
- Triagem interna de 2h por semana, com escalonamento apenas para P1/P2.
- Tenants sintéticos e kill switch prontos em até 15 dias.
- Continuar somente se surgir um achado inédito de isolamento entre tenants, validado pelo Blue.

**O que mudaria a decisão:**
- Se nenhuma plataforma com triagem gerenciada couber no teto, ou se o ambiente não estiver pronto em 15 dias, adotar **apenas VDP + pentest focado em multi-tenancy**. Essa é a posição convergente de Blue e GRC como alternativa.
- Não adotar o convite direto. Ele foi rejeitado por três das quatro Personas por risco jurídico.
