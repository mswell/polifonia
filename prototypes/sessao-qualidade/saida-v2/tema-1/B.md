# Tema 1, resposta B

> Vale abrir um programa de bug bounty público para um SaaS B2B pequeno?

I'm organizing the response into clear sections in Portuguese, keeping it under 450 words and tagging each point as [Fato] or [Opinião] — starting with the consensus points about bounty programs generating noise and not replacing proper pentesting or secure SDLC practices.

Now I'm mapping out the divergências between different stakeholder perspectives: red team versus business owner on timing of public launch, blue team versus red team on detection capacity, and GRC versus owner on whether bug bounty actually satisfies enterprise security requirements compared to SOC 2/ISO certifications, plus flagging LGPD concerns around researchers accessing real customer data in scope.

I'm then listing the key risks—multi-tenant data exposure, unpatched vulnerability backlogs, public disputes over scope/rewards, unpredictable costs, and scanner-induced downtime—followed by open questions about current SLAs, isolated test environments, client demand, contract permissions, and triage budget. My recommendation leans toward not launching publicly yet, instead sequencing VDP plus safe harbor first, then a pentest, then a limited private program with invited researchers.

I also sketch concrete criteria for transitioning: move to public if the private program hits a defined critical-fix turnaround and keeps backlog controlled, or if key clients demand it contractually; conversely, pause if even the VDP fails to generate fixes on time.

# Bug bounty público para um SaaS B2B pequeno

## Consensos
- **[Fato]** Programas públicos recebem muitos relatórios duplicados, fora de escopo ou de baixa qualidade. A triagem consome horas de engenharia.
- **[Fato]** Bug bounty não substitui pentest, desenvolvimento seguro nem gestão de vulnerabilidades.
- **[Opinião unânime]** Qualquer programa exige antes uma política de divulgação (VDP, security.txt) com *safe harbor*, ou seja, a promessa de não processar pesquisadores de boa-fé.

## Divergências
**1. Red team × Dono do negócio: abrir agora ou depois?**
- *Red team:* atacantes já testam o produto de graça. Um programa público traz diversidade de técnicas que um pentest anual não cobre.
- *Dono do negócio:* um time de 10 a 20 devs não absorve o volume de relatórios. Triagem e recompensas competem com o roadmap e têm custo imprevisível.

**2. Blue team × Red team: o tráfego de pesquisadores ajuda ou atrapalha?**
- *Blue team:* sem logging e monitoramento maduros, não dá para distinguir pesquisador de atacante. O ruído degrada a detecção real.
- *Red team:* esse tráfego é justamente um teste realista da detecção. Se ela falha, é melhor descobrir assim.

**3. GRC × Dono do negócio: o programa tem valor comercial?**
- *Dono do negócio:* "temos bug bounty" ajuda em questionários de segurança de clientes enterprise.
- *GRC:* clientes B2B costumam exigir SOC 2/ISO 27001 e relatório de pentest, e raramente pedem bug bounty. Isso é **opinião**, a confirmar com o pipeline de vendas. Além disso, um pesquisador que acesse dados reais de um cliente pode configurar incidente notificável pela LGPD.

## Riscos
- Exposição de dados de clientes por testes em produção compartilhada entre vários clientes (*multi-tenant*).
- Vulnerabilidades válidas acumuladas sem correção: exposição conhecida e pressão por divulgação pública.
- Disputas sobre recompensa ou escopo que viram dano reputacional público.
- Instabilidade causada por scanners automatizados.
- Violação de contratos de clientes que proíbem testes por terceiros.

## Perguntas em aberto
- Qual é hoje o prazo real de correção de vulnerabilidades críticas?
- Existe ambiente ou conta de cliente isolada para pesquisadores?
- Quantos clientes perguntaram sobre bug bounty nos últimos 12 meses?
- Os contratos permitem testes de terceiros na plataforma?
- Há orçamento para triagem terceirizada pela plataforma de bounty?

## Recomendação
**Decisão: não abrir programa público agora.** Sequência proposta:
1. Publicar VDP com *safe harbor* imediatamente.
2. Fazer um pentest de base.
3. Rodar um programa **privado** por 6 meses, com 10 a 30 pesquisadores convidados, escopo restrito, contas de teste isoladas e triagem terceirizada.

**Condições que mudariam a decisão:**
- **Abrir o programa público** se, no programa privado, as críticas forem corrigidas dentro do prazo definido (por exemplo, até 14 dias) e as pendências não crescerem.
- **Abrir antes do prazo** se clientes-chave exigirem bug bounty em contrato.
- **Recuar** se nem a VDP gerar correções dentro do prazo. Nesse caso, nenhum programa deve ser ampliado até resolver a capacidade de correção.
