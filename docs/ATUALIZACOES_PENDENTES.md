# 📋 Atualizações Pendentes para o Próximo Release

> **Versão Atual Publicada**: `1.7.0-beta.3` (Android `versionCode: 15`)  
> **Versão Sugerida**: `1.8.0-beta.1` (Motivo: Minor — adição do novo suplemento oficial *Arquivos Secretos #11 v1.1* ao compêndio, leitor de PDFs e regras de progressão + novo painel *Resumo de Novidades por Livro/PDF ("O Que Traz")*)  
> **Última Atualização**: 2026-12-05 15:25

> [!IMPORTANT]
> **Isolamento Estrito de Ciclo**: Este arquivo acumula **exclusivamente** o que for desenvolvido a partir de agora para a futura versão (`1.8.0-beta.1`). Tudo o que pertenceu à `v1.7.0-beta.3` e versões anteriores já foi exportado para `docs/RELEASE_NOTES.md` e arquivado em `docs/HISTORICO_RELEASES.md`.

---

## 🚀 Resumo do Próximo Release v1.8.0-beta.1 (Changelog de Usuário)
- **✨ Resumo de Novidades por Livro / PDF ("O Que Traz")**: Cada livro oficial e qualquer PDF adicionado no aplicativo agora possui um painel completo de novidades (`Ver Resumo` na aba **Livros** e `O que traz` no gerenciador de PDFs), listando taglines, contadores por categoria, **Missões & Dossiês**, **Novas Mecânicas & Regras**, e listas resumidas clicáveis de Origens (nome, página, perícias e poder), Classes, Trilhas, Rituais, Poderes, Armas, Itens (Amaldiçoados, Regalias para Veículos, Aliados, Doenças/Venenos e Equipamentos), Condições e Ameaças — além de atalho direto após o upload de um PDF.
- **📚 Novo Livro Integrado — Arquivos Secretos #11 (v1.1)**: Extraídas e indexadas integralmente todas as **118 páginas** e **57 novas entidades** do suplemento *Arquivos Secretos #11* (totalizando **11 livros**, **1.389 páginas** e **1.768 entidades** no compêndio), incluindo **3 novas origens** (*Gaudério Abutre*, *Carancho do Asfalto* e *Ex-Carcaça Vermelha*), **2 poderes paranormais de Sangue** (*Carcaça Protetora* e *Corrente do Mal*), **11 novas regalias para veículos**, **3 aliados** (*Bruna Machado*, *Nicole Oliva da Silva* e *Rômulo Machado*), o item amaldiçoado único **Cria do Capiroto**, **5 fichas de ameaças** (*Bruna Machado*, *Rômulo Machado*, *Emanuel Schneider*, *Valentina Schneider* e *Carcaça Vermelha*) e todas as regras de *Mestrando nas Estradas*, *Ambientes Paranormais*, *Rituais e Dano em Testes Estendidos* e *Limite de Dados*.
- **🔐 Reconhecimento Automático de PDF e Regra de Sanidade**: Adicionada assinatura SHA-256 oficial de `Arquivos-Secretos-11-v1.1.pdf` no leitor/desbloqueio offline e aplicada a penalidade canônica permanente de `-2 SAN` da origem *Ex-Carcaça Vermelha* (*Metal e Sangue*) no cálculo de fichas.

---

## 📦 Detalhamento Técnico das Modificações

### ✨ Novas Funcionalidades (Features)
- `src/utils/bookWhatsNew.ts`: Motor puro (`buildBookWhatsNewReport`, `detectDynamicMissions`, `detectDynamicMechanics`) com destaques curados para todos os **11 livros oficiais** + detecção automática de missões, novas mecânicas e entidades para qualquer PDF inédito/personalizado extraído via `.py`.
- `src/components/BookWhatsNewModal.tsx`: Modal/painel responsivo (`BookWhatsNewContent` + `BookWhatsNewModal`) com filtro interno, chips por seção, paginação leve, `BackHandler` Android e atalhos para abrir diretamente a página no leitor de PDF ou a ficha da entidade no Compêndio.
- `src/types/compendium.ts` & `src/repositories/OfflineDataRepository.ts`: Campo `categoryCounts` em `CatalogBookInfo` para exibir prévia segura de contadores no catálogo mesmo para PDFs ainda bloqueados, sem vazar entidades bloqueadas.
- `src/app/(tabs)/books.tsx` & `src/components/PdfUploadAccessModal.tsx`: Faixa de badges rápidos nos cards de livros, botão **Ver Resumo** na aba Livros, botão **O que traz** em cada linha do catálogo e atalho pós-upload *"Ver o que [Livro] trouxe →"* usando `BookWhatsNewContent` inline (sem modais empilhados).
- `scripts/extract_raw_pages.py` & `scripts/extract_all.py`: Filtro `is_official_book_pdf` para impedir ingestão acidental de PDFs pessoais não-oficiais na pasta `pdfs/` e sincronização automática do hardlink em `public/pdfs/Arquivos-Secretos-11-v1.1.pdf`.
- `scripts/parse_entities.py`: Suporte completo de extração para `arquivos_secretos_11` (origens *Gaudério Abutre*, *Carancho do Asfalto*, *Ex-Carcaça Vermelha*; poderes *Carcaça Protetora* e *Corrente do Mal*; 11 regalias para veículos; 3 aliados; item amaldiçoado *Cria do Capiroto*; 5 fichas de ameaças com continuação multipágina; e regras *Ambientes Paranormais*, *Rituais e Dano em Testes Estendidos* e *Limite de Dados*).
- `data/compendium_seed.json`, `data/books_pages_seed.json`, `src/data/seed/compendium_seed.json`, `src/data/seed/books_pages_seed.json`: Base atualizada para **11 livros**, **1.389 páginas** e **1.768 entidades**, preservando integralmente as 1.711 entidades curadas dos 10 livros anteriores.
- `src/services/pdf/PdfAccessService.ts`: Adicionada assinatura oficial (`KNOWN_PDF_SIGNATURES`) de `arquivos_secretos_11` (`118` páginas, `80.612.059` bytes, SHA-256).
- `src/utils/progression.ts`: Adicionada regra canônica da origem *Ex-Carcaça Vermelha* (*Metal e Sangue*, AS #11 p. 111) aplicando `-2 SAN` permanente em `calculateMaxStats` (incluindo detecção por slug `originId` e poder *Metal e Sangue* em `detectVitalsModifiers`).
- `src/data/manualData.ts`, `src/types/compendium.ts`, `src/components/AiConfigModal.tsx`, `src/components/CreateAgentModal.tsx`, `src/context/AppContext.tsx`: Atualização dos contadores globais de catálogo no app (`11 livros`, `1.389 páginas`, `1.768 entidades`, `62 origens`).

### 🐛 Correções de Bugs (Fixes)
- `src/utils/bookWhatsNew.ts`, `src/components/BookWhatsNewModal.tsx`, `src/components/PdfUploadAccessModal.tsx`, `src/app/(tabs)/books.tsx`: Auditoria pré-release preservando contadores completos do catálogo na prévia do *Livro Base* bloqueado (sem limitar às 68 entidades do núcleo essencial), resetando subvista ao fechar o modal de acesso, evitando *click-bubbling* no pill de página na Web e memoizando relatórios na aba **Livros**.
- `src/utils/progression.ts`: Normalização de underscores em `normOrigin` e exposição de `hasExCarcacaVermelha` em `detectVitalsModifiers` para garantir `-2 SAN` mesmo quando a origem é referenciada apenas por `originId` ou habilidade.

### 🧪 Testes Automatizados
- `tests/bookWhatsNew.test.ts` & `tests/frontendBooks.test.tsx`: Cobertura para geração de resumos dos 11 livros oficiais, prévia segura de livros bloqueados, detecção dinâmica em PDFs personalizados `.py` e fluxos UI em `BooksScreen` e `PdfUploadAccessModal`.
- `scripts/test_database_integrity.py` & `tests/databaseIntegrity.test.ts`: Atualizados para validar **11 livros**, **62 origens** e presença obrigatória das novas entidades de *Arquivos Secretos #11*.
- `tests/pdfAccessAndUnlock.test.tsx`: Atualizado para validar catálogo e desbloqueio offline dos **11 livros**.
- `tests/progression.test.ts`: Atualizado para validar todas as **62 origens** e adicionado teste unitário para `-2 SAN` permanente de *Ex-Carcaça Vermelha*.

---

## 🛠️ Comando para Gerar o Próximo Release
```bash
npm run release 1.8.0-beta.1
```
