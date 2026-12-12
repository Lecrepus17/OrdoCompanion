import './setup';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadMergedCompendiumForTests } from './packTestHelper';
import { BookInfo, CatalogBookInfo, CompendiumEntity } from '../src/types/compendium';
import {
  buildBookWhatsNewReport,
  detectDynamicMechanics,
  detectDynamicMissions,
  formatPtNumber,
} from '../src/utils/bookWhatsNew';

describe('Sistema de Resumo de Novidades por Livro/PDF (bookWhatsNew.ts)', () => {
  const compendiumSeed = loadMergedCompendiumForTests();
  const books = compendiumSeed.books as BookInfo[];
  const entities = compendiumSeed.entities as CompendiumEntity[];

  it('formatPtNumber deve formatar milhares com ponto sem depender de Intl', () => {
    assert.strictEqual(formatPtNumber(42), '42');
    assert.strictEqual(formatPtNumber(1389), '1.389');
    assert.strictEqual(formatPtNumber(1768), '1.768');
  });

  it('deve gerar relatório completo e não-vazio para todos os 11 livros oficiais', () => {
    assert.strictEqual(books.length, 11);
    for (const book of books) {
      const bookEnts = entities.filter((e) => e.bookId === book.id);
      const report = buildBookWhatsNewReport(book, bookEnts);

      assert.ok(report.tagline.length > 15, `Livro ${book.id} deve ter tagline descritiva`);
      assert.ok(report.quickBadges.length > 0, `Livro ${book.id} deve ter badges rápidos`);
      assert.ok(report.sections.length > 0, `Livro ${book.id} deve ter ao menos 1 seção`);
      assert.ok(
        report.mechanics.length > 0 || report.missions.length > 0,
        `Livro ${book.id} deve destacar mecânicas ou missões`
      );
    }
  });

  it('Arquivos Secretos #11 deve resumir origens (nome + perícias + poder), poderes, regalias, aliados, ameaças, missão e mecânicas', () => {
    const as11 = books.find((b) => b.id === 'arquivos_secretos_11')!;
    const as11Ents = entities.filter((e) => e.bookId === 'arquivos_secretos_11');
    const report = buildBookWhatsNewReport(as11, as11Ents);

    // Origens
    const originsSec = report.sections.find((s) => s.key === 'origin');
    assert.ok(originsSec, 'AS #11 deve ter seção de Novas Origens');
    assert.strictEqual(originsSec.count, 3);

    const gauderio = originsSec.items.find((i) => i.name === 'Gaudério Abutre');
    assert.ok(gauderio);
    assert.strictEqual(gauderio.pageNumber, 63);
    assert.ok(gauderio.metaLine.includes('Luta e Pilotagem'));
    assert.ok(gauderio.metaLine.includes('Fraternidade Gaudéria'));

    const exCarcaca = originsSec.items.find((i) => i.name === 'Ex-Carcaça Vermelha');
    assert.ok(exCarcaca);
    assert.strictEqual(exCarcaca.pageNumber, 111);
    assert.ok(exCarcaca.metaLine.includes('Metal e Sangue'));

    // Poderes
    const powersSec = report.sections.find((s) => s.key === 'power');
    assert.ok(powersSec);
    assert.strictEqual(powersSec.count, 2);

    // Regalias para Veículos
    const vehicleSec = report.sections.find((s) => s.key === 'item_vehicle');
    assert.ok(vehicleSec);
    assert.strictEqual(vehicleSec.count, 11);

    // Aliados
    const allySec = report.sections.find((s) => s.key === 'item_ally');
    assert.ok(allySec);
    assert.strictEqual(allySec.count, 3);

    // Cria do Capiroto
    const cursedSec = report.sections.find((s) => s.key === 'item_cursed');
    assert.ok(cursedSec);
    assert.ok(cursedSec.items.some((i) => i.name === 'Cria do Capiroto'));

    // Ameaças
    const creatureSec = report.sections.find((s) => s.key === 'creature');
    assert.ok(creatureSec);
    assert.strictEqual(creatureSec.count, 5);

    // Missão & Mecânicas
    assert.ok(report.missions.some((m) => m.title.includes('Carcaças Vermelhas')));
    assert.ok(report.mechanics.some((m) => m.title.includes('Mestrando nas Estradas')));
    assert.ok(report.mechanics.some((m) => m.title.includes('Ambientes Paranormais')));
    assert.ok(report.mechanics.some((m) => m.title.includes('Limite de Dados')));
  });

  it('Sobrevivendo ao Horror deve incluir as 2 missões, nova classe Sobrevivente e Pontos de Determinação', () => {
    const sh = books.find((b) => b.id === 'sobrevivendo_ao_horror')!;
    const shEnts = entities.filter((e) => e.bookId === 'sobrevivendo_ao_horror');
    const report = buildBookWhatsNewReport(sh, shEnts);

    assert.ok(report.missions.some((m) => m.title.includes('Noite de Compras')));
    assert.ok(report.missions.some((m) => m.title.includes('Terminal do Fim')));
    assert.ok(report.mechanics.some((m) => m.title.includes('Determinação')));
    const classSec = report.sections.find((s) => s.key === 'class');
    assert.ok(classSec?.items.some((c) => c.name === 'Sobrevivente'));
  });

  it('livro bloqueado deve exibir prévia segura (tagline, badges, missões e mecânicas) sem expor seções detalhadas', () => {
    const as11 = books.find((b) => b.id === 'arquivos_secretos_11')!;
    const lockedCatalogBook: CatalogBookInfo = {
      ...as11,
      isUnlocked: false,
      entityCount: 57,
      unlockedEntityCount: 0,
      localPdfAvailable: false,
      categoryCounts: {
        origin: 3,
        power: 2,
        item: 15,
        creature: 5,
        rule: 32,
      },
    };

    const report = buildBookWhatsNewReport(lockedCatalogBook, []);
    assert.strictEqual(report.isUnlocked, false);
    assert.strictEqual(report.sections.length, 0, 'Não deve vazar entidades de livro bloqueado');
    assert.ok(report.quickBadges.some((b) => b.includes('3 Origens')));
    assert.ok(report.missions.length > 0);
    assert.ok(report.mechanics.length > 0);
  });

  it('Livro Base bloqueado com entidades do núcleo essencial deve manter contadores completos do catálogo', () => {
    const livroBase = books.find((b) => b.id === 'livro_base')!;
    const coreEntities = entities.filter(
      (e) =>
        e.bookId === 'livro_base' &&
        (e.category === 'class' || e.category === 'skill' || e.category === 'condition')
    );
    const lockedBaseCatalog: CatalogBookInfo = {
      ...livroBase,
      isUnlocked: false,
      entityCount: 782,
      unlockedEntityCount: coreEntities.length,
      hasDefaultUnlockedEntities: true,
      localPdfAvailable: false,
      categoryCounts: {
        origin: 26,
        class: 3,
        track: 15,
        ritual: 82,
        power: 86,
        weapon: 41,
        item: 132,
        condition: 37,
        creature: 58,
        skill: 28,
        rule: 274,
      },
    };

    const report = buildBookWhatsNewReport(lockedBaseCatalog, coreEntities);
    assert.strictEqual(report.isUnlocked, false);
    assert.strictEqual(report.totalEntities, 782);
    assert.strictEqual(report.sections.length, 0);
    assert.ok(report.quickBadges.some((b) => b.includes('26 Origens')));
    assert.ok(report.quickBadges.some((b) => b.includes('82 Rituais')));
  });

  it('PDF personalizado inédito (.py) deve detectar missões, novas mecânicas e entidades dinamicamente', () => {
    const customBook: CatalogBookInfo = {
      id: 'dossie_abissal',
      title: 'Dossiê Abissal',
      fileName: 'Dossie-Abissal.pdf',
      pageCount: 40,
      toc: [
        { level: 1, title: 'Nova Regra: Combate Subaquático', page: 10 },
        { level: 1, title: 'Missão: Mergulho no Abismo', page: 22 },
      ],
      isUnlocked: true,
      isCustomBook: true,
      entityCount: 3,
      localPdfAvailable: true,
    };

    const customEnts: CompendiumEntity[] = [
      {
        id: 'origin__dossie_abissal__mergulhador_abissal',
        category: 'origin',
        subCategory: 'Origem',
        name: 'Mergulhador Abissal',
        bookId: 'dossie_abissal',
        bookTitle: 'Dossiê Abissal',
        pageNumber: 5,
        element: 'Nenhum',
        trainedSkills: 'Atletismo e Fortitude',
        powerName: 'Pulmões de Ferro',
        powerDescription: 'Você aguenta o dobro de rodadas sem respirar.',
        summary: 'Perícias: Atletismo e Fortitude | Poder: Pulmões de Ferro',
        description: 'Treinado em águas profundas.',
        tags: ['Origem'],
      },
      {
        id: 'rule__dossie_abissal__combate_subaquatico',
        category: 'rule',
        subCategory: 'Regra / Capítulo',
        name: 'Nova Regra: Combate Subaquático',
        bookId: 'dossie_abissal',
        bookTitle: 'Dossiê Abissal',
        pageNumber: 10,
        element: 'Nenhum',
        summary: 'Regras de pressão e movimento sob a água.',
        description: 'Armas de corte e impacto sofrem penalidade de -1d20 sob a água.',
        tags: ['Regra'],
      },
      {
        id: 'rule__dossie_abissal__missao_mergulho',
        category: 'rule',
        subCategory: 'Dossiê / Caso',
        name: 'Missão: Mergulho no Abismo',
        bookId: 'dossie_abissal',
        bookTitle: 'Dossiê Abissal',
        pageNumber: 22,
        element: 'Morte',
        summary: 'Operação submersa.',
        description: 'Uma equipe de agentes precisa investigar uma plataforma afundada.',
        tags: ['Missão'],
      },
    ];

    const dynMissions = detectDynamicMissions(customBook, customEnts);
    const dynMechs = detectDynamicMechanics(customBook, customEnts);
    assert.strictEqual(dynMissions.length, 1);
    assert.strictEqual(dynMechs.length, 1);

    const report = buildBookWhatsNewReport(customBook, customEnts);
    assert.ok(report.missions.some((m) => m.title.includes('Mergulho no Abismo')));
    assert.ok(report.mechanics.some((m) => m.title.includes('Combate Subaquático')));
    assert.ok(report.tagline.includes('1 Origem'));
    const origSec = report.sections.find((s) => s.key === 'origin');
    assert.ok(origSec?.items[0].metaLine.includes('Atletismo e Fortitude · Pulmões de Ferro'));
  });
});
