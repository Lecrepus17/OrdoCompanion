# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.7.0-beta.2` (Android `versionCode: 14`)  
> **Versão Sugerida**: `1.7.0-beta.3` (Motivo: Progressão completa de Sobrevivente e Ocultista, Pontos de Determinação (PD), Soqueira e armas especiais na Armaria, calibração e tipografia Ordem nas fichas PDF, correção da Armaria Web e script `deploy:web`)  
> **Última Atualização**: 2026-11-29 20:58

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.7.0-beta.3`). Tudo o que pertenceu à `v1.7.0-beta.2` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.7.0-beta.3 (Changelog de Usuário)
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
- 🕯️ **Revisão Canônica de Sobreviventes & Ocultistas (`SOL-ERR-001..004` / `SOL-MEL-001..002`)**:
  - **Sobrevivente Completo (*Sobrevivendo ao Horror* p. 31–33)**: Evolução fiel pelos **5 Estágios** (escolha de trilha *Durão*/*Esperto*/*Esotérico* no 2º Estágio, aumento de atributo até 3 no 3º Estágio, *Pancada Forte*/*Entendido*/*Iniciado* no 4º Estágio, *Cicatrizado* no 5º Estágio, limite fixo de 1 PE/rodada e patente `Civil`), além do fluxo assistido de **Treinamento Especial** para ingressar na Ordem em `NEX 5%` como Combatente, Especialista ou Ocultista.
  - **Ocultista Aprimorado (*Livro Base* p. 28, 42, 45)**: Novo ritual desbloqueado em **todos os avanços de NEX** (*Escolhido pelo Outro Lado*) + ritual extra da trilha *Graduado* (*Saber Ampliado*), kit inicial automático/opcional de **Componentes Ritualísticos (Cat. 0)** na criação, filtros por Elemento, bloqueio de rituais já conhecidos e Sanidade inicial exata na origem *Cultista Arrependido* (`10 SAN` para Ocultista, `4 SAN` para Sobrevivente).

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- **Modo Pontos de Determinação (PD) opt-in por ficha (`SOL-MEL-001`)**:
  - Tipagem retrocompatível (`useDeterminationPoints?`, `pdCurrent?`, `pdMax?`, `pdTemp?`) em `src/types/compendium.ts` e `src/types/virtualTable.ts`.
  - Fórmulas canônicas de *Sobrevivendo ao Horror* p. 105–106 em `src/utils/progression.ts` (Combatente `6+PRE` / `+3+PRE`, Especialista `8+PRE` / `+4+PRE`, Ocultista `10+PRE` / `+5+PRE`, Sobrevivente `4+PRE` / `+2` fixo, bônus de PE aplicados em PD e isenção numérica de *Vítima*/*Cultista Arrependido*) + helpers de recurso.
  - Seletor na criação (`CreateAgentModal.tsx`), ganhos de PD na subida de NEX (`LevelUpModal.tsx`), validação de custo de ataque/ritual em PD (`damageModifiers.ts`, `AttackPreparationModal.tsx`) e alternância segura com barra de PD + PD Temporários + aviso canônico de Determinação Baixa/Zerada em `src/app/(tabs)/characters.tsx`.
  - Paridade visual na tela do Mestre (`master.tsx`), Mesa Virtual (`table.tsx`, `tableSessionExportService.ts`), impressão PDF template SH (`sheetPrinter.ts`, `PrintSheetModal.tsx`), pré-visualização (`RecordPreviewModal.tsx`), compartilhamento (`agentSharing.ts`) e contexto da IA (`AiKnowledgeRetrieval.ts`).
- **[Build & Deploy Web]**: Adicionada flag `--deploy` em `scripts/build_web_pc.js` e script `npm run deploy:web` em `package.json` para exportar, higienizar `dist/pdfs/`, validar artefatos PWA/OAuth e publicar em produção no EAS Hosting (`https://ordo-companion.expo.app/`).
- **[Documentação]**: Atualizado `README.md` com badges interativas, tabela oficial de acesso e passo a passo completo para Web, PC (PWA Offline) e Android (`.apk` direto no GitHub Releases).
- **[Armaria / Compêndio (`#ORD-6553L7`)]**: Enriquecidos os metadados de arma de 8 entidades em `compendium_seed.json` (`Soqueira` `1d3+1` Corpo a corpo Leve Simples, `Pistola Sinalizadora`, `Fuzil Alheio`, `Arpão do Pescador`, `Marreta Transtornada`, `Dupla Obsessiva`, `Cajado da Cruz de Sangue` e `Coletora`) e refinados `calculateWeaponStats`, `resolveWeaponTypeFromEntity` e `detectDefaultAmmo` em `src/utils/weapons.ts`.
- **[Impressão PDF — Tipografia (`#ORD-5112AB`)]**: Adicionadas classes `.num-display` e `.skill-roman` em `src/utils/sheetPrinter.ts` com pilha tipográfica condensada (`Bahnschrift`/`Oswald`/`Roboto Condensed`, `tabular-nums`) nos numerais de destaque e serifada clássica nos romanos de treino (`I`/`II`/`III`), preservando funcionamento 100% offline no Android APK e PWA.
- **[Sobrevivente & Ocultista — Criação e Evolução (`SOL-ERR-001`, `SOL-MEL-001`, `SOL-MEL-002`)]**:
  - Adicionado `survivorStage?: number` em `CharacterSheet` (`src/types/compendium.ts`), parser `parseSurvivorTrackAbilities`, marcos `getSurvivorStageMilestone` (Estágios 2 a 5) e `getSpecialTrainingBenefits` (*Treinamento Especial* para Combatente/Especialista/Ocultista em NEX 5%) em `src/utils/progression.ts` e `src/components/LevelUpModal.tsx`, além de patente `Civil` e exibição dinâmica de estágios em `src/app/(tabs)/characters.tsx` e `src/components/CreateAgentModal.tsx`.
  - Adicionado kit inicial automático/opcional de *Componentes Ritualísticos* (Cat. 0 • 1 espaço por elemento único) no inventário do Ocultista, filtro rápido por Elemento nos rituais (`CreateAgentModal.tsx` e `LevelUpModal.tsx`) e destaque guiado de Poderes Paranormais para *Cultista Arrependido* na Etapa 6.

### 🐛 Correções de Bugs (Fixes)
- **[Armaria Web / Modais (`#ORD-52534U`)]**: Blindados os `useEffect` de `window.history.pushState` / `popstate` com `useRef` em `WeaponEditorModal.tsx`, `weapons.tsx` e `PdfViewerModal.tsx`, impedindo que a abertura de sub-modais ou re-renders inline acionem `window.history.back()` prematuramente na Web, além de aprimorar a inferência de `weaponType` em `handleSelectCompendiumWeapon`.
- **[Impressão PDF — Coordenadas (`#ORD-3902LE`)]**: Recalibradas por medição direta nos templates `1615x2166` todas as coordenadas de frente e verso de *Sobrevivendo ao Horror* e *Livro Base* em `src/utils/sheetPrinter.ts` (roseta de atributos SH deslocada `-1.7%`, colunas `BÔNUS`/`Treino`/`Outros` das 28 perícias, colchetes de cabeçalho, `Equip.`/`Outros` da Defesa, `LIMITE DE PE/PD` e colunas de inventário).
- **[Impressão PDF & Poderes (`#ORD-46569C` / `#ORD-19123H`)]**: Atualizado o resumo de *Golpe Demolidor* e de 6 habilidades truncadas em `src/utils/abilitySummarizer.ts` (`scripts/build_full_database_summaries.js`) e criado `src/utils/abilityCost.ts` (`inferAbilityCostFromText` / `resolveAbilityDisplayCost`) integrado a `sheetPrinter.ts`, `CreateAgentModal.tsx` e `LevelUpModal.tsx` para exibir o custo real em PE/PD/SAN em vez de `Passiva`.
- **Impressão PDF *Sobrevivendo ao Horror***: Corrigido o campo de **PD** em `src/utils/sheetPrinter.ts` (que anteriormente replicava `effectivePeMax`), passando a preencher `effectivePdMax` apenas quando o agente usa Modo PD e deixando PE/SAN em branco (e vice-versa no modo padrão).
- **[Atualizações / Web]**: Adicionado `shouldAutoPromptForUpdates()` em `UpdateCheckerService.ts`, guardas de plataforma em `AppContext.tsx`, `UpdateNotificationModal.tsx` e `UserProfileModal.tsx`, e renovação automática silenciosa de cache (`ordo-companion-pwa-v2`) em `public/sw.js`, `public/index.html` e `src/app/+html.tsx`, impedindo que a versão Web peça atualização manual ao usuário.
- **[Regras Canônicas — Ocultista, Sobrevivente e *Cultista Arrependido* (`SOL-ERR-002`, `SOL-ERR-003`, `SOL-ERR-004`)]**:
  - `getNexMilestone` (`src/utils/progression.ts`) agora habilita `needsRitualChoice = true` em todos os avanços de NEX do Ocultista (`10%` a `99%`) com `ritualChoicesCount = 2` para a trilha *Graduado* em `10%`, `25%`, `55%` e `85%`.
  - Penalidade de Sanidade de *Cultista Arrependido* corrigida de `-5` fixa para `-Math.floor(baseSan / 2)` (`-10` Ocultista, `-8` Especialista, `-6` Combatente, `-4` Sobrevivente).
  - Filtro estrito de 1º Círculo mantido durante buscas na criação assistida (`CreateAgentModal.tsx` com toggle opcional `Mostrar outros círculos`), bloqueio de rituais já conhecidos e ampliação para `.slice(0, 60)` no `LevelUpModal.tsx`, e suporte a Sobrevivente em `handleCreateNewAgent` (`characters.tsx`).

### 🧪 Testes Automatizados
- **Auditoria de Modificadores (2026-11-29)**: `npm run test:all` com **1.035/1.035** testes, `typecheck` sem erros e `test:db` íntegro (`1.711` entidades). E2E Fases 1–2 (`tier1_features_p1_p2`) **55/55** e Fases 3–5 (`tier1_features_p3_p5`) **38/38**. ⚠️ Os tiers complementares `tests/e2e/tier2_boundaries`, `tier3_combinations` e `tier4_scenarios` (fora do `test:all`) estão com **27 falhas em 135 testes** — ainda não triadas (ver `docs/REGISTRO_AUDITORIA_MODIFICADORES.md`).
- Criada a suíte `tests/determinationPoints.test.ts` validando fórmulas das 4 classes, poderes/origens, helpers, `snapshotFromSheet`, compartilhamento `ORDO-AG-v1:` e impressão HTML SH (`typecheck`, `test:rules` 157/157, `test:sync` 38/38, `test:front` e `determinationPoints` + `sheetPrinter` aprovados).
- `npm run typecheck` aprovado com 0 erros e 43 testes aprovados em `tests/desktopPwaSupport.test.ts`, `tests/frontendUpdateNotification.test.tsx`, `tests/supportAndUpdates.test.ts` e `tests/updateChecker.test.ts`.
- Suíte completa `npm run test:all` aprovada com **1.018/1.018 testes passando** (`0` falhas em 224 suítes) e `test:db` íntegro (`10` livros, `1.708` entidades), incluindo novos casos de Sobrevivente (5 Estágios + Treinamento Especial), Ocultista/Graduado e *Cultista Arrependido* em `tests/progression.test.ts`, `tests/createAgentModal.test.tsx`, `tests/levelUpModal.test.tsx` e `tests/prerequisiteAlert.test.tsx`.

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.7.0-beta.3
```
