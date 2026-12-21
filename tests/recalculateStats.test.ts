import './setup';
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterSheet, CompendiumEntity } from '../src/types/compendium';
import { characterAlreadyHasPower, isRepeatablePower } from '../src/utils/progression';
import {
  applyRecalculateSelection,
  buildRecalculatePreview,
  detectParanormalTranscendences,
} from '../src/utils/recalculateStats';

const mockEntities: Record<string, CompendiumEntity> = {
  class__livro_base__combatente: {
    id: 'class__livro_base__combatente',
    category: 'class',
    subCategory: 'Classe',
    name: 'Combatente',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 24,
    element: 'Nenhum',
    summary: '',
    description: '',
    tags: [],
  },
  class__livro_base__especialista: {
    id: 'class__livro_base__especialista',
    category: 'class',
    subCategory: 'Classe',
    name: 'Especialista',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 28,
    element: 'Nenhum',
    summary: '',
    description: '',
    tags: [],
  },
  class__livro_base__sobrevivente: {
    id: 'class__livro_base__sobrevivente',
    category: 'class',
    subCategory: 'Classe',
    name: 'Sobrevivente',
    bookId: 'sobrevivendo_ao_horror',
    bookTitle: 'Sobrevivendo ao Horror',
    pageNumber: 31,
    element: 'Nenhum',
    summary: '',
    description: '',
    tags: [],
  },
  origin__livro_base__cultista_arrependido: {
    id: 'origin__livro_base__cultista_arrependido',
    category: 'origin',
    subCategory: 'Origem',
    name: 'Cultista Arrependido',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 28,
    element: 'Nenhum',
    summary: '',
    description: '',
    tags: [],
  },
  origin__livro_base__militar: {
    id: 'origin__livro_base__militar',
    category: 'origin',
    subCategory: 'Origem',
    name: 'Militar',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 30,
    element: 'Nenhum',
    summary: '',
    description: '',
    tags: [],
  },
  power__livro_base__transcender: {
    id: 'power__livro_base__transcender',
    category: 'power',
    subCategory: 'Poder de Combatente',
    name: 'Transcender',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 27,
    element: 'Nenhum',
    summary: '',
    description: 'Escolha um poder paranormal. Você pode escolher este poder várias vezes.',
    tags: [],
  },
  power__livro_base__treinamento_em_pericia: {
    id: 'power__livro_base__treinamento_em_pericia',
    category: 'power',
    subCategory: 'Poder de Combatente',
    name: 'Treinamento em Perícia',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 27,
    element: 'Nenhum',
    summary: '',
    description: 'Escolha duas perícias. Você pode escolher este poder várias vezes.',
    tags: [],
  },
  power__livro_base__aprender_ritual: {
    id: 'power__livro_base__aprender_ritual',
    category: 'power',
    subCategory: 'Poder de Ocultista',
    name: 'Aprender Ritual',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 35,
    element: 'Nenhum',
    summary: '',
    description: 'Você aprende um ritual. Você pode escolher esse poder quantas vezes quiser.',
    tags: [],
  },
  power__sobrevivendo_ao_horror__foco_em_pericia: {
    id: 'power__sobrevivendo_ao_horror__foco_em_pericia',
    category: 'power',
    subCategory: 'Poder Geral',
    name: 'Foco em Perícia',
    bookId: 'sobrevivendo_ao_horror',
    bookTitle: 'Sobrevivendo ao Horror',
    pageNumber: 29,
    element: 'Nenhum',
    summary: '',
    description: 'Você pode escolher este poder outras vezes para perícias diferentes.',
    tags: [],
  },
  power__livro_base__golpe_pesado: {
    id: 'power__livro_base__golpe_pesado',
    category: 'power',
    subCategory: 'Poder de Combatente',
    name: 'Golpe Pesado',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 26,
    element: 'Nenhum',
    summary: '',
    description: 'O dano de suas armas corpo a corpo aumenta em mais um dado do mesmo tipo.',
    tags: [],
  },
  power__livro_base__sangue_de_ferro: {
    id: 'power__livro_base__sangue_de_ferro',
    category: 'power',
    subCategory: 'Poder Paranormal',
    name: 'Sangue de Ferro',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 116,
    element: 'Sangue',
    summary: '',
    description: 'Você recebe +2 pontos de vida por NEX.',
    tags: [],
  },
  power__livro_base__visao_do_oculto: {
    id: 'power__livro_base__visao_do_oculto',
    category: 'power',
    subCategory: 'Poder Paranormal',
    name: 'Visão do Oculto',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 114,
    element: 'Conhecimento',
    summary: '',
    description: 'Você recebe +5 em Percepção e enxerga no escuro.',
    tags: [],
  },
  power__livro_base__potencial_aprimorado: {
    id: 'power__livro_base__potencial_aprimorado',
    category: 'power',
    subCategory: 'Poder Paranormal',
    name: 'Potencial Aprimorado',
    bookId: 'livro_base',
    bookTitle: 'Ordem Paranormal RPG',
    pageNumber: 115,
    element: 'Morte',
    summary: '',
    description: 'Você recebe +1 ponto de esforço por NEX.',
    tags: [],
  },
  power__custom_repetivel: {
    id: 'power__custom_repetivel',
    category: 'power',
    subCategory: 'Poder Geral',
    name: 'Maestria Tática',
    bookId: 'homebrew',
    bookTitle: 'Homebrew',
    pageNumber: 1,
    element: 'Nenhum',
    summary: '',
    description: 'Você pode escolher esse poder várias vezes para armas diferentes.',
    tags: [],
  },
};

const getEntityById = (id: string) => mockEntities[id];

function makeBaseChar(overrides: Partial<CharacterSheet> = {}): CharacterSheet {
  return {
    id: 'char_recalc_1',
    name: 'Agente Teste',
    player: 'Jogador',
    nex: 20,
    rank: 'Operador',
    originId: 'origin__livro_base__militar',
    classId: 'class__livro_base__combatente',
    trackId: '',
    affinity: 'Nenhum',
    attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
    pvCurrent: 40,
    pvMax: 40,
    peCurrent: 12,
    peMax: 12,
    sanCurrent: 21,
    sanMax: 21,
    peRound: 4,
    dtRituals: 15,
    defenseBonus: 0,
    skills: {},
    abilities: [],
    inventory: [],
    entityIds: [],
    transcendedCount: 0,
    notes: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('progression - isRepeatablePower & characterAlreadyHasPower', () => {
  test('identifica poderes canonicamente repetíveis e repetíveis por texto', () => {
    assert.equal(isRepeatablePower(mockEntities.power__livro_base__transcender), true);
    assert.equal(isRepeatablePower(mockEntities.power__livro_base__treinamento_em_pericia), true);
    assert.equal(isRepeatablePower(mockEntities.power__livro_base__aprender_ritual), true);
    assert.equal(isRepeatablePower(mockEntities.power__sobrevivendo_ao_horror__foco_em_pericia), true);
    assert.equal(isRepeatablePower(mockEntities.power__custom_repetivel), true);
    assert.equal(isRepeatablePower(mockEntities.power__livro_base__golpe_pesado), false);
    assert.equal(isRepeatablePower(mockEntities.power__livro_base__sangue_de_ferro), false);
  });

  test('detecta posse por entityIds e por abilities manuais com sufixos entre parênteses', () => {
    const char = makeBaseChar({
      entityIds: [
        'power__livro_base__golpe_pesado',
        'power__livro_base__transcender',
        'power__livro_base__treinamento_em_pericia',
      ],
      abilities: [
        {
          id: 'ab_manual_sf',
          name: 'Sangue de Ferro (NEX 15%)',
          cost: 'Passiva',
          originPage: 'Poder Paranormal (Sangue)',
          description: '+2 PV por NEX',
          type: 'poder',
        },
        {
          id: 'ab_manual_vo',
          name: 'Visao do Oculto (Afinidade)',
          cost: 'Passiva',
          originPage: 'Poder Paranormal',
          description: '+5 Percepção',
          type: 'poder',
        },
      ],
    });

    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__golpe_pesado), true);
    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__sangue_de_ferro), true);
    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__visao_do_oculto), true);
    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__potencial_aprimorado), false);

    // Poderes repetíveis nunca devem ser considerados "já possuídos"
    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__transcender), false);
    assert.equal(characterAlreadyHasPower(char, mockEntities.power__livro_base__treinamento_em_pericia), false);
  });
});

describe('recalculateStats - Engine & Breakdown', () => {
  test('poder paranormal adicionado manualmente + aumento manual de NEX desconta SAN e explica o motivo', () => {
    // Combatente NEX 20% (4 passos): base SAN 12 + 3*3 = 21.
    // Com 1 poder paranormal manual (Sangue de Ferro) -> 1 transcendência => 12 + 2*3 = 18 SAN.
    // PV: (20+2) + 3*(4+2) + 4*2 (Sangue de Ferro) = 22 + 18 + 8 = 48 PV.
    const char = makeBaseChar({
      nex: 20,
      pvMax: 40,
      pvCurrent: 40,
      sanMax: 21,
      sanCurrent: 21,
      transcendedCount: 0,
      abilities: [
        {
          id: 'ab_sf_manual',
          name: 'Sangue de Ferro',
          cost: 'Passiva',
          originPage: 'Poder Paranormal (Sangue)',
          description: '+2 PV por NEX',
          type: 'poder',
        },
      ],
    });

    const detection = detectParanormalTranscendences(char, getEntityById);
    assert.equal(detection.recommendedTranscendedCount, 1);
    assert.equal(detection.savedTranscendedCount, 0);
    assert.equal(detection.hasDiscrepancy, true);
    assert.equal(detection.detectedParanormalPowers.length, 1);
    assert.equal(detection.detectedParanormalPowers[0].name, 'Sangue de Ferro');

    const preview = buildRecalculatePreview(char, { getEntityById });
    const sanItem = preview.items.find((it) => it.key === 'san');
    const pvItem = preview.items.find((it) => it.key === 'pv');
    assert.ok(sanItem && pvItem);
    assert.equal(sanItem.calculatedDisplay, 18);
    assert.equal(sanItem.delta, -3);
    assert.ok(
      sanItem.breakdownLines.some(
        (l) => l.tone === 'paranormal' && (l.detail || '').includes('Sangue de Ferro')
      )
    );
    assert.equal(pvItem.calculatedDisplay, 48);
    assert.ok(pvItem.breakdownLines.some((l) => l.label.includes('Sangue de Ferro')));
  });

  test('redução manual de NEX + evolução assistida duplicada (valores inflados) é corrigida no recálculo', () => {
    // Combatente NEX 15% (3 passos), VIG 2, PRE 1:
    // PV = (20+2) + 2*(4+2) = 34 | PE = (2+1) + 2*(2+1) = 9 | SAN = 12 + 2*3 = 18
    const char = makeBaseChar({
      nex: 15,
      rank: 'Recruta',
      pvMax: 72,
      pvCurrent: 72,
      peMax: 24,
      peCurrent: 24,
      sanMax: 36,
      sanCurrent: 36,
      peRound: 6,
      dtRituals: 17,
    });

    const preview = buildRecalculatePreview(char, { getEntityById });
    const patch = applyRecalculateSelection(char, preview, ['pv', 'pe', 'san', 'peRound', 'dtRituals'], {
      syncCurrentToMax: true,
    });

    assert.equal(patch.pvMax, 34);
    assert.equal(patch.pvCurrent, 34);
    assert.equal(patch.peMax, 9);
    assert.equal(patch.peCurrent, 9);
    assert.equal(patch.sanMax, 18);
    assert.equal(patch.sanCurrent, 18);
    assert.equal(patch.peRound, 3);
    assert.equal(patch.dtRituals, 14);
  });

  test('Cultista Arrependido (1 paranormal grátis) e Dedo Decepado não consomem avanço de Transcender', () => {
    const char = makeBaseChar({
      nex: 20,
      originId: 'origin__livro_base__cultista_arrependido',
      entityIds: [
        'power__livro_base__visao_do_oculto', // coberto por Cultista Arrependido
        'power__livro_base__sangue_de_ferro', // vinculado a Dedo Decepado
      ],
      inventory: [
        {
          id: 'inv_dedo',
          name: 'Dedo Decepado',
          category: 'II',
          spaces: 1,
          equipped: true,
          linkedParanormalPowerId: 'power__livro_base__sangue_de_ferro',
          linkedParanormalPowerName: 'Sangue de Ferro',
        },
      ],
    });

    const detection = detectParanormalTranscendences(char, getEntityById);
    assert.equal(detection.freeFromCultistaArrependido, true);
    assert.deepEqual(detection.excludedDedoPowers, ['Sangue de Ferro']);
    assert.equal(detection.recommendedTranscendedCount, 0);

    // SAN Combatente NEX 20% = 12 - 6 (Cultista) + 9 (3 avanços) = 15
    const preview = buildRecalculatePreview(char, { getEntityById });
    const sanItem = preview.items.find((it) => it.key === 'san');
    assert.ok(sanItem);
    assert.equal(sanItem.calculatedDisplay, 15);
  });

  test('preserva bônus de itens equipados sem duplicar e permite aplicação seletiva / sem restaurar atuais', () => {
    const char = makeBaseChar({
      nex: 10,
      rank: 'Recruta',
      attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      pvMax: 26,
      pvCurrent: 12,
      peMax: 6,
      peCurrent: 6,
      sanMax: 20, // inflado (+5)
      sanCurrent: 19,
      inventory: [
        {
          id: 'inv_vit',
          name: 'Talismã',
          category: 'II',
          spaces: 1,
          itemType: 'utensilio',
          equipped: true,
          modifications: ['curse_acc_vitalidade'], // +15 PV
        },
      ],
    });

    const preview = buildRecalculatePreview(char, { getEntityById });
    // Base Combatente NEX 10% (VIG 1): 26 PV + 15 do item = 41 efetivo
    assert.equal(preview.nextStoredPvMax, 26);
    assert.equal(preview.nextEffective.effectivePvMax, 41);

    // Aplicar apenas SAN sem restaurar atuais (19 > novo máximo 15 -> limita em 15)
    const sanOnlyPatch = applyRecalculateSelection(char, preview, ['san'], {
      syncCurrentToMax: false,
    });
    assert.equal(sanOnlyPatch.pvMax, undefined);
    assert.equal(sanOnlyPatch.peMax, undefined);
    assert.equal(sanOnlyPatch.sanMax, 15);
    assert.equal(sanOnlyPatch.sanCurrent, 15);
    assert.equal(sanOnlyPatch.transcendedCount, 0);

    // Aplicar PV sem restaurar atuais preserva dano de combate (12 <= 41)
    const pvKeepCurrentPatch = applyRecalculateSelection(char, preview, ['pv'], {
      syncCurrentToMax: false,
    });
    assert.equal(pvKeepCurrentPatch.pvMax, 26);
    assert.equal(pvKeepCurrentPatch.pvCurrent, 12);
  });

  test('suporta Modo PD e Sobrevivente sem erro', () => {
    const survivorPd = makeBaseChar({
      classId: 'class__livro_base__sobrevivente',
      nex: 0,
      survivorStage: 2,
      rank: 'Civil',
      useDeterminationPoints: true,
      attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      pvMax: 11,
      pvCurrent: 11,
      pdMax: 7,
      pdCurrent: 7,
    });

    const preview = buildRecalculatePreview(survivorPd, { getEntityById });
    assert.equal(preview.isSurvivor, true);
    assert.equal(preview.isPdMode, true);
    assert.ok(preview.items.some((it) => it.key === 'pd'));
    assert.ok(!preview.items.some((it) => it.key === 'pe'));
    assert.ok(!preview.items.some((it) => it.key === 'san'));
    assert.ok(!preview.items.some((it) => it.key === 'rank'));
  });
});
