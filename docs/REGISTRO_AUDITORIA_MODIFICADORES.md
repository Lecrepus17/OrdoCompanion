# Registro — Auditoria e Implementação de Modificadores (sessão de 2026-11-28)

## 1. O que foi pedido
Avaliar todos os itens, origens, poderes e habilidades quanto a modificadores/efeitos não utilizáveis hoje na ficha (ex.: Cultista Arrependido) e, depois, implementar tudo em 5 fases via `/teamwork`.

Decisões do usuário:
1. Executar as Fases 1 a 5 em ordem.
2. **Dum Dum** passa para `+1x` no multiplicador de crítico (errata v1.2).
3. Penalidades (Proteção Pesada `-5`, Sobrecarga `-2d20`, falta de Kit `-5`) entram como **toggle pré-marcado antes de rolar**, e também aparecem no resultado da rolagem.
4. Entrevista: produção no app principal, Fases 1–5 integrais, OCR reconstruído a partir de dados do repositório, sem restrições, sem recursos extras.

## 2. Artefatos de referência (fora do repositório)
- Relatório completo da auditoria: `C:\Users\Pichau\.gemini\antigravity\brain\67f5f57e-31d0-4fc0-a9ca-48c69d96c2ac\auditoria_modificadores_ficha.md` (fonte de verdade das Fases 1–5)
- Dumps do compêndio: `...\67f5f57e-...\scratch\dump_*.txt` e `audit_compendium.py`
- Plano do Teamwork (18 itens de funcionalidade, Milestones M1–M6, contratos de interface): `C:\Users\Pichau\.gemini\antigravity\brain\4888124b-c6aa-4449-8658-eed61fcac44d\scratch\.agents\teamwork\PROJECT.md`
- Prompt aprovado: `...\67f5f57e-...\teamwork_prompt_4888124b-c6aa-4449-8658-eed61fcac44d.md`

## 3. Fases e Tópicos (execução 1 tópico por vez)
| Tópico | Fase | Escopo (Features E2E) | Status |
| :-- | :-- | :-- | :-- |
| **Tópico 1** | Fase 1 | Features #1–#8: PV/PE/SAN/PD e atributos de itens ao vivo, deslocamento dinâmico, resistências mescladas, Magnata, bônus passivos em ataques, Rajada `-1d20` + Compensador, toggles pré-marcados de penalidade (`PreRollPenaltyModal` + `DiceToast`) | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 2** | Fase 2 | Feature #9: 8 divergências canônicas (Universitário, Sangue de Ferro + Afinidade, Ninja Urbano, Energética 2 PE, Consumidora + Dum Dum `+1x`, Hell Hunters / Ferido por Ritual, Meus Bebês / Laboratório de Campo) | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 3** | Fase 2 | Feature #10: 6 entidades OCR & correções no `compendium_seed.json` (`o_mais_poderes`, `saudosista_hi_tech`, `barreira_do_oculto`, `boroscopio_articulado`/DMR, `tenis_lepidos`/Skate Caótico, `escudo_balistico_led`/Piloto de Drones, Espingarda Serrada, Ninja Urbano, `maldicao_ligeira`) | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 4** | Fase 3 | Feature #11: Passivos de alta frequência de origem, classe e trilha | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 5** | Fase 3 | Feature #12: Passivos de alta frequência de poderes e itens | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 6** | Fase 4 | Feature #13: Seletores estruturais (Criação, LevelUp e Ficha) | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 7** | Fase 5 | Feature #14: Reduções de Categoria `-I` e isenções de patente | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 8** | Fase 5 | Feature #15: Subsistema de Aliados | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 9** | Fase 5 | Feature #16: Lâmina Paranormal (Ocultismo no ataque), Monstruoso & Possuído | **✅ Concluído e validado (2026-11-29)** |
| **Tópico 10** | Fase 5 | Feature #17: Armas versáteis, trocas de perícia de origem, acessórios e toggles situacionais | **✅ Concluído e validado (2026-11-29)** |

## 3.1 Log de Execução por Tópico

### Tópico 1 — Fase 1 (Features #1–#8) — ✅ Concluído em 2026-11-29
- **O que foi verificado e validado**:
  - `resolveCharacterEffectiveStats` (`src/utils/characterEffectiveStats.ts`) conectado à ficha ao vivo (`src/app/(tabs)/characters.tsx`) e com paridade 1:1 com o PDF (`src/utils/sheetPrinter.ts`): PV/PE/SAN/PD de itens, atributos de itens (VIG/AGI/FOR/INT/PRE), deslocamento dinâmico (Atlético, Correria Desesperada, Tênis Lépidos, Lépida, Skate Caótico, Sobrecarga), resistências mescladas, limite de crédito Magnata (criação, LevelUp e ficha), bônus passivos/itens/atributos nos ataques e rótulo dinâmico `atk.test`.
  - Fluxo `PreRollPenaltyModal` + `rollPenalties.ts` + `DiceToast`: toggles pré-marcados para Proteção Pesada (`-5` com isenção de Sombria em Furtividade), Sobrecarga (`-2d20` em FOR/AGI) e falta de Kit (`-5`, isento por kit/Instrumental), além de Rajada `-1d20` anulada por Compensador em `AttackPreparationModal`.
- **Ajustes realizados**:
  - `tests/preRollPenaltyModal.test.tsx`: corrigido o seletor do botão de confirmação do `LevelUpModal` no teste de Magnata (`levelup-confirm-btn`, alinhado ao componente real).
  - `tests/e2e/tier1_features_p1_p2.test.tsx`: ajustada a regex de leitura de `textContent` no teste `2.2` (`DEFESA TOTAL12...` e `Esquiva17...`, que ficam concatenados sem espaço no DOM do react-native-web).
- **Validação**:
  - `npm run typecheck`: ✅ 0 erros.
  - `tests/characterEffectiveStats.test.ts` + `tests/rollPenalties.test.ts` + `tests/preRollPenaltyModal.test.tsx`: ✅ **16/16** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Features #1–#8): ✅ **42/42** passaram.
  - `npm run test:rules`: ✅ **163/163** passaram.

### Tópico 2 — Fase 2 / Feature #9 (8 divergências canônicas) — ✅ Concluído em 2026-11-29
- **Implementações realizadas**:
  1. **Universitário** (`src/utils/progression.ts`): `+1 PE/PD` inicial (NEX 5%) + `+1 PE/PD` apenas em NEX ímpares (`15, 25, ..., 95`, total `+10` em 99%), mantendo `+1` limite PE/turno.
  2. **Sangue de Ferro + Afinidade** (`src/utils/progression.ts`): mantido `+2 PV/5% NEX` (removido `+3 PV`), mantido `+5` Fortitude e adicionada `'Imune a venenos e doenças'` em `resistancesList` de `extractPassiveAbilitySkillAndDefenseBonuses`.
  3. **Ninja Urbano** (`src/utils/damageModifiers.ts`, `src/utils/proficiencies.ts`): `+2` dano aplicado a todas as armas corpo a corpo (não desarmado) e armas de Disparo; `checkWeaponProficiency` agora reconhece `tacticalMelee` também para armas de `Disparo`.
  4. **Energética** (`src/utils/weapons.ts`, `src/types/compendium.ts`, `src/utils/damageModifiers.ts`, `src/components/AttackPreparationModal.tsx`): removido `+5` ataque estático de `calculateWeaponStats`; adicionado toggle situacional **Energética (2 PE)** no `AttackPreparationModal` que concede `+5` no ataque, converte o dano exibido para `Energia (ignora RD)` e desconta `2 PE`.
  5. **Consumidora e Dum Dum** (`src/utils/weapons.ts`, `src/utils/damageModifiers.ts`): removido `+1d6 Morte` indevido de `Consumidora`; atualizado `Dum Dum` para `+1x` no multiplicador de crítico (errata v1.2).
  6. **Treinado pela Hell Hunters & Ferido por Ritual** (`src/utils/progression.ts`, `src/components/CreateAgentModal.tsx`): `getOriginSkillsInfo` agora retorna `originChoicePairs` (`Luta + Fortitude` / `Pontaria + Reflexos`) e `originRestrictedChoices` (`Fortitude`, `Vontade`, `Reflexos`), com seletores obrigatórios dedicados no Step 5 do `CreateAgentModal`.
  7. **Meus Bebês & Laboratório de Campo** (`src/utils/progression.ts`, `src/components/LevelUpModal.tsx`): `extractCanonicalSkillGrants` passa a detectar `"treinamento em uma Profissão"`, `applyCanonicalSkillGrant` aceita `alreadyTrainedBonus` e `getCanonicalSkillGrantBonus` aplica `+5` (em vez de `+2`) quando a habilidade especifica `recebe +5 nela` (Granadeiro Blaster NEX 10% e Muambeiro NEX 65%).
  8. **Testes legados atualizados**: `tests/progression.test.ts`, `tests/damageModifiers.test.ts`, `tests/weapons.test.ts`, `tests/createAgentModal.test.tsx`, `tests/determinationPoints.test.ts` (e `profs.tacticalMelee` em `tier1_features_p1_p2.test.tsx:1864`).
- **Validação**:
  - `npm run typecheck`: ✅ 0 erros.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Features #1–#9): ✅ **50/50** passaram.
  - Suíte unitária afetada (7 arquivos: `progression`, `damageModifiers`, `weapons`, `createAgentModal`, `determinationPoints`, `proficienciesAndClothing`, `rulesProficiencies`): ✅ **239/239** passaram.

### Tópico 3 — Fase 2 / Feature #10 (6 entidades OCR & correções no `compendium_seed.json`) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - `src/data/seed/compendium_seed.json` e `data/compendium_seed.json` sincronizados (idênticos, 1711 entidades únicas, `track: 35` preservado):
    - Removida `power__arquivos_secretos_03__o_mais_poderes`.
    - Separado `Treinado nas Telas` (`power__arquivos_secretos_05__treinado_nas_telas`) de `Saudosista Hi-Tech`.
    - Separado `Grão-Mestre em Elemento` (`power__arquivos_secretos_06__grao_mestre_em_elemento`) de `Barreira do Oculto`.
    - Separada a arma `DMR` (`weapon__arquivos_secretos_09__dmr`, `2d10`, `19/x3`, Balístico, Médio, Tática, Duas Mãos) de `Boroscópio Articulado`.
    - Separado `Skate Caótico` p2–3 de `Tênis Lépidos` e anexado a `item__arquivos_secretos_05__skate_caotico`.
    - Limpo `Escudo Balístico LED` e criada `rule__arquivos_secretos_09__piloto_de_drones_complexos` em `category: 'rule'`.
    - Corrigida `Espingarda Serrada` (`3d6`, `Balístico`, `Curto`) e limpa a tabela de progressão fundida em `Ninja Urbano`.
  - `src/utils/weapons.ts`: `maldicao_ligeira` marcada como `Homebrew` com aviso explícito de ausência nos 10 livros oficiais (mantida no mapa para retrocompatibilidade) e adicionada detecção de munição padrão (`Balas longas`) para `DMR`.
- **Validação**:
  - `npm run test:db`: ✅ 10 livros, 1711 entidades, `track: 35`.
  - `npm run typecheck`: ✅ 0 erros.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1 e 2 completas, Features #1–#10): ✅ **55/55** passaram.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/compendiumSearchRanking.test.ts`: ✅ **21/21** passaram.

### Tópico 4 — Fase 3 / Feature #11 (Passivos de alta frequência de origem, classe e trilha) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **11.1 Teórico da Conspiração & Transtornado Arrependido** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`): RD `Mental <effectiveINT>` para Teórico da Conspiração (`Eu Já Sabia`) e RD `Mental <2 + floor(sangueCount/2)>` para Transtornado Arrependido, sem dupla contagem entre `entityIds` e `abilities`.
  - **11.2 Agente de Saúde & Inquebrável (Tropa de Choque 99%)** (`src/app/(tabs)/characters.tsx`, `src/utils/progression.ts`): `Agente de Saúde` (`Técnica Medicinal`) soma `+effectiveINT` em curas `heal_pv`/`heal_all` e exibe no `DiceToast`; `Inquebrável` concede `+5` Defesa e `RD 5` apenas quando Machucado (`pvCurrent <= floor(pvMax/2)`).
  - **11.3 Técnica Letal (Guerreiro 10%) & Máquina de Matar (Aniquilador 99%)** (`src/utils/damageModifiers.ts`, `src/types/compendium.ts`): `+2` na margem de ameaça (`criticalThreat - 2`) em armas corpo a corpo para Guerreiro 10%+ e em ataques para Aniquilador 99%+ (atualizado teste 12 em `tests/damageModifiers.test.ts`).
  - **11.4 Incursor 10% & Técnico — Inventário Otimizado (10%)** (`src/utils/damageModifiers.ts`, `src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`): `Incursor 10%` soma bônus total de `Tática` no dano de armas de fogo; `Técnico 10%` soma `5 * effectiveINT` à capacidade de carga máxima (`maxLoad`) no live e PDF.
  - **11.5 Bibliotecário 99% & Graduado 65%** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/utils/damageModifiers.ts`): `Bibliotecário 99%` concede `+1 INT` efetivo e `+INT efetivo` em PE máximo; `Graduado 65%` soma `+5 DT` em todos os rituais (cálculo de ritual e ficha ao vivo).
  - **11.6 Intuitivo 40%/65%, Exorcista 65% & Criptologista 99%** (`src/utils/damageModifiers.ts`, `src/utils/progression.ts`): `Intuitivo 40%` soma `+PRE` ao limite de PE por rodada para rituais; `Intuitivo 65%` concede `Mental 10` e `Paranormal 10`; `Exorcista 65%` validado com catalisador +2 PE; `Criptologista 99%` aplica **Selo Supremo** (`+5 DT`, `+3` dados de dano, forma avançada grátis) com selo equipado.
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Feature #11): ✅ **6/6** passaram.
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.
  - `tests/sheetPrinter.test.ts`: ✅ **17/17** passaram.

### Tópico 5 — Fase 3 / Feature #12 (Passivos de alta frequência de poderes e itens) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **12.1 Vitalidade Sofrida & Racionalidade Inflexível** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): `Vitalidade Sofrida` ajusta PV para `24+VIG` inicial / `6+VIG` por NEX; `Racionalidade Inflexível` substitui `PRE` por `INT` em PE/PD máximos e na perícia `Vontade`.
  - **12.2 Olhar Sinistro, Valentão & Observador** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): `skillAttributeOverrides` (`Vontade -> INT`, `Ocultismo -> PRE`, `Intimidação -> FOR`) aplicados na aba Perícias e nas rolagens; `Observador` soma `+INT` em `Intuição`.
  - **12.3 Tanque de Guerra, Mochileiro, Encarar a Morte & Golpe de Sorte** (`src/utils/progression.ts`, `src/utils/protections.ts`, `src/utils/inventorySkills.ts`, `src/utils/damageModifiers.ts`, `src/app/(tabs)/characters.tsx`): `Tanque de Guerra` (`+2 Defesa` e `+2 RD` com Proteção Pesada); `Mochileiro` (`+5` carga e limite de vestimentas `3/3`); `Encarar a Morte` (`+1` ou `+3` PE/turno sem inflar DT); `Golpe de Sorte` (`-1` margem de ameaça e `+1x` multiplicador com afinidade Energia).
  - **12.4 Perito em Explosivos, Doutor em Emergências & Poderes de Ritual** (`src/utils/inventoryItems.ts`, `src/app/(tabs)/characters.tsx`, `src/utils/damageModifiers.ts`): `Perito em Explosivos` (`+INT` em `calculateItemSaveDt`), `Doutor em Emergências` (`+1d8` na cura de Cicatrizante), `Especialista em Elemento` (`+2 DT`), `Mestre em Elemento` (`-1 PE`), `Ritual Predileto` (`-1 PE`), `Tatuagem Ritualística` (`-1 PE` em alcance Pessoal; ajustado assert de `12.4` em `tier1_features_p3_p5.test.tsx` para o custo canônico de Armadura de Sangue Discente `6 -> 5 PE`).
  - **12.5 Sangue Fervente, Sangue Prazeroso & Instrumento Elétrico de Combate** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/utils/damageModifiers.ts`): `Sangue Fervente` (`+1/+2 FOR` quando Machucado), `Sangue Prazeroso` (`RD 5` quando Machucado), `Instrumento Elétrico de Combate` (`+PRE` no dano).
  - **12.6 Passivos de Armas & Itens Amaldiçoados** (`src/utils/damageModifiers.ts`, `src/utils/protections.ts`, `src/utils/inventoryItems.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): `Estilingue` (`+FOR`), `Soqueira` (`+1` desarmado), `Elmo do Colosso` (`defenseBonus: 0` + `RD 5`), `Casaco de Lodo` (`Corte/Impacto/Perfuração/Morte 5`), `Máscara das Pessoas nas Sombras` (`Conhecimento 10`), `Repulsora` (`+2 Def`), `Ligeira` (`+5 Iniciativa`), `Bastão Policial` (`+1 Esquiva`), `Faca Tática` (`+2 Bloqueio RD`), `Machado Tático` (`+2 Contra-ataque`), `Cajado da Cruz de Sangue` (`-1 PE`, `+1 DT`, `+1` dado Sangue), `A Antena` (`+3 DT`), `A Primeira Adaga` (`+2 DT`, `+1` dado).
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Fase 3 completa — Features #11 e #12): ✅ **12/12** passaram.
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.

### Tópico 6 — Fase 4 / Feature #13 (Seletores estruturais na Criação, `LevelUpModal` e Ficha) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **13.1 Cultista Arrependido & Operário** (`src/components/CreateAgentModal.tsx`, `src/utils/damageModifiers.ts`, `src/types/compendium.ts`): seletor `"Ferramenta de Trabalho — Escolha a Arma"` na Etapa 2 salvando `operarioWeaponName`, `+1` margem de ameaça (`criticalThreat - 1`) na arma de trabalho e `skill-pill-<nome>` mantido clicável quando uma opção já foi concedida pela Origem.
  - **13.2 Experimento, Exorcizado & Inventor Paranormal** (`src/components/CreateAgentModal.tsx`): seletor `"Mutação — Escolha 1 perícia física (+2)"` (Experimento), seletor `"O Que Restou (RD 5) — Elemento"` (Exorcizado) e seletor `"Invento Paranormal — Ritual de 1º Círculo"` com criação automática do item no inventário (Inventor Paranormal).
  - **13.3 Seletores secundários no `LevelUpModal`** (`src/components/LevelUpModal.tsx`): seletores imediatos ao selecionar `Treinamento em Perícia` (2 perícias), `Foco em Perícia` (1 perícia `+1d20`), `Aprender Ritual` (ritual) e `Expansão de Conhecimento` (poder de outra classe).
  - **13.4 Perito, Graduado 40% & Lâmina Paranormal 10%** (`src/app/(tabs)/characters.tsx`, `src/components/LevelUpModal.tsx`): botão interativo `Perito (+1d6..+1d12)` na aba Perícias com rolagem e débito de PE/PD (desconto `-1 PE` para ex-Esperto); seção `Grimório Ritualístico` no NEX 40% de Graduado criando o item no inventário; vínculo automático de `Amaldiçoar Arma` no NEX 10% de Lâmina Paranormal.
  - **13.5 Performático multiclasse, Ocultista 99%, Exorcista 40% & Criptologista 10%** (`src/components/LevelUpModal.tsx`): `Performático` liberado para Combatente, Especialista e Ocultista; vínculo automático do ritual de Medo de 4º círculo no NEX 99% de Ocultista; promoção automática de `Religião` a Veterano (`degree >= 10`) no NEX 40% de Exorcista; vínculo de `Criar Selo` no NEX 10% de Criptologista.
  - **13.6 Dedo Decepado** (`src/utils/inventorySkills.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`, `src/types/compendium.ts`): penalidade `-10` em `Diplomacia` quando equipado/visível e botão/modal `"Vincular Poder Paranormal"` no card do item no Inventário.
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Fases 3 e 4 — Features #11–#13): ✅ **18/18** passaram.
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/levelUpModal.test.tsx`: ✅ **13/13** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.

### Tópico 7 — Fase 5 / Feature #14 (Reduções de Categoria `-I` e isenções de patente) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - `src/types/compendium.ts`: adicionado `InventoryCategoryReductionTag` (`'engenheiro' | 'mochila_utilidades' | 'aniquilador_favorita' | 'criminoso_isento'`) e `isPatentExempt` em `CharacterInventoryItem`.
  - `src/utils/inventoryItems.ts` e `src/utils/characterEffectiveStats.ts`: criado `resolveEffectiveItemCategoryAndLoad` + `getCharacterInventoryReductionCapabilities` cobrindo **Engenheiro** (`Ferramenta Favorita -I`), **Mochila de Utilidades** (`-I` e `-1` espaço), **Aniquilador** (`A Favorita -I/-II/-III` em NEX 10/40/99), **Ferramentas Paranormais** (`-I` em paranormais), **Técnico Remendão** (`-I` em todos equipamentos gerais no NEX 40%+), **Granadeiro Blaster — Meus Bebês** (`-I` e isenção de patente em explosivos no NEX 10%+) e **Criminoso — O Crime Compensa** (1 item isento de limite de patente), integrados ao `calculateInventoryMechanicsSummary`.
  - `src/app/(tabs)/characters.tsx`: chips interativos para alternar marcações de redução/isenção nos cards do inventário, fallback de limites de patente via `RANK_ITEM_LIMITS[activeChar.rank]` e ativação a `0 PE`/`0 PD` de itens paranormais com **Ferramentas Paranormais** em `handleExecuteItemMechanic`.
  - `tests/inventoryItems.test.ts`: adicionado teste unitário cobrindo reduções e isenções.
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Features #11–#14): ✅ **23/23** passaram (Feature #14: **5/5**).
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.
  - `tests/inventoryItems.test.ts`: ✅ **9/9** passaram.

### Tópico 8 — Fase 5 / Feature #15 (Subsistema de Aliados) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **15.1 Catálogo curado de Aliados** (`src/utils/inventoryItems.ts`): `subCategory === 'Aliado'` desbloqueado em `getCuratedCompendiumItems`, excluindo os 4 subcabeçalhos mal classificados de LB p. 180–181 (`nex`, `conjuracao_conjunta`, `ataque_conjunto`, `bolsa_de_remedios`), liberando todos os 37 aliados nomeados reais.
  - **15.2 Aliados nomeados em combate/perícias/resistências**: **Eloy** (`RD 5` em `inventoryItems.ts`), **Cindy** (`+5` em Diplomacia, Enganação e Intimidação em `progression.ts`), **Dalmo Magno como Aliado** (`+1d10 Energia` no dano em `damageModifiers.ts`).
  - **15.3 Aliados conjuradores** (`src/utils/damageModifiers.ts`, `src/types/compendium.ts`): **Labirinto como Aliado** (`+3 DT` em rituais) e **Torvo** (`-1 PE` em rituais de Sangue, mín. 1).
  - **15.4 Piloto de Drone 10%** (`src/components/LevelUpModal.tsx`): criação automática do `Drone de Combate Tático` (`isPatentExempt: true`) no inventário ao atingir NEX 10% com a trilha.
  - **15.5 Seção `Aliados & Parceiros`** (`src/app/(tabs)/characters.tsx`): card dedicado na aba Inventário para `Amigo dos Animais` (Companheiro Animal + notas 35%/70%), `Parceiro`, `Contatos Oportunos` e aliados vinculados.
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Features #11–#15): ✅ **28/28** passaram (Feature #15: **5/5**).
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/inventoryItems.test.ts`: ✅ **9/9** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.

### Tópico 9 — Fase 5 / Feature #16 (Lâmina Paranormal Ocultismo, Monstruoso & Possuído) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **16.1 Lâmina Paranormal (`Ocultismo` no ataque)** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): toggle `"Lâmina Maldita — Usar Ocultismo"` na aba Ataques que redireciona `resolveAttackTestMeta` e `handleRollAttackTest` para `Ocultismo` (`INT` + treino/bônus).
  - **16.2 Monstruoso (Combatente)** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): `Morte` (`+FOR` PV e `VIG` para PE em NEX 40%+), `Conhecimento` (`+INT` Defesa), `Energia` (`+AGI` na RD de Bloqueio), RD elemental progressiva `5/10/15/20` (NEX 10/40/65/99%) e `sanMax = 1` no NEX 99%.
  - **16.3 Monstruoso (Especialista & Ocultista AS#07)** (`src/utils/progression.ts`, `src/utils/characterEffectiveStats.ts`): Especialista `Energia` (`+6m` deslocamento -> `15m (10□)` e `AGI` para PE; ajustado assert de formato em `16.3` para `/\b15m\b/`), Ocultista (`+2 Ocultismo`, `-2` sociais e atributo elemental para PE/DT).
  - **16.4 Possuído — Pontos de Possessão (PP)** (`src/types/compendium.ts`, `src/utils/progression.ts`, `src/app/(tabs)/characters.tsx`): `getPossuidoMaxPp` (`3 + 2 * transcenderCount`) e card interativo `"PONTOS DE POSSESSÃO (PP)"` com `-`/`+` na aba Geral & Status.
  - **16.5 Possuído no `LevelUpModal`** (`src/components/LevelUpModal.tsx`): restrição de poderes de classe apenas a `Transcender` (permitindo múltiplas aquisições) e seção `"Ele Me Ensina — Poder Extra (NEX 65%)"`.
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Features #11–#16): ✅ **33/33** passaram (Feature #16: **5/5**).
  - `npm run typecheck`: ✅ 0 erros.
  - `npm run test:rules`: ✅ **163/163** passaram.
  - `tests/characterEffectiveStats.test.ts` + `tests/sheetPrinter.test.ts`: ✅ **23/23** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2): ✅ **55/55** passaram.

### Tópico 10 — Fase 5 / Feature #17 (Armas versáteis, trocas de perícia, acessórios e toggles situacionais) — ✅ Concluído em 2026-11-29
- **Implementações realizadas** *(via subagente econômico)*:
  - **17.1 Armas versáteis / modo duplo** (`src/app/(tabs)/characters.tsx`, `src/utils/damageModifiers.ts`, `src/components/AttackPreparationModal.tsx`): alternância `1 Mão/2 Mãos` e `1 Cano/Ambos os Canos` em fórmulas com `/` (`1d6/1d8`, `1d8/1d10`, `1d4/1d6`, `4d6/6d6`) nos cards da aba Ataques, no modal de preparação e nas rolagens.
  - **17.2 Origens com troca de perícia** (`src/app/(tabs)/characters.tsx`): controle rápido na aba Perícias para `T.I.`, `Trambiqueiro`, `Psicólogo`, `Repórter Investigativo`, `Cosplayer` e `Cientista Ex-Panacea`.
  - **17.3 Acessórios, Combatente ex-Durão & Chef do Outro Lado** (`src/utils/inventoryItems.ts`, `src/utils/damageModifiers.ts`, `src/components/AttackPreparationModal.tsx`, `src/app/(tabs)/characters.tsx`): `Bateria Potente` (SaH p. 40) adicionada a `OFFICIAL_ACCESSORY_MODS`, `Função Adicional + 2x Aprimorado` = Categoria `III`, desconto `-1 PE` no Ataque Especial para `Combatente ex-Durão` e card `Fome do Outro Lado — Prato Paranormal (-1 SAN / +3% NEX)` para `Chef do Outro Lado`.
  - **17.4 Maldições situacionais & Repulsora** (`src/types/compendium.ts`, `src/utils/damageModifiers.ts`, `src/components/AttackPreparationModal.tsx`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): toggles `Empuxo`, `Antielemento (+4d8 / 2 PE)` e `Erosiva (+2d4 Morte / 2 PE)` no `AttackPreparationModal`; toggle `Repulsora — Bloqueio (+5 Defesa • 2 PE)` e persistência de `repulsoraBlockActive`.
  - **17.5 Toggles situacionais de trilha/poder** (`src/utils/damageModifiers.ts`, `src/components/AttackPreparationModal.tsx`, `src/utils/characterEffectiveStats.ts`, `src/app/(tabs)/characters.tsx`): `Assassinato Furtivo` (`+1d6` e toggle conversão `d8` `+2 PE`), `Chuva de Balas` (`+2` dados extras em Rajada -> `+3` totais), `Atirador de Elite` (`Disparo Letal` NEX 40%+ e `Atirar para Matar` NEX 99%+) e `Performático` (`Ensaio` + `Ritmo Contagiante +5 Defesa`).
- **Validação**:
  - `tests/e2e/tier1_features_p3_p5.test.tsx` (Fases 3–5 completas — Features #11–#17): ✅ **38/38** passaram.
  - `tests/e2e/tier1_features_p1_p2.test.tsx` (Fases 1–2 completas — Features #1–#10): ✅ **55/55** passaram.
  - `npm run test:all` (`typecheck` + `test` + `test:db`): ✅ **1035/1035** testes unitários + **0 erros** TypeScript + integridade do compêndio (**10 livros, 1711 entidades únicas**).

### ⚠️ PENDENTE DE VERIFICAÇÃO — Tiers E2E 2–4 (2026-11-29): 27 falhas
**Falta verificar cada falha abaixo e decidir se o erro está no teste (expectativa errada/ desatualizada) ou no código (comportamento não implementado).** Nenhuma foi triada ainda.

- Escopo: `tests/e2e/tier2_boundaries.test.tsx`, `tier3_combinations.test.tsx`, `tier4_scenarios.test.tsx` → **108/135 passaram, 27 falharam**. Não fazem parte do `npm run test:all` (que cobre só `tests/*.test.ts(x)`), por isso não bloqueiam a suíte principal.
- Esses testes foram escritos pela trilha paralela do `/teamwork` e podem divergir das decisões canônicas (ex.: Sangue de Ferro `+2 PV`) ou cobrir comportamento ainda não implementado (ex.: Experimento RD 2 / `-1d20` Diplomacia).
- Como reproduzir: `npx tsx --test tests/e2e/tier2_boundaries.test.tsx tests/e2e/tier3_combinations.test.tsx tests/e2e/tier4_scenarios.test.tsx`

**Tier 2 — `tier2_boundaries.test.tsx` (9)**
- [ ] Sangue de Ferro + Afinidade: NEX 45% (sem `+5` Fortitude) vs NEX 50% (`+2 PV/passo` e `+5` Fortitude, não `+3`)
- [ ] Piso de deslocamento: Sobrecarga `-3m` em base 3m trava em 0m, base 0m nunca fica negativa
- [ ] Armas versáteis (Bastão `1d6/1d8`, Espada `1d8/1d10`, Baioneta `1d4/1d6`, Espingarda Cano Duplo `4d6/6d6`) alternam modo sem truncar
- [ ] Aniquilador A Favorita: redução de categoria em NEX 5/10/35/40/95/99% só na arma favorita (não na segunda arma)
- [ ] Elmo do Colosso (RD 5 geral, sem `+5` Defesa), Casaco de Lodo (RD 5 Corte/Impacto/Perfuração/Morte) e Máscara das Sombras (Conhecimento 10)
- [ ] Exorcista 40% promove Religião a Veterano (`+10`) no NEX 40% (ausente no 35%)
- [ ] Tatuagem Ritualística `-1 PE` só em rituais de alcance Pessoal, nunca abaixo de 0 PE
- [ ] Experimento: RD 2 geral e `-1d20` em Diplomacia sem afetar outras perícias de PRE

**Tier 3 — `tier3_combinations.test.tsx` (11)**
- [ ] #4 Lâmina Paranormal + Energética (2 PE) + Dum Dum (`+1x`) + Golpe de Sorte (Afinidade) + Rajada + Compensador
- [ ] #5 Monstruoso (Conhecimento) + Racionalidade Inflexível + Vitalidade Sofrida (PV `24+VIG/6+VIG`, PE/DT por INT, SAN=1 no NEX 99%)
- [ ] #6 Universitário (NEX ímpares) + Sangue de Ferro (Afinidade) + Modo PD + Esforço Adicional (`+5` PD)
- [ ] #7 Ninja Urbano (Katana/Machado Tático) + Operário + Técnica Letal + Pujança
- [ ] #9 Intuitivo (`+PRE` limite de PE e RD 10) + Encarar a Morte (`+3` PE/turno) + Tatuagem Ritualística + Ritual Predileto
- [ ] #11 Agente de Saúde + Doutor em Emergências (`+1d8`) + Cicatrizante + Sagacidade
- [ ] #12 Ferramentas Paranormais (`-I` e 0 PE) + Mochila de Utilidades + Aprimorado 2x + Bateria Potente
- [ ] #13 Criminoso (1 isento) + Remendão + Granadeiro Blaster (`-I`/isento, `+5` Profissão, Perito em Explosivos)
- [ ] #16 Experimento + Exorcizado + Teórico da Conspiração + Casaco de Lodo + Elmo do Colosso + Máscara das Sombras (RD mesclada)
- [ ] #17 Lâmina Paranormal (ataque com Ocultismo) + Olhar Sinistro + arma versátil (Espada `1d8/1d10`)
- [ ] #21 Disposição + Vitalidade (`+15` PV) + Vitalidade Sofrida + Inquebrável (limiar de Machucado por `pvMax` efetivo)
- [ ] #22 Proteção Pesada `-5` + Sobrecarga `-2d20` + Sem Kit `-5` pré-marcados em Crime e exibidos no DiceToast

**Tier 4 — `tier4_scenarios.test.tsx` (7)**
- [ ] Cenário 1: Combatente Aniquilador (NEX 40%/99%, Proteção Pesada, Dum Dum, Compensador + Rajada, paridade PDF)
- [ ] Cenário 2: Ocultista Graduado / Lâmina Paranormal (Cultista Arrependido, Grimório, `+5` DT, A Antena, Cruz de Sangue, NEX 99% Medo, paridade PDF)
- [ ] Cenário 3: Especialista Técnico + Mochileiro (Sobrecarga e falta de Kit, 3 vestimentas, deslocamento dinâmico, toggles pré-marcados)
- [ ] Cenário 4: Sobrevivente + Magnata → Treinamento Especial e Perito (`+1` tier de crédito, estágios, `-1 PE`, paridade PDF)
- [ ] Cenário 5: Corpo a corpo tático e maldições situacionais (Operário, Técnica Letal, Ninja Urbano, reações de armas, Energética/Consumidora/Empuxo/Antielemento/Erosiva)
- [ ] Cenário 7: Suporte, cura, explosivos e aliados (Agente de Saúde, Doutor em Emergências, Granadeiro Blaster, Piloto de Drone, Eloy/Cindy/Labirinto/Torvo)
- [ ] Cenário 9: código de compartilhamento + exportação PDF nos dois formatos (round-trip, re-seed, UI viva vs. HTML)

### Governança (2026-11-29)
- `docs/ATUALIZACOES_PENDENTES.md` atualizado (resumo de usuário + testes) e commit `#2` registrado em `docs/COMMITS_PENDENTES.md`.
- Commit criado com o escopo das 5 Fases; as 27 falhas acima seguem **pendentes de verificação**.

### Resolução Pré-Release & Veredito Final `v1.7.0-beta.3` (2026-12-04)
- **Resolução integral dos Tiers E2E 2–4**: Todas as **27 falhas herdadas** foram diagnosticadas e zeradas com correções de produto e alinhamento de testes (`tier2_boundaries`, `tier3_combinations`, `tier4_scenarios` -> **228/228 aprovados** em 27 suítes, `0` falhas):
  - **Código corrigido nesta auditoria**: corte estrito de Afinidade em `NEX >= 50%` (`Sangue de Ferro`/`Sangue Fervente`), isolamento de `basePeRound` na DT de rituais (*Universitário*/*Encarar a Morte* não inflam DT), círculos `1/3/6/10 PE`, `Inquebrável` (`+5 Defesa`), *Elmo do Colosso* fora de proteção leve, empilhamento de RD (*Experimento* + itens), remoção de dupla contagem em `extraIntLoad` (*Inventário Organizado* + *Sagacidade*), `A Antena`/`A Primeira Adaga`/`Labirinto`/`Fogo Amigo`/`Bateria Potente`, ameaça crítica até `1`, preservação de tags na Armaria, `getAttackWeaponInfo` priorizando `customWeaponId` e armas corpo a corpo com alcance `'—'`, badge `-1d20` em *Diplomacia* (*Experimento*), `AttackPreparationModal` alinhado em PE/turno, proteção contra `NaN%` em `table.tsx`, cabeçalho `Sobrevivente` + soma `(degree + bonus)` em `AiKnowledgeRetrieval.ts`, `BackHandler` respeitando atualização obrigatória em `UpdateNotificationModal.tsx`, `SafeAreaInsets` e `theme-color` no PWA, e bloqueio `--deploy --include-local-pdfs` em `scripts/build_web_pc.js`.
- **Portões finais verificados pós-edição**:
  - `npm run test:all`: `tsc --noEmit` (`0` erros), **1.040/1.040** testes unitários aprovados (227 suítes, `0` falhas), `test:db` íntegro (`10` livros, `1.711` entidades únicas).
  - E2E Completo (`tier1_features_p1_p2`, `tier1_features_p3_p5`, `tier2_boundaries`, `tier3_combinations`, `tier4_scenarios`): **228/228 aprovados** (`0` falhas).
  - `npm run build:pc`: export Web/PWA OK (1.073 módulos, `dist/pdfs/` removido, artefatos PWA/`/oauthredirect` validados).
  - `npx expo export --platform android`: export Android Hermes `.hbc` OK (1.432 módulos).
- **Veredito**: ✅ **Aprovado para commit e preparo de release (`npm run release 1.7.0-beta.3`)**.

## 4. Estado do repositório ao parar
A execução foi interrompida por **cota esgotada (HTTP 429)** no agente coordenador (`4888124b-...`), com reset de ~3h. **Nada foi commitado nem validado.** Verificar com `git status`/`git diff`.

Alterações em andamento (22 arquivos modificados, +3935/−825):
- Modificados: `characters.tsx`, `dice.tsx`, `AttackPreparationModal.tsx`, `CreateAgentModal.tsx`, `DiceToast.tsx`, `LevelUpModal.tsx` (maior diff, ~1945 linhas), `AppContext.tsx`, `compendium.ts`, `damageModifiers.ts`, `dice.ts`, `inventoryItems.ts`, `progression.ts`, `protections.ts`, `sheetPrinter.ts` (−380 linhas, provável refatoração para reaproveitar cálculo comum), `weapons.ts`, testes (`createAgentModal`, `levelUpModal`, `prerequisiteAlert`, `progression`) e docs (`ATUALIZACOES_PENDENTES`, `COMMITS_PENDENTES`, `SOLICITACOES`).
- Novos: `src/components/PreRollPenaltyModal.tsx`, `src/utils/characterEffectiveStats.ts`, `src/utils/rollPenalties.ts`, `tests/characterEffectiveStats.test.ts`, `tests/rollPenalties.test.ts`, `tests/preRollPenaltyModal.test.tsx`, `tests/e2e/` (tiers 1–4 + helpers).

> Obs.: parte do diff já existia antes desta tarefa (docs e alguns testes estavam sujos desde o início); confira antes de commitar.

## 5. O que falta para continuar
1. Esperar o reset da cota (ou trocar de modelo) e abrir nova sessão.
2. Rodar `npm run typecheck` e `npm run test:all` para ver o que quebrou/passa; os testes `tests/e2e/*` foram escritos por uma trilha paralela e podem estar vermelhos para fases ainda não implementadas.
3. Revisar o M1: confirmar que `characterEffectiveStats.ts` é usado em `characters.tsx` (PV/PE/SAN, atributos de itens, deslocamento, resistências, crédito Magnata) e que o fluxo `PreRollPenaltyModal` + `rollPenalties.ts` mostra a penalidade no resultado (`DiceToast`/`dice.tsx`). Itens ainda a checar: Rajada `-1d20` + Compensador, `handleRollAttackTest` com bônus passivos, Dum Dum `+1x`.
4. Retomar Fases 2 → 5 conforme `auditoria_modificadores_ficha.md` e o `PROJECT.md`. Sugestão: iniciar nova execução `/teamwork` referenciando este registro e o prompt aprovado, pedindo para partir do estado atual do working tree.
5. Ao final: `npm run test:all`, atualizar `docs/ATUALIZACOES_PENDENTES.md` e gerar commit via `commit-generator`.

## 6. Pontos de atenção canônicos (decididos/pendentes)
- Universitário: PE adicional só em NEX ímpares (LB p.31).
- Sangue de Ferro com Afinidade: `+5` Fortitude e imunidade, não `+3 PV`.
- Ninja Urbano: `+2` dano em todas as armas táticas corpo a corpo e de disparo.
- Energética: efeito ativado (2 PE). Consumidora: sem `+1d6`.
- Hell Hunters / Ferido por Ritual: escolhas condicionais de perícia.
- Meus Bebês / Laboratório de Campo: `+5` em Profissão se já treinado.
- 6 entidades OCR fundidas: `o_mais_poderes`, `saudosista_hi_tech`, `barreira_do_oculto`, `boroscopio_articulado` (DMR), `tenis_lepidos` (Skate Caótico), `escudo_balistico_led` (Piloto de Drone). Sinalizar se faltar texto canônico.
