# Tema 2, resposta A

> Migrar a autenticação para passkeys agora ou esperar?

Preciso elaborar uma síntese em português com no máximo 450 palavras, atentando para o fato de que a rodada 4 do Red Team ficou sem posição final, apenas raciocínio vazado, e diferenciando fatos de opiniões — como o número do IBM citado pelo Red (não verificado) e o status disputado do NIST SP 800-63B-4 quanto a credenciais sincronizáveis.

O valor de R$4M mencionado pela GRC na rodada 3 não é evidenciado, e depois virou "3 contratos" na rodada 4; os números do Dono (R$50k vs R$30k) são hipotéticos. A estatística de 14% da Blue é verificável por cálculo (regra de três dá ~15%).

Estou mapeando os consensos: resistência a phishing das passkeys, risco concentrado no fallback de recuperação, aceitação de dispositivos FIDO2 vinculados para contas privilegiadas, exclusão de passkeys sincronizadas em nuvem pessoal por ora, baseline de 2 semanas, e fallback sem SMS — todos compartilhados entre Red, Blue, GRC e, parcialmente, o Dono. Já nas divergências, o ponto central é se o piloto deve começar agora ou esperar números concretos, com o Dono condicionando a decisão enquanto Red, Blue e GRC já aprovam avançar com dispositivos vinculados.

Também estou organizando as demais divergências: a trava de receita de R$4M entre GRC e Dono, os critérios para expandir passkeys sincronizadas (Red quer teste condicional, GRC quer norma de aceite, Dono nunca sem número concreto, Blue só provedores corporativos), o critério de recuperação (20 tentativas do Red vs. abordagem estatística da Blue), quem assina o risco residual (ainda não totalmente resolvido), e a lacuna de evidência de AiTM por ausência de logs. A partir disso, estou formulando a recomendação final: iniciar piloto com dispositivos vinculados/FIDO2 para contas privilegiadas, 8 semanas, orçamento limitado, kill switch, baseline em paralelo, sem passkeys sincronizadas pessoais, fallback com custódia dupla, e uma condição clara de reversão caso os contratos da GRC não sejam confirmados e o baseline mostre custo de reset menor que o do piloto — mantendo a resposta em torno de 420 palavras.

# Síntese da Sessão: passkeys agora ou esperar?

**Consensos**
- Fato técnico aceito por todos: passkeys resistem a phishing porque a credencial fica vinculada à origem.
- Red, Blue e GRC concordam que o risco principal se desloca para a recuperação e o fallback. Red e Blue rejeitam SMS ou e-mail como fallback.
- A partir da rodada 2, Red, Blue e GRC aceitam um piloto com FIDO2 físico ou passkeys device-bound para grupos privilegiados.
- Todos concordam com um baseline de 2 semanas, mas cada um pede métricas diferentes.
- Blue, GRC e Dono vetam passkeys sincronizadas em nuvem pessoal por enquanto.

**Divergências**
1. **Piloto agora: Dono vs. Red/Blue/GRC.**
   - Dono: sem custo em reais (fraude, churn ou contrato), nenhum sprint é justificado.
   - Blue: duas semanas não captam eventos raros, então exigir prova de fraude é "veto disfarçado". Além disso, a falta de log de AiTM revela uma lacuna de observabilidade, não ausência de ameaça.
2. **Receita travada: GRC vs. Dono.**
   - GRC: R$ 4 mi em contratos enterprise (3 contratos) estariam travados por exigência de MFA resistente a phishing.
   - Dono: contrato não assinado é especulação, não caixa.
   - *Alegação do GRC não comprovada na sessão.*
3. **Gate para sincronizadas na população geral.**
   - Red: aceitar como AAL2 se a recuperação passar no teste adversarial.
   - GRC: só com a versão final do NIST 800-63B-4 ou um Aceite de Risco formal assinado pelo Dono e pelo CISO.
   - Dono: nunca sem número que pague o risco.
   - Blue: apenas provedores aceitos pela empresa, com telemetria.
4. **Teste de recuperação: Red vs. Blue.**
   - Red: zero sucessos em 20 tentativas de engenharia social.
   - Blue: zero em 20 ainda é compatível com cerca de 14% de taxa real (limite de 95%). Exige teste contínuo.
5. **Responsabilidade (RACI).**
   - GRC: o Dono assina o risco do fallback.
   - Blue: assina só a capacidade operacional e o SLO.
   - Dono: assina a expansão, mas não aceitou explicitamente o risco do fallback.

**Riscos**
- Ataques ao help desk e à recuperação (Red cita o caso MGM 2023).
- Infostealer roubando sessão já emitida.
- Conta Apple/Google comprometida.
- Registro de nova passkey sem reautenticação.
- Prazo fixo para desligar o fallback criando um "penhasco operacional" (Blue).
- Ressalva em auditoria SOC 2 (GRC).
- Sobrecarga de plantão e tickets (Blue).

**Perguntas em aberto**
- **Status do NIST 800-63B-4:** Red diz que sincronizadas já valem como AAL2; GRC diz que o texto é rascunho. O moderador pediu verificação e a rodada 4 do Red não trouxe posição final. *Ponto não resolvido.*
- Os R$ 4 mi travados são documentáveis?
- Qual é o custo real de reset e suporte hoje?
- Há sinais de AiTM ou logins impossíveis nos logs?
- Quem assina formalmente o risco residual da recuperação?

**Recomendação**
Iniciar agora um piloto limitado:
- **Escopo:** apenas grupos privilegiados, com FIDO2 físico ou passkey device-bound em hardware gerenciado.
- **Duração e controle:** 8 semanas, orçamento máximo definido e kill switch.
- **Enquadramento no SOC 2:** "melhoria contínua", com o controle atual mantido como oficial.
- **Fallback:** FIDO2 físico com dupla aprovação e alerta ao SOC.
- **Em paralelo:** baseline de 2 semanas e teste adversarial recorrente da recuperação.

Expansão para sincronizadas: suspensa até haver a confirmação do NIST ou um Aceite de Risco formal.

**Condição de mudança:** se o baseline mostrar custo operacional anualizado de autenticação abaixo do custo do piloto **e** a exigência contratual citada pelo GRC não for confirmada por documento, suspender o piloto e adotar a posição de espera do Dono.
