# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.7.0-beta.2` (Android `versionCode: 14`)  
> **Versão Sugerida**: `1.7.0-beta.3` (Motivo: Regra opcional de Pontos de Determinação (PD), suporte à Soqueira e armas especiais na Armaria, calibração e tipografia Ordem nas fichas PDF, correção da Armaria Web e script `deploy:web`)  
> **Última Atualização**: 2026-11-28 14:04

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

### 🐛 Correções de Bugs (Fixes)
- **[Armaria Web / Modais (`#ORD-52534U`)]**: Blindados os `useEffect` de `window.history.pushState` / `popstate` com `useRef` em `WeaponEditorModal.tsx`, `weapons.tsx` e `PdfViewerModal.tsx`, impedindo que a abertura de sub-modais ou re-renders inline acionem `window.history.back()` prematuramente na Web, além de aprimorar a inferência de `weaponType` em `handleSelectCompendiumWeapon`.
- **[Impressão PDF — Coordenadas (`#ORD-3902LE`)]**: Recalibradas por medição direta nos templates `1615x2166` todas as coordenadas de frente e verso de *Sobrevivendo ao Horror* e *Livro Base* em `src/utils/sheetPrinter.ts` (roseta de atributos SH deslocada `-1.7%`, colunas `BÔNUS`/`Treino`/`Outros` das 28 perícias, colchetes de cabeçalho, `Equip.`/`Outros` da Defesa, `LIMITE DE PE/PD` e colunas de inventário).
- **[Impressão PDF & Poderes (`#ORD-46569C` / `#ORD-19123H`)]**: Atualizado o resumo de *Golpe Demolidor* e de 6 habilidades truncadas em `src/utils/abilitySummarizer.ts` (`scripts/build_full_database_summaries.js`) e criado `src/utils/abilityCost.ts` (`inferAbilityCostFromText` / `resolveAbilityDisplayCost`) integrado a `sheetPrinter.ts`, `CreateAgentModal.tsx` e `LevelUpModal.tsx` para exibir o custo real em PE/PD/SAN em vez de `Passiva`.
- **Impressão PDF *Sobrevivendo ao Horror***: Corrigido o campo de **PD** em `src/utils/sheetPrinter.ts` (que anteriormente replicava `effectivePeMax`), passando a preencher `effectivePdMax` apenas quando o agente usa Modo PD e deixando PE/SAN em branco (e vice-versa no modo padrão).
- **[Atualizações / Web]**: Adicionado `shouldAutoPromptForUpdates()` em `UpdateCheckerService.ts`, guardas de plataforma em `AppContext.tsx`, `UpdateNotificationModal.tsx` e `UserProfileModal.tsx`, e renovação automática silenciosa de cache (`ordo-companion-pwa-v2`) em `public/sw.js`, `public/index.html` e `src/app/+html.tsx`, impedindo que a versão Web peça atualização manual ao usuário.

### 🧪 Testes Automatizados
- Criada a suíte `tests/determinationPoints.test.ts` validando fórmulas das 4 classes, poderes/origens, helpers, `snapshotFromSheet`, compartilhamento `ORDO-AG-v1:` e impressão HTML SH (`typecheck`, `test:rules` 153/153, `test:sync` 38/38, `test:front` 265/265 e `determinationPoints` + `sheetPrinter` 19/19 aprovados).
- `npm run typecheck` aprovado com 0 erros e 43 testes aprovados em `tests/desktopPwaSupport.test.ts`, `tests/frontendUpdateNotification.test.tsx`, `tests/supportAndUpdates.test.ts` e `tests/updateChecker.test.ts`.
- Suíte completa `npm run test:all` aprovada com **1.008/1.008 testes passando** (`0` falhas em 223 suítes) e `test:db` íntegro (`10` livros, `1.708` entidades), incluindo novos casos em `tests/sheetPrinter.test.ts` e `tests/weapons.test.ts`.

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.7.0-beta.3
```
