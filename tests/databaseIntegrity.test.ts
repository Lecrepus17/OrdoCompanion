import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import coreSeedRaw from '../src/data/seed/core_compendium_seed.json';
import { BookInfo, CompendiumEntity } from '../src/types/compendium';
import {
  buildCustomWeaponFromCompendiumEntity,
  OFFICIAL_WEAPON_MODS_MAP,
} from '../src/utils/weapons';
import {
  hasLocalCuratedPacks,
  loadMergedCompendiumForTests,
  loadMergedPagesForTests,
} from './packTestHelper';

const REQUIRED_CATEGORIES = new Set([
  'ritual',
  'origin',
  'class',
  'track',
  'power',
  'weapon',
  'item',
  'skill',
  'condition',
  'creature',
  'rule',
]);

const EXPECTED_EXACT_COUNTS: Record<string, number> = {
  class: 4,
  skill: 28,
  origin: 62,
  track: 35,
  ritual: 107,
  condition: 39,
};

const EXPECTED_MIN_COUNTS: Record<string, number> = {
  weapon: 55,
  item: 250,
  power: 200,
  creature: 180,
  rule: 350,
};

describe('Integridade da Base de Dados, Núcleo Livre & Packs Curados (databaseIntegrity.test.ts)', () => {
  const mergedComp = loadMergedCompendiumForTests();
  const mergedPages = loadMergedPagesForTests();
  const books = mergedComp.books as BookInfo[];
  const entities = mergedComp.entities as CompendiumEntity[];
  const pagesBooks = mergedPages.books as Record<string, { title: string; pages: unknown[] }>;
  const hasPacks = hasLocalCuratedPacks();

  it('o bundle público (src/data/seed/) deve conter apenas o núcleo essencial (68 entidades) e zero textos protegidos', () => {
    const seedDir = path.resolve(__dirname, '../src/data/seed');
    assert.strictEqual(
      fs.existsSync(path.join(seedDir, 'compendium_seed.json')),
      false,
      'src/data/seed/compendium_seed.json não deve existir no bundle público'
    );
    assert.strictEqual(
      fs.existsSync(path.join(seedDir, 'books_pages_seed.json')),
      false,
      'src/data/seed/books_pages_seed.json não deve existir no bundle público'
    );

    const coreBooks = coreSeedRaw.books as BookInfo[];
    const coreEntities = coreSeedRaw.entities as CompendiumEntity[];
    assert.strictEqual(coreBooks.length, 11, 'Catálogo público deve listar os 11 livros oficiais');
    assert.strictEqual(coreEntities.length, 68, 'Núcleo livre deve conter exatamente 68 entidades');
    assert.ok(
      coreBooks.every((b) => !('pages' in (b as any))),
      'Catálogo público não pode incluir páginas integrais dos livros'
    );
    assert.ok(
      coreEntities.every(
        (e) =>
          e.bookId === 'livro_base' &&
          (e.category === 'class' || e.category === 'skill' || e.category === 'condition')
      ),
      'Núcleo livre deve conter exclusivamente classes, perícias e condições do Livro Base'
    );
  });

  it('deve conter exatamente os 11 livros canônicos do Ordem Paranormal', () => {
    assert.strictEqual(books.length, 11, 'Deve conter exatamente 11 livros');
    const bookIds = new Set(books.map((b) => b.id));
    assert.strictEqual(bookIds.size, 11, 'Os IDs dos livros devem ser únicos');

    assert.ok(bookIds.has('livro_base'), 'Livro base deve existir');
    assert.ok(bookIds.has('sobrevivendo_ao_horror'), 'Sobrevivendo ao Horror deve existir');
    assert.ok(bookIds.has('arquivos_secretos_11'), 'Arquivos Secretos #11 deve existir');

    if (hasPacks) {
      const pagesBookIds = new Set(Object.keys(pagesBooks));
      assert.deepStrictEqual(bookIds, pagesBookIds, 'Os livros dos packs e das páginas devem coincidir');
    }
  });

  it('deve conter pelo menos 1300 entidades catalogadas nos packs curados', () => {
    if (!hasPacks) return;
    assert.ok(entities.length >= 1300, `Esperado >= 1300 entidades, encontrado ${entities.length}`);
  });

  it('todas as entidades devem possuir IDs únicos, nomes válidos e categorias oficiais', () => {
    if (!hasPacks) return;
    const seenIds = new Set<string>();
    const categoryCounts: Record<string, number> = {};

    for (const ent of entities) {
      assert.ok(ent.id, `Entidade sem id: ${JSON.stringify(ent)}`);
      assert.ok(!seenIds.has(ent.id), `ID duplicado encontrado: ${ent.id}`);
      seenIds.add(ent.id);

      assert.ok(
        REQUIRED_CATEGORIES.has(ent.category),
        `Entidade ${ent.id} tem categoria inválida: ${ent.category}`
      );
      categoryCounts[ent.category] = (categoryCounts[ent.category] || 0) + 1;

      assert.ok(ent.name && ent.name.trim().length > 0, `Entidade ${ent.id} com nome vazio`);
      assert.ok(!ent.name.includes('\n'), `Nome da entidade ${ent.id} possui quebra de linha`);
      assert.ok(!ent.name.endsWith('•'), `Nome da entidade ${ent.id} termina com bullet`);

      if (ent.category === 'creature') {
        assert.ok(typeof ent.vd === 'number', `Criatura ${ent.id} deve ter VD numérico`);
      }

      if (ent.category === 'ritual') {
        assert.ok(
          ent.circle && [1, 2, 3, 4].includes(ent.circle),
          `Ritual ${ent.id} deve ter círculo entre 1 e 4`
        );
      }

      assert.ok(
        pagesBooks[ent.bookId],
        `Entidade ${ent.id} referencia livro desconhecido "${ent.bookId}"`
      );
    }

    for (const [cat, expected] of Object.entries(EXPECTED_EXACT_COUNTS)) {
      const actual = categoryCounts[cat] || 0;
      assert.strictEqual(
        actual,
        expected,
        `Contagem de categoria "${cat}" divergente: esperado ${expected}, encontrado ${actual}`
      );
    }

    for (const [cat, minExpected] of Object.entries(EXPECTED_MIN_COUNTS)) {
      const actual = categoryCounts[cat] || 0;
      assert.ok(
        actual >= minExpected,
        `Contagem de categoria "${cat}" muito baixa: esperado >= ${minExpected}, encontrado ${actual}`
      );
    }
  });

  it('o banco de páginas nos packs deve conter páginas indexadas com números válidos e texto', () => {
    if (!hasPacks) return;
    for (const [bookId, bookData] of Object.entries(pagesBooks)) {
      assert.ok(bookData.title, `Livro ${bookId} deve ter título`);
      assert.ok(Array.isArray(bookData.pages), `Livro ${bookId} deve ter array de páginas`);
      assert.ok(bookData.pages.length > 0, `Livro ${bookId} deve ter páginas indexadas`);

      const firstPage = bookData.pages[0] as { pageNumber: number; text: string };
      assert.ok(typeof firstPage.pageNumber === 'number');
      assert.ok(typeof firstPage.text === 'string');
    }
  });

  it('deve conter todos os itens, armas, poderes, aliados e ameaças dos Mascarados e suplementos corrigidos', () => {
    if (!hasPacks) return;
    const byName = new Map<string, CompendiumEntity>();
    for (const ent of entities) {
      if (!byName.has(ent.name)) byName.set(ent.name, ent);
    }

    const requiredNames = [
      'Manoplas do Colosso',
      'Elmo do Colosso',
      'Dalmo Magno como Aliado',
      'Corpo Fechado',
      'Golpes de Arena',
      'Pressão Atmosférica',
      'Machado do Mutilador',
      'Punhal X',
      'Sniper Fantasma',
      'A Antena',
      'Faca Predadora',
      'Acoplável',
      'Catalisador Sofisticado e Horrorizado',
      'Pistola Taser',
      'Felino-infernal',
      'Gaudério Abutre',
      'Carancho do Asfalto',
      'Ex-Carcaça Vermelha',
      'Carcaça Protetora',
      'Corrente do Mal',
      'Cria do Capiroto',
      'Bruna Machado',
      'Rômulo Machado',
      'Emanuel Schneider',
      'Valentina Schneider',
      'Carcaça Vermelha',
    ];

    for (const name of requiredNames) {
      assert.ok(byName.has(name), `Entidade obrigatória ausente no compêndio: ${name}`);
    }

    const intentionPowers = entities.filter(
      (e) => e.category === 'power' && e.subCategory === 'Poder de Intenção'
    );
    assert.strictEqual(intentionPowers.length, 5, 'Devem existir exatamente 5 Poderes de Intenção');

    const felino = byName.get('Felino-infernal');
    assert.strictEqual(felino?.vd, 120, 'Felino-infernal deve ter VD 120');

    const manoplas = byName.get('Manoplas do Colosso')!;
    assert.strictEqual(manoplas.bookId, 'arquivos_secretos_02');
    assert.strictEqual(manoplas.pageNumber, 47);
    assert.strictEqual(manoplas.element, 'Energia');
    assert.strictEqual(manoplas.itemCategory, 'IV');
    assert.strictEqual(manoplas.spaces, '2');

    const customManoplas = buildCustomWeaponFromCompendiumEntity(manoplas);
    assert.strictEqual(customManoplas.weaponType, 'Corpo a corpo');
    assert.strictEqual(customManoplas.proficiency, 'Tática');
    assert.strictEqual(customManoplas.handedness, 'Uma Mão');
    assert.strictEqual(customManoplas.baseDamage, '1d6 + 1d10 Energia');
    assert.strictEqual(customManoplas.baseCritical, '20/x2');
    assert.strictEqual(customManoplas.baseCategory, 'IV');
    assert.strictEqual(customManoplas.baseSpaces, 2);

    const sniper = byName.get('Sniper Fantasma')!;
    const customSniper = buildCustomWeaponFromCompendiumEntity(sniper);
    assert.strictEqual(customSniper.weaponType, 'Fogo');
    assert.strictEqual(customSniper.proficiency, 'Tática');
    assert.strictEqual(customSniper.handedness, 'Duas Mãos');
    assert.strictEqual(customSniper.baseDamage, '2d10 + 2d4 Morte');
    assert.strictEqual(customSniper.baseCritical, '19/x3');
    assert.strictEqual(customSniper.baseRange, 'Longo');
    assert.strictEqual(customSniper.baseDamageType, 'Balístico');
    assert.strictEqual(customSniper.baseCategory, 'IV');

    const acoplavelMod = OFFICIAL_WEAPON_MODS_MAP.get('acoplavel');
    assert.ok(acoplavelMod, 'Modificação Acoplável deve estar registrada em OFFICIAL_WEAPON_MODS_MAP');
    assert.strictEqual(acoplavelMod?.categoryIncrease, 1);
  });
});
