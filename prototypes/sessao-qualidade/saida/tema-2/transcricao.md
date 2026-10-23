# Tema 2: transcrição da Sessão (leia DEPOIS de dar as notas)

> Migrar a autenticação para passkeys agora ou esperar?

**Red team** (rodada 1): Estou formando minha posição como Red Team: migrar para passkeys agora, mas destacando que o risco real está nos caminhos de fallback e recuperação de conta — engenharia social no helpdesk, OTP via SMS, roubo de sessão via AiTM ou infostealers — que atacantes explorarão para contornar os passkeys.

Também vale apontar que passkeys sincronizadas dependem da segurança da conta na nuvem (Apple/Google), e que manter senhas vivas em paralelo transforma a migração em controle apenas de fachada. Preciso manter os cenários concretos e o texto dentro de 250 palavras.

**Posição: migrar agora, mas só vale se você matar o caminho de fallback. Senão é controle de papel.**

Passkeys eliminam o que me dá resultado barato hoje: phishing com Evilginx/AiTM, credential stuffing e password spraying. Esperar significa continuar exposto a isso por mais um ano, em troca de um ganho de maturidade que já existe (WebAuthn é padrão, com suporte em todos os principais SOs e navegadores).

Mas olhe por onde eu entraria **depois** da migração:

1. **Downgrade.** Você lança passkeys e mantém senha + SMS "por conveniência". Eu faço phishing do fallback e o passkey vira enfeite. Quem só adiciona opção não migrou.
2. **Recuperação de conta.** Ligo para o helpdesk, me passo pelo executivo em viagem e peço reset. Foi assim que o Scattered Spider operou. Se o reset termina em um e-mail ou SMS, esse é o seu novo elo mais fraco.
3. **Registro de passkey malicioso.** Roubo um cookie de sessão com infostealer e cadastro minha própria passkey. Registrar credencial novo exige reautenticação forte e notificação.
4. **Passkeys sincronizadas.** Elas herdam a segurança da conta Apple/Google/gerenciador de senhas. Para perfis privilegiados, exija attestation e chaves de hardware, não passkey sincronizada.
5. **Token pós-login.** Passkey não protege o cookie. Sem vínculo de sessão ao dispositivo e com TTL longo, eu roubo a sessão e ignoro a autenticação.

**Plano mínimo:** comece por admins e contas privilegiadas, desative senha e SMS nesse grupo, redesenhe a recuperação com verificação presencial ou por vídeo e aprovação dupla, e alerte sobre cada novo registro de credencial.

Esperar só é defensável se a migração for ficar pela metade. Nesse caso, o dinheiro rende mais fechando o helpdesk e o fallback hoje.

**Blue team** (rodada 1): Minha posição: migrar para passkeys de forma faseada agora, não como corte total.

Do ponto de vista Blue Team, passkeys reduzem materialmente phishing, reutilização de credenciais e ataques de MFA fatigue — incidentes caros para investigar e responder. Também diminuem dependência de reset de senha, uma fonte recorrente de fraude e tickets.

Mas “ligar passkeys” sem preparar operação cria outro problema: recuperação de conta. Dispositivos perdidos, troca de celular, usuários sem ecossistema sincronizado e contas compartilhadas podem virar bypasses frágeis ou volume de chamados. Se o recovery depender apenas de suporte humano, estaremos transferindo risco para engenharia social contra o help desk.

Eu começaria por administradores, times de TI, financeiro e usuários com acesso a dados sensíveis; depois, adesão progressiva por grupos. Manteria senha + MFA resistente a phishing como contingência temporária, com prazo explícito para remoção.

Antes de expandir, precisamos de telemetria útil: registro e remoção de passkeys, alteração de fatores de recuperação, novas sessões/dispositivos, falhas de autenticação e fluxos de recovery. Alertas devem priorizar mudanças de recovery seguidas de acesso incomum, não cada falha isolada.

Critério de avanço não é só taxa de adoção: é queda em resets, ausência de aumento em compromissos por recovery e capacidade do suporte de resolver exceções sem aprovações improvisadas.

**GRC** (rodada 1): Minha posição inicial é clara: devemos **esperar** antes de uma migração total para *passkeys* e focar agora na estruturação da governança e na análise de riscos desse processo. A tecnologia é promissora contra *phishing*, mas do ponto de vista de GRC, uma transição imediata traz riscos operacionais e de conformidade que ainda não estão devidamente mapeados ou mitigados.

O NIST SP 800-63B já contempla autenticadores FIDO2, mas a auditoria não avalia apenas a força criptográfica; ela exige evidências de controle sobre todo o ciclo de vida da identidade. Hoje, nosso maior ponto cego na adoção de *passkeys* é o processo de recuperação de conta (*account recovery*) e revogação. Se o usuário perder o dispositivo, o *fallback* será qual? Se for um fluxo mais fraco ou manual via *helpdesk*, criamos uma vulnerabilidade crítica e anulamos o ganho de segurança.

Além disso, como fica a custódia dessas chaves sincronizadas na nuvem pessoal dos funcionários frente à ISO 27001 e à LGPD? Se não temos visibilidade ou controle sobre onde a credencial reside, como garantimos a revogação imediata num desligamento? Não aceito o famoso "depois da implantação a gente formaliza a política".

Portanto, sou contra virar a chave agora. Minha proposta é iniciar um projeto piloto restrito, mas condicionado a três entregas prévias: um *Risk Assessment* formalizado, a definição clara dos donos desse risco e o desenho auditável dos fluxos de exceção e recuperação. Sem trilha de auditoria e processos maduros, a inovação vira passivo.

**Dono do negócio** (rodada 1): Minha posição: **migrar agora, mas só se o custo for baixo e a adoção não travar venda**.  

Passkey melhora conversão e reduz fraude de phishing, que é onde o prejuízo aparece de verdade. Se esperar, continuo pagando por redefinição de senha, suporte e chargeback de conta invadida. Quero números: quanto custa hoje a recuperação de senha e o roubo de conta por mês? Se a migração custar menos que isso em 12 meses, não tem discussão — é decisão de caixa.  

Não vou aceitar argumento genérico de “segurança”. Quero ver o risco em dinheiro. Se o argumento for “é melhor para o cliente”, eu concordo — cliente que não perde conta volta a comprar. Mas não vou parar a esteira por 6 meses nem encarecer o produto por causa de uma implementação pesada. Passkey tem suporte nativo nos principais sistemas, então velocidade é viável.  

Quem discordar, me diga o custo de manter senha e o custo de migrar. Aí eu decido.

**Red team** (rodada 2): Preciso discordar concretamente de quem defende esperar o risk assessment: esperar não reduz risco algum, já que o helpdesk já funciona como vetor de recuperação hoje, independentemente de passkey. Quanto à custódia em nuvem pessoal, isso é resolvível com attestation e hardware keys para contas privilegiadas.

Vejo erro técnico no GRC sobre política de desligamento: revogar a conta no IdP mata a credencial, já que o passkey é vinculado ao RP, não à pessoa — não precisa se preocupar com onde a chave física está guardada.

Quanto à proposta Blue de manter senha + MFA como contingência com prazo, discordo: prazo "explícito" vira papel morto, e o atacante vai simplesmente forçar o downgrade; para o piloto de admins, a senha deveria ser desligada desde o dia 1. Também questiono a ideia de "alertas priorizando recovery seguido de acesso incomum" — isso é detecção reativa, quando o que precisa é prevenção (bloqueio ativo).

No argumento do dono sobre custo, concordo com o chargeback mas aponto que "implementação leve" é exatamente onde ele vai cortar o recovery — e cito o custo real de um incidente via helpdesk (tipo o caso MGM, ~100 milhões de dólares) como contraponto numérico. Para passkeys de cliente, o fallback via SMS mantém a fraude de account takeover viva, então respondo à crítica de "segurança genérica" trazendo um cenário em dinheiro concreto. Vou escrever cerca de 230 palavras.

**Discordo do GRC.** Esperar não fecha o ponto cego do recovery, porque o helpdesk já é meu vetor hoje, com senha. Foi assim que o Scattered Spider entrou na MGM, com prejuízo na casa de centenas de milhões de dólares. O "risk assessment antes de tudo" adia o piloto, mas o atacante não adia nada. Há também um erro técnico na pergunta sobre revogação em desligamento: a passkey é vinculada ao relying party. Se você remove o registro no seu IdP e encerra as sessões, a chave que ficou na nuvem pessoal do funcionário não abre mais nada. O risco real da nuvem pessoal é o *registro* e a *sincronização* em contas privilegiadas, e isso se resolve com attestation e chave de hardware, sem esperar seis meses de comitê.

**Discordo do Blue** em manter "senha + MFA resistente a phishing como contingência com prazo". Prazo é papel. Eu faço downgrade para a senha e o MFA resistente a phishing nem entra na jogada. No grupo privilegiado, a senha deve ser desligada no dia 1. Além disso, "alertar recovery seguido de acesso incomum" é detecção depois do fato. Eu quero bloqueio: cadastro de nova credencial exige reautenticação forte, e há espera mais aprovação dupla para contas críticas.

**Ao Dono do negócio:** você pediu risco em dinheiro, então aí vai. O custo de reset de senha é migalha perto de um takeover de conta de admin ou de um ATO em massa de clientes. Mas se "implementação leve" significar cortar o recovery, você paga a economia em dobro. Se o cliente ainda recupera a conta por SMS, o fraudador faz o mesmo e o ganho em chargeback evapora.

**Blue team** (rodada 2): Discordo do **Red Team** em dois pontos. “Matar o fallback” para todos imediatamente é operacionalmente irrealista: perda/troca de dispositivo e exceções legítimas existem. E recuperação por vídeo não é controle escalável nem confiável contra deepfakes e pressão sobre suporte. O objetivo deve ser **reduzir e endurecer** fallback, com prazo de retirada, não fingir que ele desaparece no dia um. Também não trataria *attestation* como solução universal: a compatibilidade e a qualidade do sinal variam; para privilégios altos, chaves FIDO2 gerenciadas são mais sustentáveis.

Ao **GRC**, discordo de esperar o pacote documental completo antes de agir. Um piloto controlado é justamente a forma de produzir evidência para o risk assessment: volume de recovery, causas de falha, cobertura de logs e impacto em desligamentos. Concordo que não há expansão sem dono do processo, trilha de auditoria e revogação testada.

Ao **Dono do negócio**, a conta de 12 meses é insuficiente se considerar apenas resets e fraude atual. Inclua custo de integração, suporte no pico de adoção, contas compartilhadas, controles de recovery e plantão de incidentes. Uma migração barata que eleva takeover via helpdesk destrói a economia prometida.

Minha resposta à crítica de manter senha: concordo que senha paralela é dívida de segurança. Por isso deve haver datas e critérios de saída: para admins, senha/SMS desativados já; para usuários gerais, contingência limitada, monitorada e removida por coortes.

Alertaria somente correlações acionáveis: troca de recovery ou cadastro de passkey seguida de nova sessão, privilégio elevado ou alteração de dados sensíveis. Sem equipe para responder, telemetria vira custo e não controle.

**GRC** (rodada 2): Minha posição permanece: **não migrar em produção agora** sem antes fechar a governança do ciclo de vida da credencial.

Discordo frontalmente do **Dono do negócio**. Reduzir essa decisão apenas ao custo atual de resets e chargebacks ignora o passivo regulatório e contratual. Quer ver o risco em dinheiro? Some o custo de uma sanção da ANPD por falha de controle de acesso (Art. 46 da LGPD), a perda de clientes B2B por ressalvas graves no relatório SOC 2 ou na ISO 27001 (controle A.5.17), e o impacto financeiro de uma interrupção operacional quando usuários legítimos forem bloqueados sem fluxo de recuperação homologado. Barato que não passa na auditoria sai caríssimo.

Também discordo do **Red team** na proposta de "matar o fallback" imediatamente e usar validação por vídeo no helpdesk sem antes termos procedimentos operacionais padrão (POPs) auditáveis e *Privacy Impact Assessment* (PIA) para tratar esses dados biométricos/imagem. Sem critério formal e registro de evidência do que o atendente validou, vídeo vira teatro não auditável e cria um novo risco de privacidade.

Quanto ao **Blue team**, a ideia de manter contingência temporária "com prazo para remoção" é exatamente o famoso "depois a gente formaliza" que eu não aceito. Na prática, exceções temporárias sem um *Risk Acceptance* assinado pelo executivo responsável viram permanentes e geram apontamentos de auditoria.

Só aprovo o avanço após: matriz de risco documentada, processo de *recovery* desenhado com geração de evidências para auditoria e restrição técnica (via *attestation*) contra nuvens pessoais não gerenciadas.

**Dono do negócio** (rodada 2): We need answer as Dono do negócio, rodada crítica. Need respond to Red, Blue, GRC. Need up to 250 words Portuguese. Need defend position, objective, ask how much costs and what gains, disagree with whom and why. Need not repeat. We need include concrete arguments. Need consider previous statements. We are Dono do negócio. We already said migrar agora se custo baixo e adoção não travar venda, quero números. Now criticar Red/Blue/GRC. Need point where discord and respond to criticisms made to us. No one directly criticized us? They may have implicitly. We need respond.

Need parse transcript: Red team wants migrate now but kill fallback, admins etc. Blue wants phased now, temporary contingency, telemetry. GRC wants wait, governance first, pilot with prerequisites. Dono wants migrate now if low cost and no sales impact; demands numbers.

Now rodada crítica: "aponte onde discorda das outras Personas e responda às críticas feitas a você." Need as Dono. We should disagree with GRC primarily: esperar é inaceitável, adds cost, no money risk. Disagree with Red perhaps on "kill all fallback now" maybe too rigid? Or agree? Need be critical not concorde por educação. Need mention Blue maybe too slow with phased? But Blue is also migrate phased now, so maybe agree with some but criticize operational overhead/telemetry may delay. Need address criticisms made to us: maybe GRC says não aceita "depois da implantação a gente formaliza" maybe directed at Dono? Or previous? We need respond. We can say GRC wants formalization before, but waiting costs money; we can do lightweight risk assessment in parallel, not gate. Need ask numbers.

Need be concise 250 words. We can use bullet? Probably prose.

Need ensure not repeat our previous statement? "Não repita o que já foi dito" but we can reference. Need maybe not repeat "quero números" too much? But can ask specifics.

Let's draft.

Possible content:

- Discordo do GRC: esperar para formalizar governança é custo sem receita. Cada mês com senha mantém phishing/chargeback e helpdesk. Se o risco é alto, me mostre o valor esperado de perda anual; sem número, não justifica travar. Aceito piloto condicionado, mas não como desculpa para não começar: risco pode ser mapeado em duas semanas, não trimestre.

- Red tem razão no fallback, mas discordo de exigir matar todo fallback antes de lançar para todos. Para a massa, posso lançar passkey como opção e reduzir atrito; para admins, sim, removo senha/SMS. Não vou atrasar a receita por perfeccionismo.

- Blue: faseado ok, mas telemetria demais vira projeto de seis meses. Comece com admins/financeiro e KPIs de fraude/custo, não com painel de alerta sofisticado. Adoção não pode parar venda.

- Críticas a mim: ninguém apresentou custo de manter vs migrar. GRC fala em conformidade, mas conformidade sem perda financeira não paga a conta. Se o risco é real, precifique. Red/Blue querem controle, mas não mostraram o ganho em reais. Preciso de: custo mensal de reset/fraude, custo de implantação por usuário, impacto em conversão. Com isso, decido em dias.

Need maybe mention response to criticism "depois da implantação a gente formaliza" - don't accept? We can say we don't propose no governance, but governance proporcional ao risco, em paralelo. Need maybe no more than 250.

Let's count. Need maybe around 200.

We should ensure Portuguese. Need not be too long. Let's write final.Discordo do **GRC**: esperar para formalizar governança é custo sem receita. Cada mês com senha é phishing, chargeback, fraude de conta e ticket de reset. Se o risco é alto, me traga o valor esperado de perda anual em reais. Sem número, não justifica travar a migração. Aceito piloto condicionado, mas com prazo curto: risk assessment em duas semanas, não trimestre. Formalizar depois de iniciar não é descaso — é governança proporcional ao risco.

Do **Red**, concordo que fallback fraco anula passkey, mas discordo de exigir matar todo fallback antes de lançar para a base. Para a massa, passkey opcional já reduz fraude sem travar venda. Para admins e financeiro, removo senha/SMS no lançamento. Não vou atrasar receita por perfeccionismo.

Do **Blue**, faseado ok, mas telemetria excessiva vira projeto de seis meses. Comece por admins e financeiro, com KPI de fraude e custo de reset, não painel sofisticado. Adoção não pode encarecer nem parar a esteira.

Quanto às críticas: ninguém respondeu minha pergunta. Quero dois números: custo mensal de manter senha (reset, fraude, suporte) e custo por usuário da migração. Sem isso, qualquer posição — inclusive “esperar” — é opinião, não decisão. Se o custo de migrar for menor que a perda de 12 meses, eu autorizo agora.

**Red team** (rodada 3): Preciso responder como Red Team nesta rodada de crítica, em português, abordando a pergunta do moderador sobre custos mesmo sem dados exatos, oferecendo um framework de análise, e respondendo às críticas feitas anteriormente.

Vou conceder o ponto sobre vídeo (deepfakes são risco real) e sugerir alternativas mais seguras como validação presencial ou chave de hardware adicional; concordar que attestation FIDO2 deve se limitar a contas privilegiadas; aceitar fallback faseado para o público em massa, mas insistir que recuperação por SMS não pode ser equivalente a passkey — propor um período de carência de 24-72h com notificação multicanal antes de permitir registro de nova passkey. Também vou discordar do Dono quanto à ideia de que passkey opcional reduz fraude, argumentar contra o Blue sobre alertas serem suficientes sem prevenção, e sugerir que a GRC formalize aceite de risco assinado para quem mantém SMS, encerrando com a resposta direta ao moderador sobre o dono do risco residual e prazo de 90 dias, tudo dentro do limite de 250 palavras.

**Aceito duas críticas e rebato o resto.**

**Blue e GRC têm razão sobre vídeo.** Deepfake e pressão sobre o atendente derrubam esse controle. Retiro a proposta de vídeo como mecanismo único. Para privilegiados, a recuperação passa por presença física ou aprovação dupla, com emissão de nova chave de hardware pelo TI. Também aceito que attestation não é universal. Eu a exigiria só onde há chave gerenciada, ou seja, no grupo privilegiado.

**Discordo do Dono.** "Passkey opcional para a massa reduz fraude" é falso enquanto a senha continuar valendo. O atacante escolhe a conta que ainda tem senha e SMS. O ganho em chargeback só aparece quando o usuário migrado perde a senha de verdade. Para clientes, o mínimo é:
- recuperação que não registra passkey nova na hora, com espera de 24 a 72 horas;
- aviso em todos os canais;
- limite de ações sensíveis logo após a recuperação.

**Discordo do GRC em uma coisa e aproveito outra.** Não aceito travar o piloto por comitê, porque o helpdesk já está exposto hoje. Mas o *Risk Acceptance* assinado é bom: quem mantiver SMS ou senha no grupo crítico assina com nome e data.

**Ao Moderador:** não tenho os números da empresa, só a fórmula. A perda evitada é o número de ATOs por ano vezes a perda média (fraude, suporte, chargeback), mais a cauda de um incidente tipo MGM. O piloto com admins custa algumas dezenas de chaves de hardware e horas de processo. O risco residual fica com o executivo do P&L, com revisão em 90 dias. Se o piloto custar mais que a perda evitada, o problema é o desenho do recovery, não a passkey.

**Blue team** (rodada 3): Discordo do **Dono do negócio**: passkey “opcional” para a base não deve ser contabilizada como redução de risco enquanto senha e SMS continuarem como rota equivalente. O atacante escolherá a rota barata. Isso pode ser válido como experimento de conversão, mas não como justificativa de economia em fraude. E a telemetria proposta não é um painel caro: são eventos nativos do IdP correlacionados em poucas regras acionáveis.

Discordo do **Red Team** em desligar senha no dia 1 sem validar recuperação e contingência técnica. Para administradores, o objetivo é passwordless imediato, mas com duas chaves FIDO2 gerenciadas por pessoa, estoque para substituição e conta break-glass segregada, monitorada e testada. Aprovação dupla e espera reduzem fraude, mas sem operação de plantão podem bloquear uma mudança urgente e virar incidente de disponibilidade.

Discordo do **GRC** em condicionar o piloto a toda a documentação prévia. Documento não impede takeover. Antes do piloto, precisamos somente do mínimo operável: dono do recovery, evidência no IdP, revogação testada e procedimento de desligamento. O restante deve ser atualizado com os dados reais do piloto. Para privilégios altos, também não aceito depender de attestation como única barreira: chaves FIDO2 corporativas são mais previsíveis de operar e auditar.

Para responder ao moderador, eu levantaria em dez dias:  
- resets mensais × custo médio por ticket;  
- ATOs confirmados × perda média, chargeback e horas de resposta;  
- horas de integração, suporte e chaves físicas do piloto de 100 admins.  

O piloto avança se reduzir resets e exposição sem elevar recoveries manuais ou chamados fora de horário.

**GRC** (rodada 3): Ao **Red Team**, aceito a correção técnica sobre a revogação no IdP no desligamento. Contudo, você ignora que permitir *passkeys* sincronizadas em nuvens pessoais fere políticas de classificação de ativos e BYOD (ISO 27001 A.8.1). Se a conta pessoal do administrador não exige MFA forte na nuvem dele, herdamos essa vulnerabilidade sem visibilidade ou trilha de auditoria.

Ao **Dono do negócio** e ao **Moderador**, vocês exigem números, então vamos usar a metodologia FAIR. Se mantivermos senhas e SMS, nossa Expectativa de Perda Anual (ALE) não se resume a tickets de R$ 50 e chargebacks; inclui a probabilidade de um *takeover* crítico gerar multa de até 2% do faturamento (LGPD) e rescisões contratuais B2B por perda da certificação SOC 2. Em contrapartida, um piloto restrito a administradores usando chaves FIDO2 físicas gerenciadas e aprovação dupla presencial custa menos de R$ 30 mil em *hardware* e horas de processo. A conta fecha a favor do piloto controlado, mas **não** de liberar na massa sem governança.

Discordo do **Dono do negócio** sobre fazer "governança em paralelo". Na prática, isso significa lançar sem controle e deixar o passivo para a auditoria apontar. E se o piloto for considerado caro demais e decidirem manter senhas ou *fallback* fraco na massa, o risco residual não é meu nem da segurança: **quem assina o Termo de Aceite de Risco (Risk Acceptance) é você, Dono do Negócio**, com revisão obrigatória em 90 dias no Comitê de Risco e visibilidade para o Conselho.

**Dono do negócio** (rodada 3): Discordo do **GRC**: esperar para formalizar governança é custo sem receita. Cada mês com senha é phishing, chargeback, fraude de conta e ticket de reset. Se o risco é alto, me traga o valor esperado de perda anual em reais. Sem número, não justifica travar a migração. Aceito piloto condicionado, mas com prazo curto: risk assessment em duas semanas, não trimestre. Formalizar depois de iniciar não é descaso — é governança proporcional ao risco.

Do **Red**, concordo que fallback fraco anula passkey, mas discordo de exigir matar todo fallback antes de lançar para a base. Para a massa, passkey opcional já reduz fraude sem travar venda. Para admins e financeiro, removo senha/SMS no lançamento. Não vou atrasar receita por perfeccionismo.

Do **Blue**, faseado ok, mas telemetria excessiva vira projeto de seis meses. Comece por admins e financeiro, com KPI de fraude e custo de reset, não painel sofisticado. Adoção não pode encarecer nem parar a esteira.

Quanto às críticas: ninguém respondeu minha pergunta. Quero dois números: custo mensal de manter senha (reset, fraude, suporte) e custo por usuário da migração. Sem isso, qualquer posição — inclusive “esperar” — é opinião, não decisão. Se o custo de migrar for menor que a perda de 12 meses, eu autorizo agora.

**Red team** (rodada 4): I'm drafting my round 4 response as Red team, focusing on proposing the smallest 90-day pilot everyone could accept with clear success and stop criteria, in Portuguese and under 250 words. I also need to address Blue's critique about not disabling passwords on day one without a proper recommendation.

My plan: two FIDO2 keys per person plus a sealed, monitored break-glass credential (not synced, no SMS fallback), hardware-only passkeys for admins via AAGUID attestation, and I'm expanding the pilot scope to include helpdesk operators alongside IdP/cloud admins and finance staff with payment authority, since they're high-value targets too.

For recovery I'm requiring a second key or in-person IT verification with dual approval and a 24-hour notification delay, no single-factor video verification, plus short session TTLs and reauthentication on any new credential enrollment. I'm also designing internal red-team tests at day 30 and 75 covering helpdesk social engineering, AiTM, and cookie theft, with success defined as zero unauthorized recovery bypasses and recovery times under 4 hours, and hard stop conditions for any unauthorized credential registration or break-glass use without a ticket — all wrapped up with a signed risk acceptance and a 90-day review.

**Aceito duas correções.** Blue tem razão: desligar a senha sem break-glass testado cria incidente de disponibilidade. GRC tem razão: passkey sincronizada em nuvem pessoal não entra no grupo privilegiado. Só que o break-glass é o novo alvo. Se for uma senha qualquer, eu ataco ele. Tem de ser offline, em cofre, sem SMS, e qualquer uso dispara alerta.

**Discordo do Dono:** "passkey opcional reduz fraude" continua sem prova enquanto a senha vale. Trate como teste de conversão, não como economia de chargeback. E "governança em paralelo" só vale se o recovery estiver pronto no dia 1, porque ele é o controle, não um documento.

**O piloto mínimo de 90 dias:**
- **Escopo:** 50 a 100 contas: admins de IdP e nuvem, financeiro com poder de pagamento e **os próprios atendentes do helpdesk**, que são o alvo mais provável.
- **Credencial:** duas chaves FIDO2 por pessoa, com allowlist de AAGUID. Sem passkey sincronizada, sem senha e sem SMS.
- **Recovery:** nova chave só via a segunda chave ou presencialmente, com aprovação dupla e espera de 24h com aviso multicanal. Vídeo não conta.
- **Sessão:** reautenticação forte para cadastrar credencial e TTL curto em ações sensíveis.
- **Teste:** eu ataco nos dias 30 e 75, com engenharia social no helpdesk, AiTM e cookie roubado seguido de cadastro de chave.

**Sucesso:** zero bypass nos testes, queda nos resets e recovery legítimo resolvido em até 4h.

**Parada imediata:** qualquer credencial registrada sem autorização, uso de break-glass sem ticket, ou admin bloqueado além de 4h sem saída.

O Dono assina o aceite de risco e a revisão acontece no dia 90, com os números reais do piloto.

**Blue team** (rodada 4): Eu aceitaria um piloto de **90 dias com 30 administradores**: IAM, infraestrutura, financeiro e parte do plantão, cobrindo casos reais sem criar uma operação paralela impossível de sustentar.

**Escopo técnico:** duas chaves FIDO2 corporativas por pessoa (uso diário + reserva), registradas no IdP; senha e SMS desativados **após** o segundo registro e teste de login. Nada de passkey sincronizada para esse grupo. Conta *break-glass* segregada, em cofre, com uso alertado e teste controlado.

**Recovery:** perda de uma chave usa a reserva. Perda das duas exige abertura de chamado, validação pelo gestor e IAM, revogação das credenciais antigas e emissão de nova chave. Sem recuperação por SMS ou e-mail. Exceção de emergência só via *break-glass*, com revisão posterior.

**Discordo do Dono:** passkey opcional na base pode testar conversão, mas não entra como economia de fraude enquanto senha/SMS forem equivalentes. E os eventos mínimos do IdP não são “telemetria excessiva”: registro/remoção de chave, recovery, revogação e uso de *break-glass* são o mínimo para operar.

**Discordo do Red:** prevenção vem primeiro, mas desligar senha sem validar reserva, revogação e recuperação troca risco de takeover por indisponibilidade. Alertas não substituem bloqueio; servem para detectar falha de processo.

**Discordo do GRC** em exigir documentação completa antes do piloto; exijo apenas POP, dono do recovery, logs e teste de revogação antes do início.

**Sucesso:** 100% com duas chaves; senha/SMS removidos; revogação testada em até 15 minutos; zero recovery não autorizado; nenhum incidente crítico de indisponibilidade.  
**Parada:** qualquer bypass por suporte, falha de revogação ou retorno à senha para restaurar serviço.

**GRC** (rodada 4): Respondendo à crítica de **Red e Blue** de que "documento não impede takeover": sem procedimento formalizado antes do dia 1, o atendente do helpdesk improvisa na primeira pressão de um diretor bloqueado. Improviso não deixa rastro e invalida o nosso SOC 2. E ao **Dono do negócio**, que aceitou um *risk assessment* de duas semanas: ótimo, mas discordo de já mirar na massa. O piloto é estritamente para gerar a evidência que falta na nossa matriz de risco.

Aceito destravar o piloto de 90 dias agora, desde que assinado um termo de escopo fechado com as seguintes condições auditáveis:

1. **Escopo e Chaves:** 50 usuários críticos (TI/Admins e Financeiro). Proibido *passkey* sincronizada em nuvem pessoal; uso exclusivo de **duas chaves FIDO2 físicas corporativas** por usuário (uma principal, uma de backup em cofre/posse segura), registradas como ativos no inventário (ISO 27001 A.8.1), com *attestation* ativa e bloqueio total de senha/SMS.
2. **Processo de Recovery:** Perdeu ambas as chaves? Zero recuperação remota. Fluxo exige abertura de chamado formal, validação presencial com RH/Segurança, aprovação dupla registrada no sistema (CISO + Gestor da área) e emissão de nova chave física. Para emergências de madrugada, uso de conta *break-glass* sob custódia dividida, cujo uso dispara auditoria imediata.
3. **Critérios de Sucesso (Go):** 100% dos fluxos de *recovery* e revogação executados com trilha completa de auditoria; zero *bypasses* ou exceções informais no período.
4. **Critérios de Parada (Kill Switch):** Qualquer tentativa de *downgrade* forçado em produção para restaurar acesso rápido, falha na retenção de logs do IdP ou indisponibilidade operacional crítica por falha no procedimento de *break-glass*.

**Dono do negócio** (rodada 4): We need answer as Dono do negócio, rodada after moderator asks: "Dado que ninguém tem os números reais, qual é o menor piloto (quantos admins, quais chaves, qual processo de recovery) que todos aceitariam como teste de 90 dias, com critérios de sucesso e de parada definidos antes de começar? Rodada de crítica: aponte onde discorda das outras Personas e responda às críticas feitas a você."

We need produce final in Portuguese, up to 250 words, objective, ask costs/gains, disagree concretely. Need internal name a27ce07c07. We are Dono. Need respond to moderator, propose minimal pilot with numbers/process/criteria, and critique others.

We need consider previous transcript. We already in rodada 3 said we want numbers, etc. Moderator now asks specific. Need answer as Dono: perhaps propose smallest pilot 10 admins? We need decide. Should be concrete: quantos admins, quais chaves, processo recovery, criteria success/stop. Also criticize: GRC formalizing before, Red wants kill fallback for massa, Blue telemetry. Need respond to criticisms made to us in last round: Red says "discordo do Dono: passkey opcional para massa reduz fraude é falso enquanto senha continuar valendo"; Blue says "Discordo do Dono: passkey opcional para a base não deve ser contabilizada como redução de risco"; GRC says "Discordo do Dono sobre governança em paralelo", and "quem assina Termo de Aceite é você, Dono". We need respond.

Need 250 words max. We can be concise.

We need formulate pilot:

- Menor piloto: 10 admins? maybe 15 across TI/financeiro? But dono wants low cost, minimal. Use admins privileged. "10 admins de TI/financeiro, 2 chaves FIDO2 por pessoa + 2 de backup" maybe cost around R$ 3.000? Need not exact maybe. Process recovery: "recuperação presencial ou via aprovação dupla por dois sêniores; prazo de 24h; sem SMS/email; registro de nova chave bloqueado por 48h com alerta." Criteria success: "zero takeover via recovery nos 90 dias; redução de resets de senha nesse grupo em ≥50%; nenhuma perda de disponibilidade em operação crítica." Stop criteria: "se >2 incidentes de conta bloqueada com impacto em operação, ou custo de suporte desse piloto >10% do custo de senha." Maybe.

Need answer criticisms: To Red and Blue: "passkey opcional para massa é experimento de conversão, não economia de fraude; aceito a crítica, por isso piloto não será opcional: será passwordless para admins/financeiro." To GRC: "não é governança paralela sem controle; é piloto com escopo pequeno e métricas. Se quiser, ponho no Risk Acceptance com meu nome, mas sem travar início; 90 dias e revisão." Need maybe say agree with GRC on risk acceptance sign but not on waiting.

Need not repeat previous? We can refer. Need ensure less than 250 words. We can count roughly.

Let's draft in Portuguese:

---

**Dono do negócio (rodada 3)**

Piloto mínimo: **10 admins** (5 TI, 5 financeiro) com duas chaves FIDO2 físicas por pessoa (uma reserva) + 2 chaves de quebra de vidro segregadas, sob custódia do CISO. Recovery: aprovação dupla por dois seniores (chamada/vídeo interna), espera de 24–48h, sem SMS/email; nova chave só após confirmação do gestor, com alerta. Custo estimado: R$ 4 mil–6 mil em hardware e horas internas.

Critérios de sucesso em 90 dias: **(i)** zero takeover nesse grupo; **(ii)** redução de resets de senha ≥50%; **(iii)** nenhuma falha de acesso que pare operação financeira/TI.

Critérios de parada: um único takeover via recovery, mais de dois bloqueios críticos, ou custo de suporte do piloto ultrapassando 50% do custo mensal dos resets desses admins. Se parar, volto ao modelo atual e registro o risco.

Agora críticas:

**Aceito a crítica do Red e do Blue** sobre passkey opcional para a massa não reduzir fraude se senha/SMS continuarem. Têm razão: isso vira experimento de conversão, não economia. O piloto, portanto, não será opcional: é passwordless para os 10 admins, senha desligada desde o dia 1.

**Discordo do GRC** quando diz que governança em paralelo é descaso. É justamente o contrário: pequeno, medido, com critério de parada. Se quer meu nome no Risk Acceptance, assino, mas sem adiar o piloto por documentação prévia. O hepdesk já é o risco, ele não espera.

---

Count ~250? Need maybe okay. Let's count words:

"Dono do negócio (rodada 3)" maybe not count? We can count content.

Piloto mínimo: 10 admins (5 TI, 5 financeiro) com duas chaves FIDO2 físicas por pessoa (uma reserva) + 2 chaves de quebra de vidro segregadas, sob custódia do CISO. Recovery: aprovação dupla por dois seniores (chamada/vídeo interna), espera de 24–48h, sem SMS/email; nova chave só após confirmação do gestor, com alerta. Custo estimado: R$ 4 mil–6 mil em hardware e horas internas.

Critérios de sucesso em 90 dias: (i) zero takeover nesse grupo; (ii) redução de resets de senha ≥50%; (iii) nenhuma falha de acesso que pare operação financeira/TI.

Critérios de parada: um único takeover via recovery, mais de dois bloqueios críticos, ou custo de suporte do piloto ultrapassando 50% do custo mensal dos resets desses admins. Se parar, volto ao modelo atual e registro o risco.

Agora críticas:

Aceito a crítica do Red e do Blue sobre passkey opcional para a massa não reduzir fraude se senha/SMS continuarem. Têm razão: isso vira experimento de conversão, não economia. O piloto, portanto, não será opcional: é passwordless para os 10 admins, senha desligada desde o dia 1.

Discordo do GRC quando diz que governança em paralelo é descaso. É justamente o contrário: pequeno, medido, com critério de parada. Se quer meu nome no Risk Acceptance, assino, mas sem adiar o piloto por documentação prévia. O hepdesk já é o risco, ele não espera.

This is about 240 words. Good.

Need ensure respond to moderator. We explicitly propose minimal pilot and criteria. Need perhaps mention "menor piloto todos aceitariam" maybe "10 admins" enough. We need maybe note no numbers exact. We have cost estimate. Could mention "não vou esperar números reais, proponho este teste". Good.

Need maybe include "discordância" with others. We did.

Need ensure no repeated exact phrases from previous? We reused some but okay. Need maybe "hepdesk" typo -> helpdesk. Need correct.

Let's final in Portuguese.**Dono do negócio (rodada 3)**

Piloto mínimo: **10 admins** (5 TI, 5 financeiro) com duas chaves FIDO2 físicas por pessoa (uma reserva) + 2 chaves de quebra de vidro segregadas, sob custódia do CISO. Recovery: aprovação dupla por dois seniores, espera de 24–48h, sem SMS/email; nova chave só após confirmação do gestor, com alerta. Custo estimado: R$ 4–6 mil em hardware e horas internas.

Critérios de sucesso em 90 dias: **(i)** zero takeover nesse grupo; **(ii)** redução de resets de senha ≥50%; **(iii)** nenhuma falha de acesso que pare operação financeira/TI.

Critérios de parada: um único takeover via recovery, mais de dois bloqueios críticos, ou custo de suporte do piloto ultrapassando 50% do custo mensal dos resets desses admins. Se parar, volto ao modelo atual e registro o risco.

Agora críticas:

**Aceito a crítica do Red e do Blue**: passkey opcional para a massa não reduz fraude se senha/SMS continuarem. Têm razão: isso vira experimento de conversão, não economia. O piloto, portanto, não será opcional: é passwordless para os 10 admins, senha desligada desde o dia 1.

**Discordo do GRC** quando diz que governança em paralelo é descaso. É justamente o contrário: pequeno, medido, com critério de parada. Se quer meu nome no Risk Acceptance, assino, mas sem adiar o piloto por documentação prévia. O helpdesk já é o risco, ele não espera.

## Moderador

- rodada 2: Red Team e Blue Team concordam em migrar por fases, começando por admins e contas privilegiadas, mas divergem sobre remover senha e SMS de imediato e sobre o peso da telemetria. GRC exige risk assessment, donos do risco e fluxos de recuperação antes de qualquer piloto, enquanto o Dono do negócio aceita migrar agora se o custo for baixo, mas nenhuma posição apresentou números comparáveis de custo de manter senha versus custo de migrar. O consenso sobre o helpdesk como vetor de ataque é forte, mas o caminho de recuperação ainda não tem desenho aceito por todos.
- rodada 3: Todos concordam que o helpdesk e o fallback por SMS/senha são o elo fraco, e que admins devem migrar primeiro. A divergência continua: o Dono quer lançar já com base em números de custo, o GRC exige governança e Risk Acceptance antes do piloto, e Red e Blue discordam sobre desligar senha no dia 1 e sobre o peso de telemetria e attestation. Ninguém apresentou ainda os números de custo de manter senha versus migrar.
- rodada 4: Há convergência sobre um piloto de 90 dias com admins, chaves FIDO2 físicas, senha/SMS desligados no grupo crítico e recovery sem SMS, e-mail ou vídeo isolado. Persistem divergências sobre o tamanho do escopo (10, 30 ou 50-100 contas, incluindo helpdesk), o prazo e a forma do recovery (espera de 24h ou 48h versus resolução em até 4h) e se a documentação de governança precisa existir antes do início. O Dono ainda não respondeu ao argumento de que o helpdesk já é o principal vetor de risco e não pode esperar.

## Síntese

I'm planning to structure the session synthesis in Portuguese with sections on consensus, divergences, risks, open questions, and recommendation, being careful to separate fact from opinion and not invent positions. I'm also noting that Dono repeated itself verbatim in round 3 without engaging the critiques, then mislabeled round 4 as "round 3" with a reference to a call/video.

I'm comparing the different admin team numbers cited — 10 for Dono versus Red's 50-100, Blue's 30, and GRC's 50 — and checking factual claims like WebAuthn support, the MGM breach cost figures (which are inconsistently stated as ~$100M versus "centenas de milhões"), and the LGPD fine cap, which I think should be flagged as something to verify rather than stated outright.

I'm also noticing cost estimates are unvalidated (GRC's under R$30 mil for 50 users versus Dono's R$4-6 mil for 10), and there's inconsistency in which ISO 27001 version's clause numbers are being cited for asset classification and inventory — worth a light flag. The round 4 consensus seems to be converging on starting a pilot with privileged accounts and issuing two physical FIDO2 keys per person, with no synced passkeys.

For the privileged group: no SMS/email recovery, password/SMS disabled after key registration testing, break-glass credentials segregated under custody with alerts, and video isn't accepted as valid. The optional passkey rollout for the broader user base is framed as a conversion experiment rather than a fraud-economics play, which Dono accepted; risk acceptance will be signed by Dono with a 90-day review, and recovery/helpdesk remains the critical attack vector to address.

I'm now noting the disagreements: scope size varies widely (Dono says 10, Blue says 30, GRC says 50, Red says 50-100 including helpdesk agents), and the two-key-loss recovery process differs significantly across proposals -- ranging from Red's dual-approval-plus-24h-wait-plus-multichannel-alert, to Blue's manager/IAM validation with revocation and new key issuance, to GRC's in-person verification with HR/Security, to Dono's dual senior approval with a 24-48h wait and manager confirmation but no in-person requirement.

Pre-launch requirements also diverge: GRC wants a closed scope agreement, formal procedures and auditable evidence; Blue wants a minimum viable setup with logs and revocation testing; Red insists recovery must be ready day one; Dono wants a two-week risk assessment with proportional governance and no delays. Attestation, telemetry, and success criteria show similar splits -- GRC requires active attestation while Red relies on an AAGUID allowlist, Blue treats alerts as just one detection layer rather than the sole barrier, and success metrics range from Dono's 50% reduction in resets with zero account takeovers to Red's zero-bypass requirement in red-team testing.

I'm also noting disagreement on stop conditions: Dono halts the rollout after a single takeover via recovery or support costs exceeding 50% of the monthly reset budget, wanting to revert to the current model, while Blue stops by falling back to passwords to restore service and GRC stops via forced downgrade. There's tension between Dono's tolerance for more than two critical lockouts versus Red's four-hour admin lockout threshold, and I flag Dono's reset-rate metric across just ten admins as statistically weak -- that's my own analytical judgment, not a stated position. Dono also wants to move quickly with broader customer rollout afterward.

I'm cataloging the remaining disagreements: GRC won't scale to mass rollout without governance in place, Red wants customer-facing minimums like a 24-72 hour wait with notice and limited actions during that window, and Blue proposes contingency plans organized by cohort. Only Red has proposed adversarial testing, and cost estimates vary wildly between GRC's FAIR-based cap under R$30 thousand and Dono's much lower R$4-6 thousand figure, with nobody holding real numbers.

I'm listing the risk surface — break-glass processes becoming new attack targets, helpdesk social engineering, lockout-driven availability failures, permanent exceptions, cookie/session theft requiring short TTLs and reauthentication, malicious passkey registration, synced passkeys inheriting cloud account risk, deepfakes, regulatory exposure under LGPD and SOC2, unrepresentative pilot scale, and the reality that mass rollout still leaves password-based users exposed — alongside the open questions around real numbers, scope size, and whether to include helpdesk agents.

Now I'm working through recovery logistics for losing both keys overnight, who owns break-glass custody and off-hours dual approval, whether red-team testing is actually included, attestation policy, and the plan for mass/client rollout after 90 days with Blue's 15-minute revocation SLA — plus the unresolved question of who owns the recovery process, since Dono keeps repeating position without naming an owner. My recommendation leans toward framing this as a composite synthesis: start a pilot now with 30-50 users, decide on helpdesk agent scope, require two keys with no synced options and no SMS fallback once the second key is validated, split custody for offline break-glass, in-person recovery with dual approval and logging plus notification, and reconcile Red's 24-hour wait against Blue's concerns by applying the wait only to new credential registration while break-glass handles true emergencies — all gated by minimum prerequisites (POP, named owner, logging, revocation testing, signed risk acceptance) completable within two weeks, with unified success/stop criteria and red-team testing running in parallel.

I'm also factoring in Blue's 10-day data collection window before the pilot and deferring the mass-rollout decision to day 90 to keep scope tight. For the final write-up I'm planning a substantial but focused document, using tables to lay out the pilot design divergences, and clearly labeling statements as [Fato] or [Opinião] with a convention note at the top before diving into the full response.

# Síntese da Sessão: Migrar a autenticação para passkeys agora ou esperar?

**Convenção:** **[Fato]** indica um registro do que foi dito ou proposto na sessão, ou uma afirmação técnica não contestada. **[Opinião]** indica a posição ou avaliação de uma persona. **[Não verificado]** indica um número ou afirmação citada sem fonte ou dado da empresa. A seção *Recomendação* é avaliação desta síntese, não de uma persona.

**Evolução das posições.** Na rodada 1, Red e Blue defendiam migrar agora, o GRC defendia esperar e o Dono aceitava migrar se o custo fosse baixo. Na rodada 4, as quatro personas aceitaram iniciar já um piloto de 90 dias restrito a contas privilegiadas. A divergência passou a ser de desenho, não de decisão.

---

## 1. Consensos

Na rodada 4, todas as personas concordaram com os pontos abaixo, salvo indicação em contrário.

- **Piloto agora, restrito a contas privilegiadas** (admins/TI e financeiro). O GRC deixou de exigir "esperar" e aceitou destravar o piloto com condições. **[Fato]**
- **Duas chaves FIDO2 físicas por pessoa**, uma principal e uma reserva. **[Fato]**
- **Senha e SMS desativados no grupo do piloto.** O Blue condiciona a desativação ao registro e teste da segunda chave. **[Fato]**
- **Sem recuperação por SMS ou e-mail** no grupo do piloto. **[Fato]**
- **Sem passkey sincronizada em nuvem pessoal no grupo privilegiado.** Red, Blue e GRC disseram isso explicitamente. O Dono não comentou, mas propôs apenas chaves físicas. **[Fato]**
- **Conta break-glass segregada**, sob custódia e com alerta a cada uso. **[Fato]**
- **Vídeo não vale como mecanismo de recuperação.** O Red retirou a proposta após as críticas de Blue e GRC sobre deepfake e pressão sobre o atendente. **[Fato]**
- **O recovery e o helpdesk são o vetor principal de risco**, hoje e depois da migração. **[Opinião compartilhada]**
- **Passkey opcional para a base não conta como redução de fraude** enquanto senha e SMS continuarem como rota equivalente. Red e Blue fizeram a crítica, e o Dono a aceitou na rodada 4, reclassificando a passkey opcional como experimento de conversão. **[Fato]**
- **O aceite de risco residual é assinado pelo Dono do negócio**, com revisão em 90 dias. O GRC propôs, o Red apoiou e o Dono aceitou. **[Fato]**
- **A revogação no IdP invalida a passkey**, mesmo que a chave continue na nuvem pessoal do funcionário, porque ela é vinculada ao relying party. O Red afirmou e o GRC aceitou a correção. **[Fato técnico não contestado]**
- **Não existem números reais da empresa.** Ninguém apresentou custo de reset, volume de ATO ou custo de migração com base em dados internos. **[Fato]**

---

## 2. Divergências

### 2.1 Desenho do piloto (posições da rodada 4)

| Item | Red | Blue | GRC | Dono |
|---|---|---|---|---|
| **Tamanho** | 50–100 contas | 30 | 50 | 10 (5 TI + 5 financeiro) |
| **Quem entra** | Admins de IdP/nuvem, financeiro com poder de pagamento e **atendentes do helpdesk** | IAM, infraestrutura, financeiro e parte do plantão | TI/admins e financeiro | TI e financeiro |
| **Attestation** | Allowlist de AAGUID, só no grupo privilegiado | Não como única barreira; prefere chaves corporativas gerenciadas | "Attestation ativa" obrigatória e chaves registradas no inventário de ativos | Não mencionou |
| **Recovery (perda das duas chaves)** | Segunda chave ou presencial, aprovação dupla, espera de 24h e aviso multicanal | Chamado, validação por gestor + IAM, revogação e nova chave | Presencial com RH/Segurança e aprovação dupla registrada (CISO + gestor) | Aprovação dupla por dois seniores, espera de 24–48h e confirmação do gestor; **sem etapa presencial** |
| **Testes adversariais** | Ataque próprio nos dias 30 e 75 (helpdesk, AiTM, cookie roubado seguido de cadastro de chave) | Não propôs | Não propôs | Não propôs |

### 2.2 Critérios de sucesso

- **Red:** zero bypass nos testes, queda nos resets e recovery legítimo resolvido em até 4h.
- **Blue:** 100% dos usuários com duas chaves, senha e SMS removidos, revogação em até 15 min, zero recovery não autorizado e nenhum incidente crítico de indisponibilidade.
- **GRC:** 100% dos fluxos de recovery e revogação com trilha de auditoria completa e zero exceções informais.
- **Dono:** zero takeover, redução de pelo menos 50% nos resets e nenhuma falha que pare a operação de TI ou financeiro.

### 2.3 Critérios de parada (o ponto mais sensível)

- **Red:** qualquer credencial registrada sem autorização, uso de break-glass sem ticket ou admin bloqueado por mais de 4h.
- **Blue:** qualquer bypass por suporte, falha de revogação ou **retorno à senha** para restaurar serviço.
- **GRC:** qualquer **downgrade forçado**, falha de retenção de logs do IdP ou indisponibilidade por falha no break-glass.
- **Dono:** um takeover via recovery, mais de dois bloqueios críticos ou custo de suporte acima de 50% do custo mensal de resets. Nesse caso, "volto ao modelo atual".

**[Fato]** Há conflito direto. Para Blue e GRC, voltar à senha é motivo de parada. Para o Dono, voltar à senha é a consequência da parada. Além disso, o gatilho do Dono é o próprio takeover, enquanto os demais param em sinais anteriores, como bypass ou credencial não autorizada.

### 2.4 Pré-requisitos antes do dia 1

- **GRC:** termo de escopo fechado, procedimento operacional formalizado e evidência auditável. Argumenta que, sem procedimento escrito, o atendente improvisa sob pressão. **[Opinião]**
- **Blue:** apenas o mínimo operável: procedimento, dono do recovery, logs e teste de revogação. O restante é atualizado com os dados do piloto. **[Opinião]**
- **Red:** o recovery precisa estar pronto no dia 1, porque ele é o controle, não um documento. **[Opinião]**
- **Dono:** risk assessment em duas semanas e governança "proporcional", sem adiar o piloto. **[Opinião]** O GRC interpreta "governança em paralelo" como lançar sem controle. O Dono rejeita essa leitura.

### 2.5 Outras divergências

- **Telemetria.** O Dono considerou a telemetria "excessiva" na rodada 2. O Blue responde que se trata apenas de eventos nativos do IdP e poucas regras correlacionadas. O Red prefere bloqueio a alerta. O Blue concorda que alertas não substituem bloqueio e servem para detectar falha de processo. **[Opinião]**
- **Espera e aprovação dupla.** O Blue alerta que, sem plantão, esses controles podem bloquear uma mudança urgente e virar incidente de disponibilidade. O Red e o Dono mantêm a espera. **[Opinião]**
- **Base de clientes e usuários gerais.** O Red quer, no mínimo, espera de 24–72h antes de registrar nova passkey após recovery, aviso em todos os canais e limite de ações sensíveis. O GRC rejeita a massa sem governança. O Blue propõe remoção da contingência por coortes. O Dono quer velocidade sem travar vendas. **[Opinião]**

**Registro de processo.** **[Fato]** A intervenção do Dono na rodada 3 repetiu literalmente o texto da rodada 2 e não respondeu às críticas daquela rodada. As respostas vieram na rodada 4, que o próprio texto rotula como "rodada 3".

---

## 3. Riscos

Riscos levantados na sessão:

- **Downgrade e fallback.** Se senha ou SMS continuarem como rota equivalente, o atacante escolhe essa rota e a passkey vira enfeite. (Red; Blue concorda)
- **Engenharia social no helpdesk.** O atacante se passa por um executivo e pede reset. O Red cita o caso Scattered Spider/MGM. (Red; Blue e GRC concordam)
- **Break-glass como novo alvo.** Se for uma senha comum, será atacada. Por isso, a proposta é que seja offline, em cofre, sem SMS e com alerta a cada uso. (Red)
- **Registro de passkey maliciosa** após roubo de sessão por infostealer. (Red)
- **Roubo de sessão pós-login.** A passkey não protege o cookie. Mitigação proposta: tempo de vida curto da sessão e reautenticação para ações sensíveis. (Red)
- **Passkey sincronizada** herda a segurança da conta Apple, Google ou do gerenciador de senhas, sem visibilidade nem trilha de auditoria. (Red e GRC)
- **Indisponibilidade e lockout.** Desligar a senha sem reserva, revogação e recovery validados troca o risco de takeover pelo de bloqueio operacional. (Blue)
- **Exceções "temporárias" que viram permanentes** sem aceite de risco assinado. (GRC)
- **Risco de privacidade** em validação por imagem ou biometria sem avaliação de impacto à privacidade. (GRC)
- **Regulatório e contratual:** sanção da ANPD, ressalvas em SOC 2 ou ISO 27001 e perda de clientes B2B. (GRC)
- **Implementação "leve" que corta o recovery** anula a economia prometida. (Red e Blue)

**Afirmações a verificar:**

- **Custo do incidente MGM.** O Red usou valores inconsistentes ("~100 milhões de dólares" em uma passagem, "centenas de milhões" em outra). Confirmar a fonte antes de usar o número em material decisório. **[Não verificado]**
- **Multa de "até 2% do faturamento" pela LGPD.** O GRC omitiu que a lei também limita a multa a R$ 50 milhões por infração (art. 52). **[Não verificado]**
- **Controles da ISO 27001.** O GRC citou A.5.17 e A.8.1 para inventário e BYOD. Convém confirmar a versão da norma, porque a numeração mudou entre a edição de 2013 e a de 2022. **[Não verificado]**
- **Custos do piloto.** O GRC estimou menos de R$ 30 mil para cerca de 50 usuários. O Dono estimou R$ 4–6 mil para 10 admins. Ambas são estimativas sem base documentada. **[Não verificado]**

**Riscos não levantados pelas personas (avaliação desta síntese):** **[Opinião]**

- Um piloto de 10 contas gera pouca evidência estatística. Uma meta de "redução de pelo menos 50% nos resets" em 10 pessoas é pouco informativa.
- Se o piloto não incluir os atendentes do helpdesk, o vetor mais citado na sessão não é testado.

---

## 4. Perguntas em aberto

1. **Números reais.** Quantos resets ocorrem por mês e a que custo por ticket? Quantos ATOs confirmados e com que perda média? Qual o custo por usuário da migração? O Blue propôs levantar esses dados em 10 dias. Ninguém foi designado para isso. **[Fato]**
2. **Tamanho e composição do piloto.** O piloto terá 10, 30, 50 ou 100 contas? Os atendentes do helpdesk entram (proposta apenas do Red)?
3. **Recovery quando a pessoa perde as duas chaves.** A etapa presencial é obrigatória? Quem aprova, e quem aprova fora do horário comercial?
4. **Break-glass.** Quem tem a custódia (o Dono sugeriu o CISO; o GRC, custódia dividida)? Como é testado e como cada uso é revisado?
5. **Dono do processo de recovery.** O Blue e o GRC exigem que exista, mas nenhum nome ou área foi definido.
6. **O que acontece se o piloto parar.** Voltar à senha, como quer o Dono, contradiz os critérios de parada de Blue e GRC. É preciso definir o plano de rollback sem que ele vire um downgrade permanente.
7. **Attestation.** A política será allowlist de AAGUID, attestation obrigatória ou nenhuma das duas?
8. **Testes adversariais.** Os testes do Red nos dias 30 e 75 entram no escopo oficial?
9. **Prazo de revogação.** O alvo de 15 minutos (proposta do Blue) é aceito pelos demais?
10. **Depois do dia 90.** Qual o critério para levar a migração a usuários gerais e clientes, e com quais controles mínimos de recovery?

---

## 5. Recomendação

*Esta seção é a avaliação desta síntese, construída sobre os pontos de convergência da sessão. Não é posição de nenhuma persona.*

**Iniciar o piloto agora, em vez de esperar.** O debate sobre "agora ou esperar" se esgotou: todas as personas aceitam um piloto imediato e restrito. O que falta decidir são cinco pontos de desenho, que podem ser fechados em até duas semanas. Esse é o prazo que o próprio Dono aceitou para o risk assessment.

1. **Escopo de 30 a 50 contas**, incluindo admins de IdP e nuvem, financeiro com poder de pagamento e uma amostra de atendentes do helpdesk. Dez contas geram evidência fraca, e o helpdesk é o vetor central da discussão.
2. **Credenciais:** duas chaves FIDO2 corporativas inventariadas e restrição de modelo (AAGUID) no grupo. Sem passkey sincronizada. Senha e SMS desligados logo após o registro e teste da segunda chave, combinando a proposta do Red com a ressalva do Blue.
3. **Recovery da perda das duas chaves:** etapa presencial, aprovação dupla registrada no sistema e espera com aviso antes de ativar a nova chave. Emergências fora do horário passam pelo break-glass, que fica offline, sob custódia dividida e gera revisão obrigatória a cada uso. Isso responde à preocupação do Blue com disponibilidade sem abrir um caminho remoto.
4. **Mínimo antes do dia 1:** procedimento operacional escrito, dono do recovery nomeado, logs do IdP habilitados, teste de revogação executado e aceite de risco assinado pelo Dono, com revisão no dia 90. Essa é a interseção das exigências de GRC e Blue.
5. **Critério de parada único:** qualquer bypass de recovery, credencial registrada sem autorização, uso de break-glass sem ticket ou falha de revogação. **Rollback não reativa a senha por padrão.** Qualquer reativação exige um novo aceite de risco.
6. **Critério de sucesso:** zero bypass nos testes adversariais dos dias 30 e 75, revogação dentro do prazo acordado, recovery legítimo em até 4h, trilha de auditoria completa e nenhum incidente crítico de indisponibilidade.
7. **Em paralelo:** levantar em 10 dias os números de reset, ATO e custo, com um responsável nomeado. Esses dados alimentam a decisão do dia 90 sobre usuários gerais e clientes, que deve ser tratada como uma decisão separada.
