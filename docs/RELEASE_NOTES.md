# 🩸 Ordo Companion v1.8.0-beta.6

## 🚀 Principais Novidades da v1.8.0-beta.6

* **Cartas de Rituais Padronizadas & Símbolos Personalizados**:
  * Novo modelo visual bipartido de **Carta de Ritual** (Nome e Descrição/Parâmetros à esquerda, Elemento e Símbolo em destaque à direita e Formas Avançadas Discente/Verdadeiro na base), disponível tanto com fundo branco econômico para impressão quanto nos temas escuros dos 5 elementos.
  * Agora você pode anexar a **imagem do símbolo do ritual** ao criar ou editar rituais no Compêndio/Homebrew (com compressão automática offline até `48KB`), ou usar automaticamente o sigilo vetorial do elemento paranormal.
* **Impressão em Lote de Cartas em Folhas A4**:
  * Novo construtor **"Imprimir Cartas de Rituais (A4)"** acessível direto da seção de Rituais da Ficha do Agente, do Compêndio e da aba Salvos/Homebrew: selecione quantos rituais quiser (inclusive múltiplas cópias), acompanhe o empilhamento automático nas folhas A4 (`2×2` com 4 cartas grandes, `2×3` com 6 cartas ou `3×3` estilo Poker com 9 cartas por A4) e imprima ou gere PDF com guias de recorte no celular Android e no PC.
* **Automação Centralizada de Operações Supabase (`supabase-ops-guardian`)**:
  * Novo especialista e skill dedicados para automatizar via CLI autenticada todas as sincronizações do projeto Supabase (migrações SQL, Edge Functions, packs curados + provas SHA-256, Secrets e Realtime VTT), incluindo resolução automática da chave `service_role` em memória no `scripts/upload_curated_packs.js`.

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.
