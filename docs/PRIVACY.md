# Política de Privacidade — Ordo Companion

**Última atualização:** 13 de dezembro de 2026  
**Aplicativo:** Ordo Companion (Android, Web e Desktop PWA)  
**Controlador e Encarregado (DPO — Art. 41 da LGPD):** Desenvolvedor independente do Ordo Companion — `pedro.eduardo1777@gmail.com`  
**URL Pública:** `https://ordo-companion.expo.app/privacy`

Esta Política de Privacidade descreve, em conformidade com a **Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)**, como o **Ordo Companion** coleta, armazena, utiliza, compartilha e permite excluir informações dos usuários ao utilizar o aplicativo e seus recursos opcionais online.

---

## 1. Controlador, Encarregado (DPO) e Canal de Atendimento

* **Controlador dos Dados:** Desenvolvedor responsável pelo projeto de código aberto **Ordo Companion** (pessoa física, sem fins lucrativos).
* **Canal de Atendimento de Privacidade / Encarregado (Art. 41 da LGPD):** `pedro.eduardo1777@gmail.com`
* **Prazo de Resposta:** Solicitações referentes a direitos de titulares são respondidas em até **15 (quinze) dias**.

---

## 2. Arquitetura Offline-First (Armazenamento Local)

O **Ordo Companion** funciona prioritariamente de forma offline (**Offline-First**). Por padrão, todas as suas fichas de agentes, campanhas, ameaças, armas customizadas, itens, anotações, favoritos, conversas do G.L.I.T.C.H. e preferências ficam armazenados exclusivamente no armazenamento local do seu próprio dispositivo (`AsyncStorage` e sistema de arquivos no Android; `localStorage` e `IndexedDB` no navegador Web/PC).

Você **não é obrigado** a criar conta ou conectar serviços externos para utilizar os recursos principais do aplicativo.

---

## 3. Bases Legais e Finalidades do Tratamento (Art. 7º da LGPD)

Cada recurso opcional que envolve transmissão de dados pessoais ou técnicos opera estritamente sob as seguintes bases legais:

| Recurso Opcional | Dados Tratados | Base Legal (LGPD Art. 7º) | Finalidade |
| :--- | :--- | :--- | :--- |
| **Google Drive Sync (OAuth 2.0)** | Nome, e-mail, foto de perfil do Google, tokens OAuth locais e backup JSON / PDFs em `appDataFolder` | **Consentimento** (Art. 7º, I) | Backup pessoal e sincronização entre dispositivos do próprio usuário |
| **IA G.L.I.T.C.H. (Provedores Externos)** | Pergunta digitada/transcrita, histórico recente e resumo opcional da ficha vinculada | **Consentimento** (Art. 7º, I) | Responder dúvidas de regras ou roleplay usando provedor escolhido pelo usuário |
| **Microfone / Voz (`RECORD_AUDIO`)** | Áudio captado pontualmente ao acionar o ditado por voz | **Consentimento** (Art. 7º, I) | Transcrição local/OS de fala para texto no G.L.I.T.C.H. |
| **Central de Suporte & Proxy** | Título, descrição, passos, nome/contato opcional, diagnóstico técnico opcional e IP transitório em memória | **Consentimento** (Art. 7º, I) e **Legítimo Interesse** (Art. 7º, IX — proteção anti-spam) | Receber relatos de bugs/melhorias no Discord de suporte e evitar abuso/spam |
| **Verificação de Posse de PDF (`curated-book-pack`)** | Identificador do livro, tamanho em bytes e hashes `SHA-256` de 3 amostras locais de bytes (nunca o arquivo PDF), além de IP transitório de rate limit | **Execução de funcionalidade solicitada** (Art. 7º, V) e **Legítimo Interesse** (Art. 7º, IX — proteção anti-abuso e direitos autorais) | Validar posse legítima do PDF no dispositivo do usuário para entregar o pack estruturado correspondente em cache offline |
| **Mesa Virtual (VTT)** | Apelido na sala, código de sala e snapshot de sessão (PV/PE/SAN/PD, rolagens, iniciativa, cenas) | **Execução de funcionalidade solicitada** / **Consentimento** (Art. 7º, I e V) | Sincronização em tempo real entre participantes da mesma sala (`ORD-XXXX`) |

---

## 4. Integração Opcional com o Google Drive (Google OAuth 2.0)

Caso você opte voluntariamente por conectar sua conta Google na aba **Perfil ➔ Nuvem** para sincronizar e fazer backup dos seus dados entre dispositivos, o aplicativo solicita os seguintes escopos mínimos da API do Google:

1. `https://www.googleapis.com/auth/drive.appdata`  
   * **Finalidade:** Acesso restrito **exclusivamente à pasta oculta dedicada ao aplicativo (`appDataFolder`)** no seu próprio Google Drive, utilizada para salvar e sincronizar seu backup JSON (`ordem_paranormal_backup_v1.json`) e eventuais PDFs adicionados por você.
   * **O que NÃO acessamos:** O Ordo Companion **não** solicita acesso de leitura, listagem, modificação ou exclusão a nenhum outro arquivo, foto, documento ou pasta do seu Google Drive pessoal.
2. `https://www.googleapis.com/auth/userinfo.profile`  
   * **Finalidade:** Exibir seu nome e foto de perfil dentro da tela de conta vinculada do aplicativo para que você saiba qual conta Google está conectada.
3. `https://www.googleapis.com/auth/userinfo.email`  
   * **Finalidade:** Exibir o endereço de e-mail da conta conectada na interface de sincronização do aplicativo.

### 4.1. Conformidade com a Política de Dados de Usuário dos Serviços de API do Google (*Limited Use*)
O uso e a transferência de informações recebidas das APIs do Google pelo **Ordo Companion** estão em estrita conformidade com a [Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data Policy)](https://developers.google.com/terms/api-services-user-data-policy), incluindo os requisitos de **Uso Limitado (*Limited Use*)**:
* Os tokens de acesso (`access_token`, `refresh_token`) permanecem salvos **localmente no seu dispositivo**; o desenvolvedor não mantém servidor próprio armazenando suas credenciais ou backups do Google Drive.
* Seus dados do Google nunca são vendidos, alugados, usados para publicidade ou compartilhados com corretores de dados ou terceiros.
* Os dados acessados via Google OAuth são usados unicamente para fornecer a funcionalidade de backup e sincronização pessoal iniciada por você.

---

## 5. Microfone, Outros Recursos Opcionais Online e Proxy Anti-Spam

* **Microfone e Reconhecimento de Voz (`RECORD_AUDIO`):** A permissão de microfone é **opcional** e utilizada exclusivamente quando você aciona o botão de ditado por voz na aba do **G.L.I.T.C.H.**. O áudio captado é processado pelo serviço nativo de reconhecimento de fala do seu dispositivo/sistema operacional (como o Google Speech Services no Android) para transcrição em texto; o Ordo Companion **não grava, não armazena e não envia arquivos de áudio** para servidores do desenvolvedor.
* **Mesa Virtual (VTT) via Supabase Realtime:** Quando você cria ou entra voluntariamente em uma sala de mesa virtual (`ORD-XXXX`), os dados da sessão daquela sala (nome do personagem, PV/PE/SAN/PD da mesa, rolagens e iniciativas) são transmitidos em tempo real entre os participantes conectados à mesma sala utilizando a infraestrutura do Supabase, sem persistência permanente em banco de dados pelo aplicativo.
* **Assistente G.L.I.T.C.H. (IA):** O aplicativo oferece modo **100% Offline** local ou execução local via **Ollama** (sem envio de dados à internet). Caso você opte por um provedor externo (como Google Gemini, Groq ou OpenRouter), apenas a sua pergunta, o histórico recente da conversa e o resumo contextual da ficha vinculada são enviados diretamente ao provedor escolhido.
* **Central de Suporte / Reporte de Erros (`support-webhook`):**
  * O envio pelo formulário do aplicativo exige **confirmação explícita de ciência e consentimento** antes da transmissão; após o primeiro aceite, a preferência é memorizada localmente por versão desta Política e pode ser **revogada a qualquer momento** diretamente no interruptor do formulário (ou ao apagar os dados locais).
  * Os relatos enviados são encaminhados via proxy seguro (`support-webhook` no Supabase) para os canais oficiais de suporte no **Discord** (`#erros` / `#melhorias`). **Atenção:** o campo **"Contato para Retorno"** é totalmente **opcional** (e nunca é preenchido automaticamente com seu e-mail sem sua ação); evite inserir dados sensíveis nos campos livres, pois canais de suporte no Discord podem ser visualizados pela equipe/comunidade de apoio.
  * Para proteção anti-spam, a Edge Function `support-webhook` mantém o **endereço IP de origem exclusivamente em memória transitória** para controle de limite de taxa (*rate limit*: máximo de 5 chamados a cada 10 minutos por IP), sem gravar o IP em banco de dados ou logs permanentes.

---

## 6. Transferência Internacional de Dados (Art. 33 da LGPD)

Como o aplicativo não opera servidores próprios no Brasil para nuvem, IA ou mensageria, a utilização **voluntária** de recursos online implica transferência internacional de dados para servidores localizados fora do Brasil (principalmente nos Estados Unidos) mantidos pelos respectivos provedores de infraestrutura:
* **Google LLC** (Google Drive `appDataFolder`, Google OAuth 2.0 e Google Gemini API);
* **Supabase Inc.** (Mesa Virtual Realtime e Edge Function `support-webhook`);
* **Discord Inc.** (recebimento de relatos na Central de Suporte);
* **Groq Inc. / OpenRouter** (quando escolhidos opcionalmente pelo usuário no G.L.I.T.C.H.).

Se você preferir que **nenhum dado saia do seu dispositivo**, utilize o app no modo Offline-First (backup manual `.json`) e o G.L.I.T.C.H. no **Modo Offline Local**.

---

## 7. Crianças e Adolescentes (Art. 14 da LGPD)

O **Ordo Companion** é uma ferramenta utilitária de apoio para RPG de mesa destinada ao público jovem e adulto. O uso por **menores de 18 anos** deve ocorrer com conhecimento e supervisão de seus pais ou responsáveis legais. **Crianças menores de 13 anos** não devem utilizar recursos que envolvam transmissão externa de dados (vinculação ao Google Drive, provedores externos de IA ou envio de formulários na Central de Suporte) sem o consentimento expresso e acompanhamento de um responsável legal.

---

## 8. Retenção, Direitos do Titular (Art. 18) e Exclusão de Dados

Você possui todos os direitos previstos no **Art. 18 da LGPD** (confirmação de existência de tratamento, acesso, correção, portabilidade, revogação do consentimento e eliminação dos dados), que podem ser exercidos diretamente no aplicativo ou pelo e-mail do controlador:

1. **Portabilidade (Exportação `.json`):** Em **Perfil ➔ Nuvem ➔ Backup e Transferência sem Nuvem**, você pode copiar ou baixar integralmente seus dados em formato `.json`.
2. **Apagar Todos os Dados Locais no App:** Em **Perfil ➔ Nuvem ➔ Privacidade, Termos & Seus Dados (LGPD)**, o botão **"Apagar Todos os Dados Locais"** remove (mediante confirmação dupla) fichas, campanhas, armas/itens customizados, histórico de suporte, histórico do G.L.I.T.C.H., PDFs em cache/IndexedDB e credenciais locais.
3. **Excluir Backup no Google Drive pelo App:** Estando conectado, o botão **"Excluir Backup no Google Drive"** apaga permanentemente o arquivo de backup JSON e os PDFs salvos na sua pasta `appDataFolder` no Google Drive.
4. **Desconectar no App & Revogar no Google:** Em **Perfil ➔ Nuvem ➔ Desconectar**, as credenciais locais são removidas e revogadas. Você também pode revogar o acesso a qualquer momento em [Minha Conta Google ➔ Permissões de terceiros](https://myaccount.google.com/permissions).
5. **Prazos de Retenção:**
   * **Dados locais:** permanecem apenas enquanto você mantiver o app/dados instalados ou até acionar **"Apagar Todos os Dados Locais"**.
   * **Backup no Drive (`appDataFolder`):** mantido até exclusão pelo usuário no app ou nas configurações do Google Drive.
   * **Mesa Virtual (Realtime):** dados trafegados apenas durante a sessão ativa em memória/broadcast.
   * **IP no Proxy de Suporte:** descartado automaticamente após a janela de **10 minutos** (ou reinício da função).
   * **Relatos enviados ao Suporte:** mantidos pelo período necessário à análise, correção do erro e histórico do projeto, podendo ser excluídos mediante solicitação informando o código de protocolo (`#ORD-...`).

---

## 9. Alterações e Contato

Esta Política de Privacidade pode ser atualizada conforme novos recursos forem adicionados ao aplicativo, mantendo sempre a transparência e a data da última revisão no topo deste documento.

Para exercer direitos da LGPD, tirar dúvidas sobre privacidade ou solicitar exclusão de relatos de suporte, entre em contato com o Controlador/Encarregado:  
📧 **`pedro.eduardo1777@gmail.com`** *(prazo de resposta: até 15 dias)*
