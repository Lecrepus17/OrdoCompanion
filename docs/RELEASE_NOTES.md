# 🩸 Ordo Companion v1.8.0-beta.2

## 🚀 Principais Novidades da v1.8.0-beta.2

* **Privacidade & LGPD**: Adicionada visualização completa da **Política de Privacidade (LGPD)** e dos **Termos de Serviço** dentro do aplicativo (e em `/privacy` e `/terms` na Web), consentimento explícito antes de enviar relatos de suporte, aviso de transparência para provedores externos de IA e botões com confirmação dupla para **Apagar Todos os Dados Locais** ou **Excluir Backup no Google Drive**.
* **Acessibilidade (WCAG 2.1 / eMAG)**: Liberado o zoom em navegadores móveis/Web, adicionado destaque visual para navegação por teclado (`:focus-visible`) e ampliado o suporte a leitores de tela nos modais de perfil, IA, temas e mesa virtual.
* **Segurança Mobile, Web & Nuvem**: Tokens de conexão do Google Drive e chaves de API da IA agora ficam protegidos no cofre nativo do sistema (`Keystore`/`Keychain` via `expo-secure-store`) e sessão isolada na Web com login Google Identity Services (GIS), além de endurecimento das políticas de rede/backup no Android e proteção CORS + rate-limit no serviço de suporte.
* **G.L.I.T.C.H. Multi-Conversas & Navegação Rápida**: Agora é possível manter até **8 conversas independentes** (com até 100 mensagens por conversa), criar, trocar, renomear inline e excluir threads no novo gerenciador de conversas, com migração automática do histórico anterior e botão flutuante **"Ir para o fim"** ao rolar mensagens antigas.
* **Temas Claro & Escuro para Todos os Elementos**: Todos os 6 temas (**Padrão**, **Sangue**, **Morte**, **Conhecimento**, **Energia** e **Medo**) agora contam com variantes dedicadas nos modos **Escuro** e **Claro** calibradas para alto contraste (WCAG AA) e alternador rápido no seletor de temas.
* **Assistente de Cena de Interlúdio & Descanso**: Novo botão **Interlúdio** na ficha de agente (`InterludeModal`) com limite de 2 ações, 4 condições de conforto (*Precário* a *Luxuoso*), suporte a Sobreviventes e **Modo PD (*Sobrevivendo ao Horror*)**, refeições (*Chef* com 2 pratos), relaxamento em grupo e detecção automática de modificadores (*Explorador*, *Mateiro*, *Notebook*, *Treinamento Militarizado*, *Turno Invertido*, *Dedo Decepado*, *Quadro de Investigação*).
* **Rastreadores Táticos de Sobrevivência na Ficha**: Seletor canônico de **Condições Ativas** (aplicando automaticamente penalidades de Defesa, Deslocamento, RD e dados nas rolagens + espelhamento na Mesa Virtual VTT), contadores contextuais `0/3` para **Morrendo** e **Enlouquecendo** (com Medicina/Diplomacia DT progressiva), alerta automático de **Dano Massivo** com DT de Fortitude, controle de **Munição por Cena** nas armas e botão **Desfazer (Undo)** rápido para PV/PE/SAN/PD.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.
