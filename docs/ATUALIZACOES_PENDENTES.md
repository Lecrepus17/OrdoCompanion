# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.9` (Android `versionCode: 24`)  
> **Versão Sugerida**: `1.8.0-beta.10` (Motivo: [Minor/UX] Separação de linhas de filtro no Compêndio, Filtro Avançado por Agente e indicador visual global de scroll horizontal)  
> **Última Atualização**: 2026-12-20 21:38

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.10`). Tudo o que pertenceu à `v1.8.0-beta.9` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.10 (Changelog de Usuário)
* **Compêndio — Linhas de Filtro Separadas**:
  * Elementos Paranormais agora ficam em uma linha própria e dedicada, separados dos chips contextuais de **Círculos de Ritual** (+ impressão A4) e **Tipos de Poder**.
* **Compêndio — Filtros Avançados & Filtro por Agente**:
  * Novo filtro **por Agente** no botão de Filtros Avançados (à direita da busca), permitindo visualizar **tudo vinculado ao agente** (classe, trilha, origem, perícias treinadas, poderes, rituais, armas, itens e condições ativas, ignorando exclusões globais) ou alternar para **Compatível (Classe/NEX)**.
  * Novos filtros avançados: **Ordenar Resultados** (Relevância, Nome A→Z/Z→A, Círculo, VD), **Elemento Paranormal**, **Execução (Rituais)**, **Com Rolagem de Dados** e **Com Página no Livro**, além de badge numérico de filtros ativos e banner rápido do agente selecionado.
* **Sinalização Visual de Scroll Lateral em Todo o App**:
  * Novo indicador intuitivo (`‹ ━━━ ›`) abaixo de todas as barras roláveis horizontalmente (filtros do Compêndio, ações da ficha do agente como Interlúdio/Recalcular, abas de Perícias/Habilidades/Inventário, Armaria, Mestre, Mesa Virtual, Oráculo, Livros e modais), exibindo automaticamente quando há conteúdo lateral, a proporção visível e a posição atual — com setas clicáveis no PC/mobile.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/utils/horizontalScrollMetrics.ts` & `src/components/HorizontalScrollView.tsx`: Cálculo puro de métricas de scroll horizontal (`computeHorizontalScrollMetrics`) e componente reutilizável `forwardRef` com trilho proporcional, setas clicáveis, tema claro/escuro e sincronização Web/Desktop protegida contra vazamento no Hermes Android.
- `src/utils/compendiumAgentFilter.ts`: Helper `collectAgentCompendiumEntityIds`, `getAgentMaxRitualCircle` e `isEntityCompatibleWithAgent` cobrindo identidade, `entityIds`, `abilities`, `attacks`, `inventory`, `protection`, `activeConditions` e `skills` treinadas.
- `src/types/compendium.ts`, `src/repositories/IDataRepository.ts`, `src/repositories/OfflineDataRepository.ts` e `src/context/AppContext.tsx`: Suporte a `agentId`, `agentFilterMode`, `sortBy`, `executionFilter`, `onlyWithDice`, `onlyWithPageRef` e `CompendiumSearchOptions` (mantendo retrocompatibilidade total).
- `src/app/(tabs)/index.tsx`: Separação da 3ª linha de chips em linhas independentes (`compendium-element-chips`, `compendium-power-type-chips`, `compendium-ritual-circle-chips`), badge numérico em `btn-compendium-advanced-filters`, banner `compendium-active-agent-banner` e modal responsivo (`maxWidth: 640`).
- Migração de **todos** os 52 `ScrollView horizontal` restantes em 22 arquivos (incluindo `characters.tsx`, `weapons.tsx`, `master.tsx`, `oracle.tsx`, `table.tsx`, `books.tsx`, `editor.tsx` e modais) para `HorizontalScrollView`, removendo travas de altura rígida que cortariam o indicador.

### 🐛 Correções de Bugs (Fixes)
- *(Nenhuma correção registrada neste ciclo ainda)*

### 🧪 Testes Automatizados
- `tests/horizontalScrollMetrics.test.ts` (5 testes) e `tests/compendiumAdvancedFilters.test.tsx` (5 testes): validação das métricas, separação de linhas no Compêndio, coleta completa de entidades do agente, fluxo do modal, novos filtros/ordenação e isolamento Hermes Android.
- Validação executada: `npm run typecheck` (exit 0), suíte direcionada (50/50) e `npm run test:front` (344/344 em 67 suítes).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.10
```
