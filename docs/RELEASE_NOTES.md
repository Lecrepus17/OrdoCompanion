# 🩸 Ordo Companion v1.8.0-beta.5

## 🚀 Principais Novidades da v1.8.0-beta.5

* **Leitor de PDFs Estável no PC e Web (PWA)**:
  * Corrigido o problema que fazia as páginas do leitor de PDFs piscarem em loop na versão Web e no aplicativo para PC (`SOL-ERR-002`).
  * Os modos de rolagem contínua, página única e leitor embutido do navegador agora permanecem estáveis e fluidos durante a navegação e o ajuste de zoom, priorizando o arquivo local salvo no aparelho.
* **Mesa Virtual (VTT) — Presença Corrigida, Troca de Agente e Ferramentas do Mestre**:
  * Corrigida a colisão de identidade entre dispositivos na Mesa Virtual (`SOL-ERR-004`): cada aparelho agora gera um ID único persistente e o painel exibe claramente se a sala está **Online (Realtime)** ou em **Simulação Local**.
  * Jogadores e Mestres podem trocar de ficha (ou entrar como Espectador) sem sair da sala (`SOL-MEL-004`).
  * O Mestre agora conta com ajuste rápido de PV, ocultação e remoção de combatentes, sussurros direcionados a jogadores específicos, revelar/ocultar pistas, limpeza de cena e o menu **Ferramentas do Mestre** dentro da própria mesa (`SOL-MEL-006`).
* **Armaria, Categorias Canônicas & Navegação Web na Ficha (`SOL-ERR-006`)**:
  * Corrigido o bug que devolvia para a lista de agentes (ou de campanhas) no navegador Web após salvar ou fechar modais na ficha e na Área do Mestre.
  * Corrigido o cálculo de categoria da 1ª maldição em armas (`+II` na 1ª, `+I` nas demais, *Livro Base* p. 154) e impedido que o poder *Remendão* reduzisse erroneamente a categoria de armas salvas como equipamento geral.
  * Edição de armas no Inventário agora abre diretamente a Oficina da Armaria, cards na aba **Ataques** exibem o badge **`Cat.`**, a pré-visualização de impressão acompanha a categoria efetiva da ficha e os cards da Armaria mostram os **agentes vinculados**.
* **Armadura dos Couraças (*Arquivos Secretos #03*) no Compêndio e Assistente de Proteções (`SOL-ERR-001` + `SOL-MEL-002`)**:
  * Incluída a *Armadura dos Couraças* (0 espaços, dispensa proficiência, Defesa `+10` a `+20` por semana, RD Balístico/Impacto/Perfuração `5` e `Sangue 10`, vulnerabilidade a `Morte`) no pack de *Arquivos Secretos #03* e no Assistente de Proteções quando o suplemento estiver desbloqueado.
* **Progressão NEX 35%/INT, Retrato do Agente com Compressão no Android & Consentimento LGPD (`SOL-ERR-005` + `SOL-MEL-005` + `SOL-MEL-003`)**:
  * A tela de avanço de NEX agora explica claramente que *Grau de Treinamento* (35%/70%) promove apenas perícias já Treinadas, avisa quando há menos perícias elegíveis do que a cota e passa a conceder a escolha de **+1 perícia treinada** ao aumentar **Intelecto (INT)** nos marcos 20/50/80/95%.
  * Imagens de retrato do agente agora são redimensionadas e comprimidas automaticamente também no **Android APK** até o novo teto seguro de **96KB** (`256×256` JPEG).
  * A Central de Suporte lembra o aceite de privacidade (LGPD) após a primeira confirmação para a versão vigente da Política, mantendo o interruptor sempre visível para revogação a qualquer momento.
* **G.L.I.T.C.H. — Respostas Curtas & Diálogo Curto entre 2 Personas (`SOL-MEL-001`)**:
  * Adicionado o botão rápido **`⚡ Curtas`** no Oráculo para respostas objetivas em qualquer provedor (`Gemini`, `Groq`, `OpenRouter`, `Ollama` e `Offline`).
  * Com o modo **Roleplay Livre** ativo, agora é possível escolher uma **2ª Persona** na barra compacta **`2ª:`** para gerar diálogos curtos em turnos coloridos entre duas Relíquias ou Personagens em uma única requisição.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.
