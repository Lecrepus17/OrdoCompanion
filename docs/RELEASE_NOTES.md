# 🩸 Ordo Companion v1.7.0-beta.3

## 🚀 Principais Novidades da v1.7.0-beta.3

- 🛡️ **Pontos de Determinação (PD) — *Sobrevivendo ao Horror***: Agora é possível ativar por ficha a regra opcional oficial *"Jogando sem Sanidade"* (p. 105–106), unificando PE e Sanidade em uma única barra de **PD** (mantendo PV separado) na criação do agente, subida de NEX, combates/rituais/habilidades, tela do Mestre, Mesa Virtual, impressão da ficha *Sobrevivendo ao Horror* e contexto da IA G.L.I.T.C.H.
- 🌐 **Versão Web sem Modal de Atualização Manual (`SOL-ERR-001`)**:
  - Suprime o popup de nova versão e a verificação estilo APK na versão Web (`https://ordo-companion.expo.app/`), mantendo as atualizações transparentes pelo servidor/Service Worker e preservando o aviso de nova versão exclusivamente no Android.
- 🚀 **Automação de Deploy Web & Guia Oficial de Acesso/Download (`SOL-MEL-001` / `SOL-MEL-002`)**:
  - Novo comando `npm run deploy:web` (`eas deploy --prod`) integrado ao build estático seguro e atualização do `README.md` com links diretos para acesso Web, instalação de aplicativo no PC (PWA) e download direto do `OrdoCompanion.apk`.
- 🥊 **Soqueira & Armas Especiais na Armaria (`#ORD-6553L7`)**:
  - A **Soqueira** agora pode ser selecionada na Oficina de Armas e receber modificações (*Cruel*, *Perigosa*, *Certeira*, *Discreta*, *Tática*) e maldições de armas corpo a corpo aplicadas aos ataques desarmados (Livro Base p. 68), além de mais 7 armas/itens amaldiçoados especiais dos suplementos (*Pistola Sinalizadora*, *Fuzil Alheio*, *Arpão do Pescador*, *Marreta Transtornada*, *Dupla Obsessiva*, *Cajado da Cruz de Sangue* e *Coletora*).
- 🖨️ **Impressão de Fichas PDF Calibrada & Tipografia Ordem (`#ORD-3902LE`, `#ORD-46569C`, `#ORD-19123H`, `#ORD-5112AB`)**:
  - Alinhamento pixel a pixel de todos os campos de *Sobrevivendo ao Horror* e *Livro Base* (atributos hexagonais, colunas de perícias, defesa, ataques e inventário), tipografia condensada/serifada estilo Ordem Paranormal 100% offline nos numerais e algarismos romanos, resumo completo de *Golpe Demolidor* e custo real em PE para poderes ativos.
- 🛠️ **Estabilidade da Armaria e Modais na Web (`#ORD-52534U`)**:
  - Corrige o fechamento involuntário ao abrir o seletor de Arma Base na versão Web/PC PWA.
- 🧬 **Modificadores Automáticos na Ficha (Auditoria de Modificadores — Fases 1–5)**:
  - **Ficha ao vivo = PDF**: bônus de itens (PV/PE/SAN/PD, atributos, deslocamento, resistências, crédito Magnata) e passivos de origens, classes, trilhas, poderes e itens amaldiçoados agora entram nos cálculos de Defesa, perícias, dano, DT e custo de PE.
  - **Penalidades pré-marcadas antes de rolar**: Proteção Pesada `-5`, Sobrecarga `-2d20` e falta de Kit `-5` (também exibidas no resultado), Rajada `-1d20` anulada por Compensador.
  - **Correções canônicas**: Universitário (+PE só em NEX ímpares), Sangue de Ferro com Afinidade (+2 PV/NEX, +5 Fortitude, imune a veneno/doença), Ninja Urbano (+2 em CC e Disparo), Energética (toggle de 2 PE), Consumidora sem +1d6, Dum Dum `+1x` (errata v1.2), Hell Hunters/Ferido por Ritual com escolhas condicionais e `+5` em Profissão (Meus Bebês / Laboratório de Campo).
  - **Novos seletores e controles**: Operário, Experimento, Exorcizado, Inventor Paranormal, Treinamento/Foco em Perícia, Aprender Ritual, Perito, Grimório, Lâmina Maldita (Ocultismo), Pontos de Possessão, Aliados, reduções de categoria `-I` e isenções de patente, armas versáteis, trocas de perícia de origem e toggles situacionais de trilhas/poderes.
  - **Compêndio**: 6 entidades OCR corrigidas (Treinado nas Telas, Grão-Mestre em Elemento, DMR, Skate Caótico, Piloto de Drones Complexos, Espingarda Serrada) e `maldicao_ligeira` sinalizada como ausente dos livros oficiais (1.711 entidades).
- 🛡️ **Blindagem Pré-Release v1.7.0-beta.3 (Regras, Ficha/PDF, APK Android & Web/PWA)**:
  - Corrigidos o corte de Afinidade (`NEX >= 50%`) em *Sangue de Ferro*/*Sangue Fervente*, isolamento da DT de rituais contra inflação por *Universitário*/*Encarar a Morte*, custos canônicos por círculo (`1/3/6/10 PE`), resumo de *Inquebrável* (`+5 Defesa`), *Elmo do Colosso* sem `+5` leve, empilhamento de RD (*Experimento* + itens), carga sem dupla contagem com *Sagacidade* + *Inventário Organizado*, proficiência de armas corpo a corpo (`getAttackWeaponInfo` priorizando Armaria), `-1d20` visível de *Experimento* em *Diplomacia*, alinhamento do modal de preparo de golpe (`AttackPreparationModal`) e bloqueio contra publicação acidental de PDFs em `--deploy`.
- 🕯️ **Revisão Canônica de Sobreviventes & Ocultistas (`SOL-ERR-001..004` / `SOL-MEL-001..002`)**:
  - **Sobrevivente Completo (*Sobrevivendo ao Horror* p. 31–33)**: Evolução fiel pelos **5 Estágios** (escolha de trilha *Durão*/*Esperto*/*Esotérico* no 2º Estágio, aumento de atributo até 3 no 3º Estágio, *Pancada Forte*/*Entendido*/*Iniciado* no 4º Estágio, *Cicatrizado* no 5º Estágio, limite fixo de 1 PE/rodada e patente `Civil`), além do fluxo assistido de **Treinamento Especial** para ingressar na Ordem em `NEX 5%` como Combatente, Especialista ou Ocultista.
  - **Ocultista Aprimorado (*Livro Base* p. 28, 42, 45)**: Novo ritual desbloqueado em **todos os avanços de NEX** (*Escolhido pelo Outro Lado*) + ritual extra da trilha *Graduado* (*Saber Ampliado*), kit inicial automático/opcional de **Componentes Ritualísticos (Cat. 0)** na criação, filtros por Elemento, bloqueio de rituais já conhecidos e Sanidade inicial exata na origem *Cultista Arrependido* (`10 SAN` para Ocultista, `4 SAN` para Sobrevivente).

---

## 📲 Instalação e Atualização (Android APK)
1. Baixe o arquivo **`OrdoCompanion.apk`** anexado abaixo na seção **Assets**.
2. Abra o arquivo no seu smartphone ou tablet Android para instalar ou atualizar mantendo todas as suas fichas, anotações e campanhas salvas.

## 💻 Instalação e Uso no PC (Windows, macOS e Linux)
1. Acesse a versão Web do **Ordo Companion** no navegador **Google Chrome** ou **Microsoft Edge** (ou gere localmente com `npm run build:pc`).
2. Clique no ícone de **Instalar Aplicativo** na barra de endereços (ou em **Perfil ➔ Instalar Aplicativo no PC**) para usar em janela dedicada e offline como aplicativo desktop (PWA).
3. Sincronize suas fichas, campanhas e PDFs entre o celular e o PC pelo **Google Drive** ou exportando/importando o arquivo **`.json`** na aba **Nuvem**.
