# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.8.0-beta.8` (Android `versionCode: 23`)  
> **Versão Sugerida**: `1.8.0-beta.9` (Motivo: [Aguardando novas entregas] Ciclo limpo iniciado após a release `v1.8.0-beta.8`)  
> **Última Atualização**: 2026-12-20 21:14

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.9`). Tudo o que pertenceu à `v1.8.0-beta.8` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.9 (Changelog de Usuário)
- **Evolução Assistida sem poderes repetidos**: Ao subir de NEX no modo assistido, poderes de classe, gerais e paranormais que seu agente já possui ficam ocultos automaticamente (mantendo visíveis os que permitem escolha repetida, como *Transcender*, *Treinamento em Perícia*, *Aprender Ritual*, *Foco em Perícia* e *\<Habilidade\> Aprimorada*).
- **Recálculo Interativo de Status**: O botão **Recalcular Status** (também acessível direto no card **Status Vital**) agora abre um popup detalhando como cada valor foi calculado — incluindo poderes paranormais adicionados manualmente, ajustes de transcendência na Sanidade, origens, trilhas, máscara e itens — permitindo selecionar todos ou apenas os atributos desejados e escolher se restaura os valores atuais.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/utils/progression.ts`: adiciona `isRepeatablePower` e `characterAlreadyHasPower` (checa `entityIds`, `abilities` manuais e sufixos entre parênteses, mantendo poderes canonicamente repetíveis selecionáveis).
- `src/components/LevelUpModal.tsx`: oculta poderes já possuídos em todas as listas de seleção (`classPowers`, `paranormalPowers`, `compatiblePowers`, `Expansão de Conhecimento` e `Ele Me Ensina`), atualizando contagens das abas e exibindo aviso com a quantidade oculta.
- `src/utils/recalculateStats.ts`: cria motor puro de diagnóstico e recálculo (`detectParanormalTranscendences`, `buildRecalculatePreview`, `applyRecalculateSelection`) com detalhamento linha a linha, suporte a *Cultista Arrependido* (1 paranormal inicial gratuito), exclusão de poderes vinculados a *Dedo Decepado*, preservação de bônus dinâmicos de itens/máscara, modo PD, Sobrevivente e aplicação seletiva.
- `src/components/RecalculateStatsModal.tsx`: cria popup responsivo (mobile/desktop) com base de cálculo, botões rápidos (*Selecionar Todos* / *Apenas Divergentes* / *Desmarcar*), cards selecionáveis com justificativa, stepper manual de transcendências no card de SAN e toggle para restaurar ou não valores atuais.
- `src/app/(tabs)/characters.tsx`: integra `RecalculateStatsModal` ao botão **Recalcular Status** da barra superior e adiciona atalho compacto **Recalcular** no cabeçalho de **Status Vital**.

### 🐛 Correções de Bugs (Fixes)
- Corrige cenários onde poderes paranormais adicionados manualmente ou redução manual de NEX seguida de evolução assistida duplicavam PV/PE/SAN ou deixavam de descontar Sanidade por Transcender.

### 🧪 Testes Automatizados
- `tests/recalculateStats.test.ts` (7 testes), `tests/recalculateStatsModal.test.tsx` (2 testes), extensão de `tests/levelUpModal.test.tsx` (+1 teste cobrindo ocultação e repetíveis) e atualização de `tests/e2e/tier1_features_p1_p2.test.tsx` (teste 1.5).
- Validação completa: `npm run test:all` (1211/1211 testes unitários/frontend + `tsc --noEmit` + `test:db`).

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.9
```
