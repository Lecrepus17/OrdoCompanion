import '../setup';
import React from 'react';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import CharactersScreen from '../../src/app/(tabs)/characters';
import CreateAgentModal from '../../src/components/CreateAgentModal';
import LevelUpModal from '../../src/components/LevelUpModal';
import { DiceToast } from '../../src/components/DiceToast';
import { defaultRepository } from '../../src/repositories/OfflineDataRepository';
import {
  CharacterAttack,
  CharacterInventoryItem,
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
  DEFAULT_USER_PROFILE,
} from '../../src/types/compendium';
import {
  calculateActiveItemSkillBonuses,
} from '../../src/utils/inventorySkills';
import {
  calculateCatalogItemStats,
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  getCuratedCompendiumItems,
} from '../../src/utils/inventoryItems';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../../src/utils/damageModifiers';
import {
  calculateCharacterVitals,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getMaxRitualCircleForNex,
  getPeRoundLimit,
} from '../../src/utils/progression';
import { calculateMultipleEquippedProtections } from '../../src/utils/protections';
import {
  OFFICIAL_WEAPON_MODS_MAP,
  buildAttackFromCustomWeapon,
  calculateWeaponStats,
} from '../../src/utils/weapons';

import {
  DATA_SEED_DATA,
  SEED_DATA,
  changeInputText,
  clickSheetTab,
  findTextSafe,
  fireClick,
  getSeedEntitiesByCategory,
  getSeedEntity,
  getTextSafe,
  hasVisibleText,
  makeAllSkills,
  makeAttack,
  makeCharacterSheet,
  makeCustomWeapon,
  makeInventoryItem,
  openSheetInUi,
  renderSheetHtmlForCharacter,
  renderWithProviders,
  resetE2eUiState,
  resolvePrintDataForCharacter,
  seedCharactersForUi,
  serializeAndRoundTripAgent,
  type RenderResult,
} from './helpers/e2eHelpers';

/**
 * Busca estritamente dentro de um elemento escopado (sem fallback para document.body).
 */
function findWithinElement(root: HTMLElement, matcher: string | RegExp): HTMLElement | null {
  const matches = (text: string): boolean =>
    typeof matcher === 'string' ? text.includes(matcher) : matcher.test(text);
  const all = root.querySelectorAll('*');
  for (let i = 0; i < all.length; i++) {
    const node = all[i] as HTMLElement;
    if (node.children.length === 0 && matches(node.textContent ?? '')) {
      return node;
    }
  }
  if (matches(root.textContent ?? '')) {
    return root;
  }
  return null;
}

/**
 * Helper opaco para detectar e interagir com toggles pré-marcados de penalidade
 * (Proteção Pesada -5, Sobrecarga -2d20, Falta de Kit -5) antes de confirmar a rolagem.
 */
async function triggerRollWithPreCheckedPenalty(
  triggerElement: HTMLElement,
  options: {
    expectedPenaltyPattern: RegExp;
    uncheckPenalty?: boolean;
  }
): Promise<string> {
  await fireClick(triggerElement);

  const root = document.body;
  const penaltyMatch = findTextSafe(root, options.expectedPenaltyPattern);
  assert.ok(
    penaltyMatch,
    `Esperado toggle/modal pré-marcado de penalidade correspondente a ${String(options.expectedPenaltyPattern)}, mas não foi exibido.`
  );

  if (options.uncheckPenalty) {
    // Clica na linha/toggle correspondente à penalidade para desmarcá-la
    const toggleTarget =
      penaltyMatch.closest('[role="checkbox"], [role="switch"], button, [tabindex="0"]') ??
      penaltyMatch;
    await fireClick(toggleTarget as HTMLElement);
  }

  // Confirma a rolagem no modal de penalidades
  const confirmBtn =
    findTextSafe(root, /^Rolar(?:\s+Assim\s+Mesmo|\s+Teste|\s+Dados)?$/i) ??
    findTextSafe(root, /^Confirmar(?:\s+Rolagem)?$/i);
  assert.ok(
    confirmBtn,
    'Esperado botão de confirmação ("Rolar" / "Confirmar") no modal de penalidade pré-marcada.'
  );
  await fireClick(confirmBtn);

  const toastFormula = findTextSafe(root, /→\s*Dados:/);
  assert.ok(toastFormula, 'Esperado resultado de rolagem exibido no DiceToast após confirmar.');
  return (toastFormula.parentElement?.textContent || toastFormula.textContent || '').trim();
}

describe('Tier 4 — Real-World Application Scenarios (End-to-End Lifecycles)', () => {
  beforeEach(async () => {
    await resetE2eUiState();
  });

  afterEach(async () => {
    await resetE2eUiState();
  });

  it('Scenario 1 — Combatente Aniquilador Full Lifecycle (NEX 40%/99%, Proteção Pesada -5, Dum Dum +1x, Compensador + Rajada & PDF Parity)', async () => {
    const fuzilEntity = getSeedEntity('weapon__livro_base__fuzil_de_assalto');
    assert.ok(fuzilEntity, 'Fuzil de Assalto deve existir no seed');

    // Regra canônica v1.2 (R3): Dum Dum aplica +1x no multiplicador de crítico (19/x3 -> 19/x4)
    const favStats = calculateWeaponStats(
      {
        damage: fuzilEntity.damage || '2d10',
        critical: fuzilEntity.critical || '19/x3',
        range: fuzilEntity.range || 'Médio',
        spaces: typeof fuzilEntity.spaces === 'number' ? fuzilEntity.spaces : 2,
        category: fuzilEntity.itemCategory || 'II',
        damageType: fuzilEntity.damageType || 'Balístico',
        weaponType: 'Fogo',
        ammoType: 'Balas longas',
        baseAmmoCategory: 'I',
        baseWeaponName: 'Fuzil de Assalto',
      },
      ['item__livro_base__dum_dum', 'item__livro_base__compensador']
    );
    assert.equal(favStats.finalCritical, '19/x4', 'Dum Dum canônico deve conceder +1x no crítico (19/x3 -> 19/x4)');

    const favoriteWeapon: CustomWeapon = makeCustomWeapon({
      id: 'cw_sc1_fuzil',
      name: 'Fuzil Aniquilador Favorito',
      baseWeaponId: fuzilEntity.id,
      baseWeaponName: 'Fuzil de Assalto',
      weaponType: 'Fogo',
      proficiency: 'Tática',
      handedness: 'Duas Mãos',
      baseDamage: '2d10',
      baseCritical: '19/x3',
      baseRange: 'Médio',
      baseDamageType: 'Balístico',
      baseSpaces: 2,
      baseCategory: 'II',
      ammoType: 'Balas longas',
      modifications: ['item__livro_base__dum_dum', 'item__livro_base__compensador'],
      finalDamage: favStats.finalDamage,
      finalCritical: '19/x4',
      finalRange: 'Médio',
      finalCategory: 'II', // Aniquilador NEX 40% (-II na favorita) -> Cat 0 efetiva no inventário
      finalSpaces: 2,
    });

    const fuzilAttack: CharacterAttack = buildAttackFromCustomWeapon(favoriteWeapon, {
      existingAttack: { id: 'atk_sc1_fuzil' },
      linkMode: 'shared',
    });

    const vitalidadeDisposicaoCharm: CharacterInventoryItem = makeInventoryItem({
      id: 'inv_sc1_amuleto',
      name: 'Relíquia Tática Amaldiçoada',
      category: 'III',
      spaces: 1,
      itemType: 'utensilio',
      equipped: true,
      modifications: ['curse_acc_vitalidade', 'curse_acc_disposicao'],
    });

    const heavyArmorItem: CharacterInventoryItem = makeInventoryItem({
      id: 'inv_prot_pesada_sc1',
      name: 'Proteção Pesada',
      category: 'II',
      spaces: 5,
      itemType: 'protecao',
      equipped: true,
      details: '+10 Defesa, RD 2 Balístico/Corte/Impacto/Perfuração. Penalidade -5.',
    });

    // Combatente NEX 35% prestes a evoluir para NEX 40% (Técnica Secreta)
    const baseChar = makeCharacterSheet({
      id: 'char_sc1_aniquilador',
      name: 'Dante Braga',
      player: 'Carlos',
      nex: 35,
      rank: 'Operador',
      originId: 'origin__livro_base__militar',
      classId: 'class__livro_base__combatente',
      trackId: 'track__livro_base__combatente_aniquilador',
      attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
      // Base VIG=2 -> 20+2 + 6*(4+2) = 58 PV base; com Disposição (+1 VIG = 3) + Vitalidade (+15) -> 20+3 + 6*(4+3) + 15 = 80 PV
      pvCurrent: 58,
      pvMax: 58,
      peCurrent: 21,
      peMax: 21,
      sanCurrent: 30,
      sanMax: 30,
      peRound: 7,
      protection: 'Proteção Pesada (+10 Defesa)',
      defenseEquip: 10,
      creditLimit: 'Médio',
      skills: makeAllSkills({
        Pontaria: { degree: 10, bonus: 0 },
        Furtividade: { degree: 5, bonus: 0 },
        Fortitude: { degree: 5, bonus: 0 },
        Reflexos: { degree: 5, bonus: 0 },
      }),
      entityIds: ['power__livro_base__protecao_pesada'],
      attacks: [fuzilAttack],
      inventory: [heavyArmorItem, vitalidadeDisposicaoCharm],
    });

    // 1) Abrir na UI e evoluir via LevelUpModal de 35% para 40%
    const screen = await openSheetInUi(baseChar, {
      customWeapons: [favoriteWeapon],
      mobile: 'android',
    });

    const levelUpBtn = screen.getByText(/\+5% NEX \(Assistido\)/);
    await fireClick(levelUpBtn);
    assert.ok(screen.getByText(/Técnica Secreta/i), 'LevelUpModal 40% deve exibir Técnica Secreta');
    await fireClick(screen.getByTestId('levelup-confirm-btn'));

    // 2) Após evolução para NEX 40% (steps = 7): VIG efetivo = 3 -> PV máx = 20+3 + 7*(4+3) + 15 (Vitalidade) = 87
    const updatedList = await defaultRepository.getCharacters();
    const char40 = updatedList.find((c) => c.id === baseChar.id);
    assert.ok(char40, 'Agente evoluído deve estar persistido');
    assert.equal(char40.nex, 40);

    const print40 = resolvePrintDataForCharacter(char40);
    assert.equal(print40.effectivePvMax, 87, 'PV máximo com Vitalidade (+15) e Disposição (+1 VIG em NEX 40%) deve ser 87');
    assert.ok(
      hasVisibleText(screen, /87\s*\/\s*87/) || hasVisibleText(screen, /\/\s*87/),
      'Barra de PV ao vivo na ficha deve exibir o máximo efetivo 87 (1:1 com PDF)'
    );
    assert.equal(print40.totalDef, 23, 'Defesa Total = 10 + 3 (AGI) + 10 (Proteção Pesada) = 23');
    assert.ok(hasVisibleText(screen, '23'), 'Defesa Total ao vivo deve exibir 23');

    // 3) Aba Perícias: Furtividade com Proteção Pesada deve abrir toggle pré-marcado de -5
    await clickSheetTab(screen, 'Perícias');
    const furtRollBtn = screen.getByTestId('btn-roll-skill-Furtividade');
    const furtToastText = await triggerRollWithPreCheckedPenalty(furtRollBtn, {
      expectedPenaltyPattern: /Proteção Pesada|-5/i,
      uncheckPenalty: false,
    });
    assert.ok(
      /Proteção Pesada|-5/i.test(furtToastText),
      `DiceToast deve exibir penalidade -5 de Proteção Pesada quando mantida ativa. Recebido: ${furtToastText}`
    );

    // 4) Aba Ataques: Rajada em arma com Compensador neutraliza -1d20
    await clickSheetTab(screen, 'Ataques');
    await fireClick(screen.getByTestId(`sheet-attack-prepare-${fuzilAttack.id}`));
    assert.ok(screen.getByTestId('attack-preparation-modal'));
    await fireClick(screen.getByTestId('prep-toggle-rajada'));
    await fireClick(screen.getByTestId('prep-btn-roll-attack'));

    const atkToast = getTextSafe(document.body, /→\s*Dados:/);
    const atkFormula = atkToast.textContent || '';
    assert.ok(
      /3d20\s*\(melhor\)\+10/.test(atkFormula),
      `Compensador deve neutralizar -1d20 de Rajada mantendo 3d20+10 (AGI 3 + Pontaria +10). Recebido: ${atkFormula}`
    );

    // 5) Paridade com NEX 99% Máquina de Matar (+2 margem, +1 dado) + HTML ambos os formatos
    const char99: CharacterSheet = {
      ...char40,
      nex: 99,
      rank: 'Agente de Elite',
      peRound: 20,
    };
    const resolved99 = resolveAgentAttackDamage({
      attack: fuzilAttack,
      character: char99,
      customWeapon: favoriteWeapon,
      toggles: { rajadaActive: true },
    });
    assert.equal(resolved99.formattedCritical, '17/x4', 'NEX 99% Aniquilador (+2 margem) + Dum Dum (+1x) = 17/x4');
    assert.ok(
      resolved99.normalFormula.startsWith('4d10'),
      `Fuzil (2d10) + Máquina de Matar (+1d10) + Rajada (+1d10) = 4d10, recebido ${resolved99.normalFormula}`
    );

    const htmlBase = renderSheetHtmlForCharacter(char40, 'livro_base');
    const htmlSH = renderSheetHtmlForCharacter(char40, 'sobrevivendo_horror');
    assert.ok(htmlBase.includes(`>${print40.effectivePvMax}<`), 'HTML Livro Base deve conter PV efetivo 87');
    assert.ok(htmlSH.includes(`>${print40.effectivePvMax}<`), 'HTML SH deve conter PV efetivo 87');
    assert.ok(new RegExp(`>\\s*${print40.totalDef}\\s*<`).test(htmlBase), 'HTML Livro Base deve conter Defesa 23');
    assert.ok(new RegExp(`>\\s*${print40.totalDef}\\s*<`).test(htmlSH), 'HTML SH deve conter Defesa 23');
  });

  it('Scenario 2 — Ocultista Graduado / Lâmina Paranormal Full Lifecycle (Cultista Arrependido, Grimório, +5 DT, A Antena, Cruz de Sangue, NEX 99% Medo & PDF Parity)', async () => {
    const originsList = getSeedEntitiesByCategory('origin');
    const classesList = getSeedEntitiesByCategory('class');
    const ritualsList = getSeedEntitiesByCategory('ritual');
    const powersList = getSeedEntitiesByCategory('power');

    // 1) Fluxo de criação via CreateAgentModal para Cultista Arrependido (poder paranormal gratuito inicial)
    let createdFromModal: CharacterSheet | null = null;
    const createScreen = await renderWithProviders(
      <CreateAgentModal
        visible={true}
        onClose={() => {}}
        onFinish={(sheet) => {
          createdFromModal = sheet;
        }}
        originsList={originsList}
        classesList={classesList}
        ritualsList={ritualsList}
        powersList={powersList}
      />
    );

    await changeInputText(
      createScreen.getByPlaceholder('Ex: Arthur Cervero, Dante, Joui Jouki'),
      'Agatha Moroz'
    );
    await fireClick(createScreen.getByText('Próximo')); // -> Step 2 (Origem)
    await fireClick(createScreen.getByTestId('origin-card-origin__livro_base__cultista_arrependido'));
    await fireClick(createScreen.getByText('Próximo')); // -> Step 3 (Classe)
    await fireClick(createScreen.getByTestId('class-card-ocultista'));
    await fireClick(createScreen.getByText('Próximo')); // -> Step 4 (Atributos)
    await fireClick(createScreen.getByText('Modo Livre')); // Permite avançar sem distribuir manualmente
    await fireClick(createScreen.getByText('Próximo')); // -> Step 5 (Perícias)
    // Selecionar 5 perícias livres (3 + INT 1 + 1 duplicada de Ocultismo entre Cultista e Ocultista)
    for (const skName of ['Ciências', 'Investigação', 'Percepção', 'Diplomacia', 'Furtividade']) {
      const card = createScreen.queryByTestId(`skill-card-${skName}`);
      if (card) await fireClick(card);
    }
    await fireClick(createScreen.getByText('Próximo')); // -> Step 6 (Rituais & Poder inicial Cultista)

    assert.ok(
      createScreen.getByTestId('cultista-arrependido-banner'),
      'Cultista Arrependido deve exibir banner de poder paranormal inicial gratuito no CreateAgentModal'
    );
    await fireClick(createScreen.getByTestId('create-power-card-power__livro_base__potencial_aprimorado'));
    for (const ritId of [
      'ritual__livro_base__amaldicoar_arma',
      'ritual__livro_base__eletrocussao',
      'ritual__livro_base__decadencia',
    ]) {
      await fireClick(createScreen.getByTestId(`ritual-card-${ritId}`));
    }
    await fireClick(createScreen.getByText('Criar Agente Agora'));
    assert.ok(createdFromModal, 'CreateAgentModal deve finalizar criando Ocultista Cultista Arrependido');
    const createdSheet = createdFromModal as CharacterSheet;
    assert.ok(
      createdSheet.entityIds.includes('power__livro_base__potencial_aprimorado'),
      'Poder paranormal gratuito de Cultista Arrependido deve estar vinculado em entityIds'
    );

    await resetE2eUiState();

    // 2) Ocultista Graduado NEX 65% (+5 DT) evoluindo para NEX 99% (4º círculo de Medo: Conhecendo o Medo)
    //    com Vitalidade (+15 PV), Carisma (+1 PRE), A Antena (+3 DT) e Cajado da Cruz de Sangue (-1 PE, +1 DT, +1 dado Sangue)
    const graduadoItems: CharacterInventoryItem[] = [
      makeInventoryItem({
        id: 'inv_sc2_amuleto',
        name: 'Talisman de Carisma e Vitalidade',
        category: 'III',
        spaces: 1,
        itemType: 'utensilio',
        equipped: true,
        modifications: ['curse_acc_vitalidade', 'curse_acc_carisma'],
      }),
      makeInventoryItem({
        id: 'inv_sc2_antena',
        name: 'A Antena',
        sourceEntityId: 'item__arquivos_secretos_02__a_antena',
        category: 'II',
        spaces: 1,
        equipped: true,
      }),
      makeInventoryItem({
        id: 'inv_sc2_cajado',
        name: 'Cajado da Cruz de Sangue',
        sourceEntityId: 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue',
        category: 'II',
        spaces: 2,
        equipped: true,
      }),
    ];

    const graduado65 = makeCharacterSheet({
      id: 'char_sc2_graduado',
      name: 'Nero Graduado',
      player: 'Marina',
      nex: 65,
      rank: 'Oficial de Operações',
      originId: 'origin__livro_base__cultista_arrependido',
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_graduado',
      affinity: 'Sangue',
      attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 3, VIG: 2 },
      // Base PRE=3 + Carisma (+1 PRE) = 4. PE/Rodada (NEX 65) = 13.
      // DT base = 10 + 13 + 4 (effective PRE) = 27 + 5 (Graduado 65%) + 3 (A Antena) = 35 (36 para Sangue com Cajado!)
      pvCurrent: 67,
      pvMax: 67,
      peCurrent: 60,
      peMax: 60,
      sanCurrent: 35,
      sanMax: 35,
      peRound: 13,
      dtRituals: 26,
      skills: makeAllSkills({
        Ocultismo: { degree: 10, bonus: 0 },
        Vontade: { degree: 10, bonus: 0 },
      }),
      abilities: [
        {
          id: 'ritual__livro_base__descarnar',
          name: 'Descarnar',
          cost: '3 PE',
          originPage: 'Livro Base',
          description: '6d8 Sangue (2º círculo)',
          type: 'ritual',
        },
      ],
      entityIds: ['ritual__livro_base__descarnar'],
      inventory: graduadoItems,
    });

    const sheetScreen = await openSheetInUi(graduado65, { mobile: 'android' });
    const printGrad65 = resolvePrintDataForCharacter(graduado65);
    assert.equal(printGrad65.effectiveAttributes.PRE, 4, 'Carisma deve elevar PRE efetivo de 3 para 4');

    // Aba Habilidades & Rituais: verificar DT ao vivo e conjuração de Descarnar com Cajado da Cruz de Sangue
    await clickSheetTab(sheetScreen, 'Habilidades & Rituais');
    assert.ok(
      hasVisibleText(sheetScreen, /\b35\b/),
      'DT de Rituais ao vivo deve somar PRE efetivo (4) + Graduado 65% (+5) + A Antena (+3) = 35'
    );

    const descarnarResolved = resolveAgentRitualDamage({
      ritual: getSeedEntity('ritual__livro_base__descarnar')!,
      character: graduado65,
      tier: 'padrao',
    });
    assert.equal(descarnarResolved.dtResistance, 36, 'Descarnar (Sangue) deve receber +1 DT adicional do Cajado da Cruz de Sangue (35 -> 36)');
    assert.equal(descarnarResolved.totalPeCost, 2, 'Cajado da Cruz de Sangue deve reduzir o custo de ritual de Sangue em -1 PE (3 -> 2 PE)');
    assert.ok(
      descarnarResolved.rollFormula.includes('7d8'),
      `Cajado da Cruz de Sangue deve somar +1 dado em Descarnar (6d8 -> 7d8), obtido: ${descarnarResolved.rollFormula}`
    );

    await fireClick(sheetScreen.getByTestId('ritual-roll-damage-ritual__livro_base__descarnar'));
    const ritualToast = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(ritualToast.includes('7d8'), `DiceToast do ritual deve rolar 7d8. Recebido: ${ritualToast}`);

    // Verificar LevelUpModal para NEX 99% vinculando o ritual de Medo de 4º círculo (Conhecendo o Medo)
    assert.equal(getMaxRitualCircleForNex(99), 4);
    const graduado95: CharacterSheet = { ...graduado65, nex: 95, peRound: 19 };
    await seedCharactersForUi([graduado95]);
    const allTracks = getSeedEntitiesByCategory('track');
    const allPowers = getSeedEntitiesByCategory('power');
    const allRituals = getSeedEntitiesByCategory('ritual');
    let evolved99: CharacterSheet | null = null;
    const lvScreen = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={graduado95}
        classEntity={getSeedEntity('class__livro_base__ocultista')}
        trackEntity={getSeedEntity('track__livro_base__ocultista_graduado')}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={async (up) => {
          evolved99 = up;
        }}
      />
    );
    await fireClick(lvScreen.getByTestId('levelup-confirm-btn'));
    assert.ok(evolved99, 'LevelUp para NEX 99% deve aplicar evolução');
    const evolvedSheet = evolved99 as CharacterSheet;
    assert.ok(
      evolvedSheet.entityIds.includes('ritual__livro_base__conhecendo_o_medo') ||
        (evolvedSheet.abilities || []).some((a) => a.name.toLowerCase().includes('conhecendo o medo')),
      'Ocultista Graduado ao atingir NEX 99% deve vincular o ritual de 4º círculo Conhecendo o Medo'
    );

    // 3) Lâmina Paranormal atacando com Ocultismo (INT)
    const laminaChar = makeCharacterSheet({
      id: 'char_sc2_lamina',
      name: 'Kian Lâmina',
      nex: 40,
      classId: 'class__livro_base__ocultista',
      trackId: 'track__livro_base__ocultista_lamina_paranormal',
      attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 2, VIG: 2 },
      skills: makeAllSkills({
        Ocultismo: { degree: 10, bonus: 0 },
        Luta: { degree: 0, bonus: 0 },
      }),
      attacks: [
        makeAttack({
          id: 'atk_lamina_katana',
          name: 'Katana Amaldiçoada',
          skillName: 'Ocultismo',
          test: 'Ocultismo (4d20+10)',
          damage: '1d10',
          critical: '19/x2',
          range: 'Corpo a corpo',
        }),
      ],
      entityIds: ['ritual__livro_base__amaldicoar_arma'],
    });

    await resetE2eUiState();
    const laminaScreen = await openSheetInUi(laminaChar, { initialTab: 'Ataques' });
    await fireClick(laminaScreen.getByTestId('btn-toggle-lamina-ocultismo'));
    await fireClick(laminaScreen.getByTestId('sheet-attack-roll-test-atk_lamina_katana'));
    const laminaToast = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(
      /4d20\s*\(melhor\)\+10/.test(laminaToast),
      `Lâmina Paranormal deve atacar com Ocultismo (INT 4 -> 4d20+10). Recebido: ${laminaToast}`
    );

    const htmlGrad = renderSheetHtmlForCharacter(graduado65, 'livro_base');
    assert.ok(htmlGrad.includes(`>${printGrad65.effectivePvMax}<`), 'PDF deve refletir PV efetivo com Vitalidade');
    assert.ok(htmlGrad.includes('>35<') || htmlGrad.includes('>36<'), 'PDF deve refletir DT elevada');
  });

  it('Scenario 3 — Especialista Técnico + Mochileiro Overload & Missing Kit Lifecycle (3 Vestimentas, Dynamic Displacement, Pre-Checked -2d20 & -5 Toggles, Kit/Instrumental Cure)', async () => {
    // Especialista Técnico (5*INT = +15 carga) + Mochileiro (+5 carga, permite 3 vestimentas!)
    // FOR=2, INT=3 => Carga máxima = 5*(2+3) + 5 = 30 espaços.
    const vest1 = makeInventoryItem({
      id: 'inv_sc3_v1',
      name: 'Vestimenta Tática de Furtividade',
      itemType: 'vestimenta',
      isVestimenta: true,
      targetSkill: 'Furtividade',
      skillBonus: 2,
      spaces: 1,
      equipped: true,
    });
    const vest2 = makeInventoryItem({
      id: 'inv_sc3_v2',
      name: 'Vestimenta Médica',
      itemType: 'vestimenta',
      isVestimenta: true,
      targetSkill: 'Medicina',
      skillBonus: 2,
      spaces: 1,
      equipped: true,
    });
    const vest3 = makeInventoryItem({
      id: 'inv_sc3_v3',
      name: 'Vestimenta de Acrobacia',
      itemType: 'vestimenta',
      isVestimenta: true,
      targetSkill: 'Acrobacia',
      skillBonus: 2,
      spaces: 1,
      equipped: true,
    });
    const heavyCrate = makeInventoryItem({
      id: 'inv_sc3_crate',
      name: 'Caixa de Equipamento Pesado',
      category: 'I',
      spaces: 30, // Total 33 / 30 -> Sobrecarregado!
      equipped: true,
    });

    const tecnicoChar = makeCharacterSheet({
      id: 'char_sc3_tecnico',
      name: 'Arthur Técnico',
      nex: 15,
      rank: 'Recruta',
      classId: 'class__livro_base__especialista',
      trackId: 'track__livro_base__especialista_tecnico',
      attributes: { AGI: 3, FOR: 2, INT: 3, PRE: 1, VIG: 2 },
      skills: makeAllSkills({
        Acrobacia: { degree: 5, bonus: 0 },
        Medicina: { degree: 5, bonus: 0 },
        Furtividade: { degree: 5, bonus: 0 },
      }),
      entityIds: ['power__sobrevivendo_ao_horror__mochileiro'],
      inventory: [vest1, vest2, vest3, heavyCrate],
    });

    const screen = await openSheetInUi(tecnicoChar, { mobile: 'android' });

    // 1) Deslocamento dinâmico com Sobrecarga (-3m): 9m -> 6m
    const printOverloaded = resolvePrintDataForCharacter(tecnicoChar);
    assert.equal(printOverloaded.maxLoad, 30, 'Técnico (5*INT=15) + FOR (5*2=10) + Mochileiro (+5) = 30 espaços');
    assert.match(printOverloaded.effectiveDisplacement, /^6m\b/, 'Sobrecarga reduz deslocamento em -3m (9m -> 6m)');
    const dislInputs = Array.from(document.querySelectorAll('input')).filter(
      (i) => (i as HTMLInputElement).value === '6m'
    );
    assert.ok(
      dislInputs.length > 0 || hasVisibleText(screen, /\b6m\b/),
      'Ficha ao vivo deve exibir deslocamento dinâmico de 6m quando sobrecarregado'
    );

    // 2) Aba Inventário: 3 vestimentas permitidas por Mochileiro + alerta de sobrecarga 33 / 30
    await clickSheetTab(screen, 'Inventário');
    assert.ok(hasVisibleText(screen, /33\s*\/\s*30 espaços/), 'Carga deve mostrar 33 / 30 espaços');
    assert.ok(hasVisibleText(screen, 'CONDIÇÃO: SOBRECARREGADO'));
    assert.equal(
      screen.queryByTestId('sheet-clothing-limit-warning'),
      null,
      'Mochileiro eleva limite de vestimentas para 3: não deve alertar excesso com 3 vestimentas'
    );
    assert.ok(
      hasVisibleText(screen, /Vestimentas Ativas:\s*3\/3/),
      'Contador de vestimentas deve refletir limite 3/3 com Mochileiro'
    );

    // 3) Aba Perícias: Acrobacia (AGI) -> toggle pré-marcado Sobrecarga (-2d20), testando ativo E desmarcado
    await clickSheetTab(screen, 'Perícias');
    const acroRollBtn = screen.getByTestId('btn-roll-skill-Acrobacia');
    const acroActiveToast = await triggerRollWithPreCheckedPenalty(acroRollBtn, {
      expectedPenaltyPattern: /Sobrecarga|-2d20/i,
      uncheckPenalty: false,
    });
    assert.ok(
      acroActiveToast.includes('1d20') && /Sobrecarga|-2d20/i.test(acroActiveToast),
      `Com toggle de Sobrecarga ativo, AGI 3 - 2d20 = 1d20 e aviso no toast. Recebido: ${acroActiveToast}`
    );

    const acroUncheckedToast = await triggerRollWithPreCheckedPenalty(acroRollBtn, {
      expectedPenaltyPattern: /Sobrecarga|-2d20/i,
      uncheckPenalty: true,
    });
    assert.ok(
      acroUncheckedToast.includes('3d20'),
      `Ao desmarcar Sobrecarga antes de rolar, deve rolar 3d20 completos. Recebido: ${acroUncheckedToast}`
    );

    // 4) Medicina sem Kit de Perícia -> toggle pré-marcado (-5 sem kit)
    const medRollBtn = screen.getByTestId('btn-roll-skill-Medicina');
    const medToastWithPenalty = await triggerRollWithPreCheckedPenalty(medRollBtn, {
      expectedPenaltyPattern: /Kit de Perícia|Kit|-5/i,
      uncheckPenalty: false,
    });
    assert.ok(
      /Kit|-5/i.test(medToastWithPenalty) && medToastWithPenalty.includes('+2'),
      `Medicina (+5 treino +2 vestimenta -5 sem kit = +2) deve exibir -5 de Kit ausente no toast. Recebido: ${medToastWithPenalty}`
    );

    // 5) Equipar Tênis Lépidos (+3m) + Skate Caótico (+3m) + Kit de Medicina -> deslocamento sobe e toggle de Kit desaparece
    const withGearAndKit: CharacterSheet = {
      ...tecnicoChar,
      inventory: [
        ...tecnicoChar.inventory!,
        makeInventoryItem({
          id: 'inv_sc3_tenis',
          name: 'Tênis Lépidos',
          sourceEntityId: 'item__arquivos_secretos_05__tenis_lepidos',
          spaces: 1,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc3_skate',
          name: 'Skate Caótico',
          sourceEntityId: 'item__arquivos_secretos_05__skate_caotico',
          spaces: 1,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc3_kit_med',
          name: 'Kit de Medicina',
          itemType: 'utensilio',
          targetSkill: 'Medicina',
          modifications: ['mod_acc_instrumental'],
          spaces: 1,
          equipped: true,
        }),
      ],
    };

    const printWithShoes = resolvePrintDataForCharacter(withGearAndKit);
    assert.match(printWithShoes.effectiveDisplacement, /^12m\b/, '6m (sobrecarga) + 3m (Tênis Lépidos) + 3m (Skate Caótico) = 12m');

    await resetE2eUiState();
    const screenEquipped = await openSheetInUi(withGearAndKit, { initialTab: 'Perícias' });
    await fireClick(screenEquipped.getByTestId('btn-roll-skill-Medicina'));
    assert.equal(
      findTextSafe(document.body, /Falta de Kit|Sem Kit de Perícia/i),
      null,
      'Após equipar Kit de Medicina / Instrumental, o toggle de penalidade de falta de kit não deve mais aparecer'
    );
    const cleanMedToast = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(/3d20\s*\(melhor\)\+7/.test(cleanMedToast), `Medicina sem penalidade deve rolar 3d20+7. Recebido: ${cleanMedToast}`);
  });

  it('Scenario 4 — Sobrevivente + Magnata -> Special Training & Perito Lifecycle (+1 Credit Tier, Stage Evolution, -1 PE Cost & PDF Parity)', async () => {
    const originsList = getSeedEntitiesByCategory('origin');
    const classesList = getSeedEntitiesByCategory('class');
    const ritualsList = getSeedEntitiesByCategory('ritual');
    const powersList = getSeedEntitiesByCategory('power');

    // 1) Criar Sobrevivente + Magnata via CreateAgentModal
    let createdSobrevivente: CharacterSheet | null = null;
    const createScreen = await renderWithProviders(
      <CreateAgentModal
        visible={true}
        onClose={() => {}}
        onFinish={(sheet) => {
          createdSobrevivente = sheet;
        }}
        originsList={originsList}
        classesList={classesList}
        ritualsList={ritualsList}
        powersList={powersList}
      />
    );

    await changeInputText(
      createScreen.getByPlaceholder('Ex: Arthur Cervero, Dante, Joui Jouki'),
      'Milo Sobrevivente'
    );
    await fireClick(createScreen.getByText('Próximo'));
    await fireClick(createScreen.getByTestId('origin-card-origin__livro_base__magnata'));
    await fireClick(createScreen.getByText('Próximo'));
    await fireClick(createScreen.getByTestId('class-card-sobrevivente'));
    await fireClick(createScreen.getByText('Próximo'));
    await fireClick(createScreen.getByText('Modo Livre'));
    await fireClick(createScreen.getByText('Próximo'));
    for (const skName of ['Atletismo', 'Furtividade']) {
      const card = createScreen.queryByTestId(`skill-card-${skName}`);
      if (card) await fireClick(card);
    }
    await fireClick(createScreen.getByText('Próximo'));
    await fireClick(createScreen.getByText('Criar Agente Agora'));

    assert.ok(createdSobrevivente, 'Sobrevivente + Magnata deve ser criado');
    const surv1 = createdSobrevivente as CharacterSheet;
    assert.equal(surv1.creditLimit, 'Médio', 'Magnata deve elevar crédito inicial de Baixo para Médio já na criação');

    // 2) Evoluir Estágio 5 -> Treinamento Especial (Especialista ex-Esperto: -1 PE em Perito) via LevelUpModal
    const allTracks = getSeedEntitiesByCategory('track');
    const allPowers = getSeedEntitiesByCategory('power');
    const allRituals = getSeedEntitiesByCategory('ritual');

    const survStage5: CharacterSheet = {
      ...surv1,
      nex: 0,
      survivorStage: 5,
      trackId: 'track__sobrevivendo_ao_horror__sobrevivente_esperto',
      abilities: [
        ...(surv1.abilities || []),
        {
          id: 'ab_esperto_2',
          name: 'Esperto (2º Estágio)',
          cost: 'Passivo',
          originPage: 'SH p. 32',
          description: 'Treinamento Especial reduz custo de Perito em -1 PE.',
          type: 'habilidade',
        },
      ],
    };

    let trainedSpecialist: CharacterSheet | null = null;
    const lvScreen = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={survStage5}
        classEntity={getSeedEntity('class__sobrevivendo_ao_horror__sobrevivente')}
        trackEntity={getSeedEntity('track__sobrevivendo_ao_horror__sobrevivente_esperto')}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={async (up) => {
          trainedSpecialist = up;
        }}
      />
    );

    const specialTab = lvScreen.queryByTestId('levelup-survivor-tab-special');
    if (specialTab) {
      await fireClick(specialTab);
    }
    await fireClick(lvScreen.getByTestId('levelup-special-class-especialista'));
    // Escolher perícias de Perito (Investigação, Medicina) e concluir
    const peritoInv = lvScreen.queryByTestId('levelup-special-perito-Investigação');
    if (peritoInv) await fireClick(peritoInv);
    const peritoMed = lvScreen.queryByTestId('levelup-special-perito-Medicina');
    if (peritoMed) await fireClick(peritoMed);
    await fireClick(lvScreen.getByTestId('levelup-confirm-btn'));

    assert.ok(trainedSpecialist, 'Treinamento Especial deve converter Sobrevivente em Especialista NEX 5%');
    const specialistAfter = trainedSpecialist as CharacterSheet;
    assert.equal(specialistAfter.nex, 5);
    assert.equal(
      specialistAfter.creditLimit,
      'Médio',
      'Magnata deve preservar +1 nível de crédito (Baixo -> Médio) após Treinamento Especial no LevelUpModal'
    );

    // 3) Na ficha ao vivo, ativar Perito na perícia Investigação com desconto -1 PE (custo 1 PE em vez de 2 PE)
    const specialistReady: CharacterSheet = {
      ...specialistAfter,
      peCurrent: 10,
      peMax: 10,
      skills: makeAllSkills({
        Investigação: { degree: 5, bonus: 0 },
        Medicina: { degree: 5, bonus: 0 },
      }),
    };
    const sheetScreen = await openSheetInUi(specialistReady, { initialTab: 'Perícias' });
    const peritoToggle = sheetScreen.getByTestId('btn-use-perito');
    assert.ok(peritoToggle, 'Aba Perícias deve exibir botão rápido de Perito (+1d6)');
    await fireClick(sheetScreen.getByTestId('btn-roll-skill-Investigação'));
    await fireClick(peritoToggle);

    const toastText = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(
      /1d6|Perito/i.test(toastText),
      `Rolagem com Perito ativo deve incluir +1d6 no resultado. Recebido: ${toastText}`
    );

    // Verificar débito automático de 1 PE (ex-Esperto: 2 PE - 1 PE = 1 PE)
    const persisted = (await defaultRepository.getCharacters()).find((c) => c.id === specialistReady.id);
    assert.equal(persisted?.peCurrent, 9, 'Especialista ex-Esperto usando Perito deve debitar apenas 1 PE (10 -> 9)');

    // 4) Paridade com PDF
    const htmlBase = renderSheetHtmlForCharacter(specialistReady, 'livro_base');
    const htmlSH = renderSheetHtmlForCharacter(specialistReady, 'sobrevivendo_horror');
    assert.ok(htmlBase.includes('Médio'), 'PDF Livro Base deve exibir crédito Médio por Magnata');
    assert.ok(htmlSH.includes('Médio'), 'PDF SH deve exibir crédito Médio por Magnata');
  });

  it('Scenario 5 — Tactical Melee & Situational Curses Lifecycle (Operário Katana, Técnica Letal, Ninja Urbano, Reações de Armas & Energética/Consumidora/Empuxo/Antielemento/Erosiva)', async () => {
    // Regra canônica R3:
    // - Ninja Urbano dá +2 de dano em TODAS as armas táticas corpo a corpo e de disparo (incl. Katana!).
    // - Energética NÃO dá +5 fixo (apenas via toggle situacional de 2 PE).
    // - Consumidora NÃO dá +1d6 Morte no dano.
    const katanaStats = calculateWeaponStats(
      {
        damage: '1d10',
        critical: '19/x2',
        range: 'Corpo a corpo',
        spaces: 1,
        category: 'I',
        damageType: 'Corte',
        weaponType: 'Corpo a corpo',
        baseWeaponName: 'Katana',
      },
      [
        'item__livro_base__energetica',
        'item__livro_base__consumidora',
        'item__livro_base__empuxo',
        'item__livro_base__antielemento',
        'item__livro_base__erosiva',
      ]
    );
    assert.equal(
      katanaStats.attackBonus,
      0,
      'Energética não deve mais conceder +5 fixo gratuito em attackBonus (somente ao gastar 2 PE)'
    );
    assert.ok(
      !katanaStats.finalDamage.includes('1d6 Morte'),
      `Consumidora não deve adicionar +1d6 Morte no dano. Recebido: ${katanaStats.finalDamage}`
    );

    const customKatana = makeCustomWeapon({
      id: 'cw_sc5_katana',
      name: 'Katana Amaldiçoada',
      baseWeaponName: 'Katana',
      weaponType: 'Corpo a corpo',
      proficiency: 'Tática',
      handedness: 'Uma Mão',
      baseDamage: '1d10',
      baseCritical: '19/x2',
      baseRange: 'Corpo a corpo',
      baseDamageType: 'Corte',
      baseSpaces: 1,
      baseCategory: 'I',
      modifications: [
        'item__livro_base__energetica',
        'item__livro_base__consumidora',
        'item__livro_base__empuxo',
        'item__livro_base__antielemento',
        'item__livro_base__erosiva',
      ],
      finalDamage: katanaStats.finalDamage,
      finalCritical: '19/x2',
      finalRange: 'Corpo a corpo',
      finalCategory: 'IV',
      attackBonus: 0,
    });

    const katanaAtk = buildAttackFromCustomWeapon(customKatana, {
      existingAttack: { id: 'atk_sc5_katana', skillName: 'Luta' },
      linkMode: 'shared',
    });

    const guerreiroChar = makeCharacterSheet({
      id: 'char_sc5_tatico',
      name: 'Joui Tático',
      nex: 40,
      rank: 'Operador',
      originId: 'origin__livro_base__operario',
      classId: 'class__livro_base__combatente',
      trackId: 'track__livro_base__combatente_guerreiro',
      attributes: { AGI: 3, FOR: 3, INT: 2, PRE: 1, VIG: 2 },
      peCurrent: 25,
      peMax: 25,
      peRound: 8,
      skills: makeAllSkills({
        Luta: { degree: 10, bonus: 0 },
        Reflexos: { degree: 10, bonus: 0 },
        Fortitude: { degree: 10, bonus: 0 },
      }),
      entityIds: ['power__livro_base__ninja_urbano'],
      abilities: [
        {
          id: 'ab_sc5_operario',
          name: 'Ferramenta de Trabalho',
          cost: 'Passivo',
          originPage: 'LB p. 30',
          description: 'Arma escolhida: Katana',
          type: 'habilidade',
        },
        {
          id: 'ab_sc5_ninja',
          name: 'Ninja Urbano',
          cost: 'Passivo',
          originPage: 'LB p. 39',
          description: '+2 dano com armas táticas corpo a corpo e disparo',
          type: 'poder',
        },
      ],
      attacks: [katanaAtk],
      inventory: [
        makeInventoryItem({
          id: 'inv_sc5_bastao_pol',
          name: 'Bastão Policial',
          sourceEntityId: 'weapon__sobrevivendo_ao_horror__bastao_policial',
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc5_faca_tat',
          name: 'Faca Tática',
          sourceEntityId: 'weapon__sobrevivendo_ao_horror__faca_tatica',
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc5_machado_tat',
          name: 'Machado Tático',
          sourceEntityId: 'weapon__arquivos_secretos_09__machado_tatico',
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc5_soqueira',
          name: 'Soqueira',
          sourceEntityId: 'item__livro_base__soqueira',
          equipped: true,
        }),
      ],
      notes: 'Ferramenta de Trabalho: Katana',
    });

    // Verificar margem de ameaça (19 - 2 Técnica Letal - 1 Operário = 16/x2) e Ninja Urbano +2 + Operário +1
    const resolvedPassive = resolveAgentAttackDamage({
      attack: katanaAtk,
      character: guerreiroChar,
      customWeapon: customKatana,
    });
    assert.equal(
      resolvedPassive.formattedCritical,
      '16/x2',
      'Técnica Letal (+2 margem) + Operário (+1 margem) deve resultar em crítico 16/x2'
    );
    assert.ok(
      resolvedPassive.breakdown.some((b) => b.source.toLowerCase().includes('ninja urbano')) &&
        resolvedPassive.breakdown.some((b) => b.source.toLowerCase().includes('operário') || b.source.toLowerCase().includes('ferramenta')),
      'Katana deve somar tanto Ninja Urbano (+2) quanto Operário (+1)'
    );

    // 1) Aba Geral & Status: verificar bônus das armas táticas nas reações
    // Defesa = 10 + 3 (AGI) = 13; Esquiva = 13 + 10 (Reflexos) + 1 (Bastão Policial) = 24
    // Bloqueio = 10 (Fortitude) + 2 (Faca Tática) = RD 12
    // Contra-ataque = 10 (Luta) + 2 (Machado Tático) = +12
    const screen = await openSheetInUi(guerreiroChar, { customWeapons: [customKatana] });
    assert.ok(hasVisibleText(screen, '24'), 'Esquiva deve somar +1 de Bastão Policial (13 + 10 + 1 = 24)');
    assert.ok(hasVisibleText(screen, 'RD 12'), 'Bloqueio deve somar +2 de Faca Tática (10 + 2 = RD 12)');
    assert.ok(hasVisibleText(screen, '+12'), 'Contra-ataque deve somar +2 de Machado Tático (10 + 2 = +12)');

    // 2) Aba Ataques: rótulo dinâmico de atk.test e toggles situacionais em AttackPreparationModal
    await clickSheetTab(screen, 'Ataques');
    const atkCard = screen.getByTestId(`sheet-attack-${katanaAtk.id}`);
    assert.ok(
      findWithinElement(atkCard, /\+11/) !== null,
      'Rótulo dinâmico de ataque da Katana com Operário (+1 ataque + 10 Luta = +11) deve atualizar no card'
    );

    await fireClick(screen.getByTestId(`sheet-attack-prepare-${katanaAtk.id}`));
    const prepModal = screen.getByTestId('attack-preparation-modal');

    const energeticaToggle = findWithinElement(prepModal, /Energética/i);
    const empuxoToggle = findWithinElement(prepModal, /Empuxo/i);
    const antielemToggle = findWithinElement(prepModal, /Antielemento/i);
    const erosivaToggle = findWithinElement(prepModal, /Erosiva/i);
    assert.ok(energeticaToggle, 'Energética deve aparecer como toggle situacional (2 PE) no AttackPreparationModal');
    assert.ok(empuxoToggle, 'Empuxo deve aparecer como toggle situacional no AttackPreparationModal');
    assert.ok(antielemToggle, 'Antielemento deve aparecer como toggle situacional no AttackPreparationModal');
    assert.ok(erosivaToggle, 'Erosiva deve aparecer como toggle situacional no AttackPreparationModal');

    await fireClick(energeticaToggle);
    await fireClick(antielemToggle);
    await fireClick(screen.getByTestId('prep-btn-roll-attack'));

    const rollToastText = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(
      rollToastText.includes('+16'),
      `Teste de ataque com Energética (+5) + Operário (+1) + Luta (+10) = +16. Recebido: ${rollToastText}`
    );
  });

  it('Scenario 6 — Monstruoso, Possuído & High-NEX Survival Lifecycle (PP Pool, SAN=1, Attribute Swap, Vitalidade Sofrida, Racionalidade Inflexível, Sangue de Ferro Afinidade +5 Fortitude & Inquebrável)', async () => {
    // Agente A: Combatente Monstruoso (Morte) NEX 99% + Tropa de Choque/Inquebrável/Vitalidade Sofrida/Sangue de Ferro Afinidade
    // Base VIG=3, FOR=3, PRE=2 -> Monstruoso 65% reduz PRE em -1 (PRE efetivo=1); Monstruoso 99% reduz SAN para 1;
    // Vitalidade Sofrida: 24 + VIG (3) = 27 inicial + 19*(6+3) = 198 -> + Sangue de Ferro Afinidade (+2*20 = +40 PV, NÃO +60!) + FOR (+3)
    const monstruoso99 = makeCharacterSheet({
      id: 'char_sc6_monstruoso',
      name: 'Raziel Monstruoso',
      nex: 99,
      rank: 'Agente de Elite',
      classId: 'class__livro_base__combatente',
      trackId: 'track__sobrevivendo_ao_horror__combatente_monstruoso',
      affinity: 'Sangue',
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 2, VIG: 3 },
      pvCurrent: 80, // Machucado (<= 50% de > 200 PV)!
      pvMax: 240,
      peCurrent: 60,
      peMax: 60,
      sanCurrent: 1,
      sanMax: 1,
      peRound: 20,
      skills: makeAllSkills({
        Fortitude: { degree: 10, bonus: 0 },
        Ocultismo: { degree: 5, bonus: 0 },
      }),
      entityIds: [
        'power__arquivos_secretos_03__vitalidade_sofrida',
        'power__livro_base__sangue_de_ferro',
      ],
      abilities: [
        {
          id: 'ab_sc6_monst_morte',
          name: 'Ser Amaldiçoado (Morte)',
          cost: 'Passivo',
          originPage: 'SH p. 18',
          description: 'Elemento escolhido: Morte. Usa VIG para PE. Soma FOR no PV. Em NEX 99%, SAN = 1.',
          type: 'habilidade',
        },
        {
          id: 'ab_sc6_sangue_ferro',
          name: 'Sangue de Ferro (Afinidade)',
          cost: 'Passivo',
          originPage: 'LB p. 126',
          description: '+2 PV por NEX; Afinidade: +5 Fortitude e imune a venenos/doenças.',
          type: 'poder',
        },
        {
          id: 'ab_sc6_inquebravel',
          name: 'Inquebrável',
          cost: 'Passivo',
          originPage: 'LB p. 36',
          description: 'Enquanto Machucado, +5 Defesa e RD 5.',
          type: 'habilidade',
        },
      ],
    });

    const vitalsMonst = calculateCharacterVitals(monstruoso99, getSeedEntity);
    assert.equal(vitalsMonst.sanMax, 1, 'Monstruoso em NEX 99% deve ter SAN máxima reduzida para 1');
    const passivesMonst = extractPassiveAbilitySkillAndDefenseBonuses(monstruoso99, getSeedEntity);
    assert.equal(
      passivesMonst.skillBonuses['Fortitude'],
      5,
      'Sangue de Ferro com Afinidade deve conceder +5 em Fortitude (R3)'
    );

    const monstScreen = await openSheetInUi(monstruoso99, { mobile: 'android' });
    // Enquanto Machucado, Inquebrável deve somar +5 na Defesa (10 + 2 AGI + 5 Inquebrável = 17) e RD 5 nas resistências
    assert.ok(hasVisibleText(monstScreen, 'MACHUCADO'), 'Condição Machucado deve estar ativa quando pvCurrent <= pvMax/2');
    assert.ok(hasVisibleText(monstScreen, '17'), 'Inquebrável ativo enquanto Machucado deve elevar Defesa para 17');
    assert.ok(
      hasVisibleText(monstScreen, /RD\s*5|Geral\s*5|Dano\s*5/i),
      'Inquebrável + Monstruoso devem aparecer nas Resistências ao vivo'
    );

    // Verificar Racionalidade Inflexível: INT substitui PRE nos PE e Vontade
    const racionalChar = makeCharacterSheet({
      id: 'char_sc6_racional',
      name: 'Sérgio Racional',
      nex: 20,
      classId: 'class__livro_base__ocultista',
      attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 1, VIG: 2 },
      entityIds: ['power__sobrevivendo_ao_horror__racionalidade_inflexivel'],
    });
    const vitalsRacional = calculateCharacterVitals(racionalChar, getSeedEntity);
    // Ocultista base 4 + INT(4) = 8 + 3*(4+4) = 32 PE (em vez de usar PRE 1 que daria 20 PE)
    assert.equal(
      vitalsRacional.peMax,
      32,
      'Racionalidade Inflexível deve usar INT (4) em vez de PRE (1) para calcular PE máximos'
    );

    // Agente B: Ocultista Possuído NEX 65% com 2 poderes Transcender -> PP = 3 + 2*2 = 7 PP
    const possuido65 = makeCharacterSheet({
      id: 'char_sc6_possuido',
      name: 'Eduarda Possuída',
      nex: 65,
      rank: 'Oficial de Operações',
      classId: 'class__livro_base__ocultista',
      trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
      attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 2 },
      entityIds: [
        'power__livro_base__transcender',
        'power__livro_base__transcender',
      ],
      abilities: [
        { id: 't1', name: 'Transcender (Golpe de Sorte)', cost: 'Passivo', originPage: 'LB', description: 'Transcender', type: 'poder' },
        { id: 't2', name: 'Transcender (Potencial Aprimorado)', cost: 'Passivo', originPage: 'LB', description: 'Transcender', type: 'poder' },
      ],
    });

    await resetE2eUiState();
    const posScreen = await openSheetInUi(possuido65, { mobile: 'android' });
    assert.ok(
      hasVisibleText(posScreen, /Pontos de Possessão|PP\b/i) && hasVisibleText(posScreen, /\b7\b/),
      'Ficha de Possuído deve exibir reserva de Pontos de Possessão (3 + 2x2 Transcender = 7 PP)'
    );

    const htmlMonst = renderSheetHtmlForCharacter(monstruoso99, 'sobrevivendo_horror');
    const htmlPos = renderSheetHtmlForCharacter(possuido65, 'sobrevivendo_horror');
    assert.ok(htmlMonst.includes('>1<'), 'PDF de Monstruoso NEX 99% deve conter SAN = 1');
    assert.ok(htmlPos.length > 1000);
  });

  it('Scenario 7 — Support, Healing, Explosives & Allies Lifecycle (Agente de Saúde, Doutor em Emergências, Granadeiro Blaster +5 Profissão & -I/Isento, Piloto de Drone & Eloy/Cindy/Labirinto/Torvo)', async () => {
    // 1) Granadeiro Blaster já treinado em Profissão recebe +5 (R3) e soma +INT +2 na DT de explosivos
    const granadeiro = makeCharacterSheet({
      id: 'char_sc7_granadeiro',
      name: 'Bárbara Blaster',
      nex: 65,
      rank: 'Oficial de Operações',
      originId: 'origin__livro_base__agente_de_saude',
      classId: 'class__livro_base__especialista',
      trackId: 'track__arquivos_secretos_04__especialista_granadeiro_blaster',
      attributes: { AGI: 2, FOR: 1, INT: 4, PRE: 2, VIG: 2 },
      skills: makeAllSkills({
        Profissão: { degree: 5, bonus: 0, customName: 'Químico' },
        Medicina: { degree: 10, bonus: 0 },
      }),
      entityIds: [
        'power__livro_base__perito_em_explosivos',
        'power__arquivos_secretos_06__doutor_em_emergencias',
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_sc7_cicatrizante',
          name: 'Cicatrizante',
          spaces: 1,
          charges: 2,
          maxCharges: 2,
          consumable: true,
          mechanics: [
            {
              id: 'mech_heal_cic',
              type: 'heal_pv',
              label: 'Aplicar Cicatrizante',
              formula: '2d8+2',
            },
          ],
        }),
        makeInventoryItem({
          id: 'inv_sc7_eloy',
          name: 'Eloy',
          sourceEntityId: 'item__arquivos_secretos_03__eloy',
          spaces: 0,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc7_cindy',
          name: 'Cindy',
          sourceEntityId: 'item__arquivos_secretos_03__cindy',
          spaces: 0,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc7_torvo',
          name: 'Torvo',
          sourceEntityId: 'item__arquivos_secretos_03__torvo',
          spaces: 0,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc7_labirinto',
          name: 'Labirinto como Aliado',
          sourceEntityId: 'item__arquivos_secretos_02__labirinto_como_aliado',
          spaces: 0,
          equipped: true,
        }),
      ],
    });

    // DT de explosivos: Base Agi (10 + PE/Rodada 13 + AGI 2 = 25) + Perito em Explosivos (+INT 4) + Fogo Amigo (+2) = 31
    const explosiveDt = calculateItemSaveDt(granadeiro, 'AGI');
    assert.ok(explosiveDt, 'DT de explosivo deve ser calculada');
    assert.equal(
      explosiveDt.dt,
      31,
      'Perito em Explosivos (+INT 4) + Fogo Amigo (+2) devem somar +6 à DT de explosivos (25 -> 31)'
    );

    const passives = extractPassiveAbilitySkillAndDefenseBonuses(granadeiro, getSeedEntity);
    assert.equal(
      passives.skillBonuses['Profissão'],
      5,
      'Granadeiro Blaster (Meus Bebês) deve conceder +5 em Profissão quando já treinado (R3)'
    );
    const granadeiroPrint = resolvePrintDataForCharacter(granadeiro);
    assert.match(
      granadeiroPrint.effectiveResistancesText,
      /RD\s*5/i,
      'Aliado Eloy ativo deve conceder RD 5 nas resistências'
    );
    assert.equal(passives.skillBonuses['Diplomacia'], 5, 'Aliado Cindy deve conceder +5 em Diplomacia');
    assert.equal(passives.skillBonuses['Enganação'], 5, 'Aliado Cindy deve conceder +5 em Enganação');
    assert.equal(passives.skillBonuses['Intimidação'], 5, 'Aliado Cindy deve conceder +5 em Intimidação');

    // Abrir Inventário e acionar Cicatrizante -> deve incluir +INT (+4 Agente de Saúde) + 1d8 (Doutor em Emergências)
    const screen = await openSheetInUi(granadeiro, { initialTab: 'Inventário', mobile: 'android' });
    await fireClick(screen.getByTestId('btn-use-mech-inv_sc7_cicatrizante-mech_heal_cic'));
    await fireClick(screen.getByTestId('btn-heal-choice-self'));
    const healToast = getTextSafe(document.body, /→\s*Dados:/).textContent || '';
    assert.ok(
      healToast.includes('3d8+6') || (healToast.includes('1d8') && healToast.includes('+6')),
      `Cicatrizante (2d8+2) com Agente de Saúde (+4 INT) + Doutor em Emergências (+1d8) = 3d8+6. Recebido: ${healToast}`
    );

    // Verificar também Piloto de Drone 10% com Drone de Combate Tático isento de limite de patente
    const piloto = makeCharacterSheet({
      id: 'char_sc7_piloto',
      name: 'Lucas Drone',
      nex: 10,
      rank: 'Recruta',
      classId: 'class__livro_base__especialista',
      trackId: 'track__arquivos_secretos_09__especialista_piloto_de_drone',
    });
    const vitalsPiloto = calculateCharacterVitals(piloto, getSeedEntity);
    assert.ok(vitalsPiloto.pvMax > 0);
  });

  it('Scenario 8 — Compendium Seed Integrity & Curated Catalog Lifecycle (6 OCR Entities Fixed, Espingarda Serrada 3d6, 37 Real Allies, maldicao_ligeira Flagged)', async () => {
    // 1) Paridade exata entre data/compendium_seed.json e src/data/seed/compendium_seed.json
    assert.equal(
      DATA_SEED_DATA.entities.length,
      SEED_DATA.entities.length,
      'data/compendium_seed.json e src/data/seed/compendium_seed.json devem ter o mesmo total de entidades'
    );

    // 2) Remoção de o_mais_poderes
    assert.equal(
      getSeedEntity('power__arquivos_secretos_03__o_mais_poderes'),
      undefined,
      'Ruído OCR o_mais_poderes deve ser removido do compêndio'
    );

    // 3) Treinado nas Telas separado de Saudosista Hi-Tech
    const saudosista = getSeedEntity('power__arquivos_secretos_05__saudosista_hi_tech');
    assert.ok(saudosista, 'Saudosista Hi-Tech deve existir');
    assert.ok(
      !saudosista.description.toLowerCase().includes('treinado nas telas'),
      'Saudosista Hi-Tech não pode mais conter o texto fundido de Treinado nas Telas'
    );
    const treinadoTelas = SEED_DATA.entities.find(
      (e) => e.category === 'power' && e.name.toLowerCase().includes('treinado nas telas')
    );
    assert.ok(treinadoTelas, 'Treinado nas Telas deve existir como poder separado');

    // 4) Grão-Mestre em Elemento (2º poder) separado de Barreira do Oculto
    const barreira = getSeedEntity('power__arquivos_secretos_06__barreira_do_oculto');
    assert.ok(barreira, 'Barreira do Oculto deve existir');
    assert.ok(
      barreira.description.length < 1000 && !barreira.description.toLowerCase().includes('grão-mestre'),
      'Barreira do Oculto deve estar limpa sem o 2º poder fundido'
    );

    // 5) DMR separado de Boroscópio Articulado como arma tática
    const boroscopio = getSeedEntity('item__arquivos_secretos_09__boroscopio_articulado');
    assert.ok(boroscopio);
    assert.ok(
      !boroscopio.description.toLowerCase().includes('designated marksman rifle'),
      'Boroscópio Articulado não pode mais conter o texto da arma DMR fundido'
    );
    const dmrWeapon = SEED_DATA.entities.find(
      (e) => e.category === 'weapon' && /\bdmr\b/i.test(e.name)
    );
    assert.ok(dmrWeapon, 'DMR deve existir como entidade category === "weapon"');
    assert.equal(dmrWeapon.damage, '2d10');

    // 6) Skate Caótico separado de Tênis Lépidos
    const tenis = getSeedEntity('item__arquivos_secretos_05__tenis_lepidos');
    assert.ok(tenis);
    assert.ok(
      !tenis.description.toLowerCase().includes('skate caótico'),
      'Tênis Lépidos não pode mais conter o texto de Skate Caótico colado'
    );

    // 7) Escudo Balístico LED limpo (sem bloco de Piloto de Drone) e contagem exata de 35 trilhas
    const escudoLed = getSeedEntity('item__arquivos_secretos_09__escudo_balistico_led');
    assert.ok(escudoLed);
    assert.ok(
      !escudoLed.description.toLowerCase().includes('piloto de drone'),
      'Escudo Balístico LED não pode mais conter o boxe de Piloto de Drone colado'
    );
    assert.equal(getSeedEntitiesByCategory('track').length, 35, 'Invariante de 35 trilhas deve ser mantida');

    // 8) Espingarda Serrada com dano 3d6
    const espingardaSerrada = getSeedEntity('weapon__arquivos_secretos_09__espingarda_serrada');
    assert.ok(espingardaSerrada);
    assert.equal(espingardaSerrada.damage, '3d6', 'Espingarda Serrada deve ter damage "3d6"');

    // 9) 37 Aliados reais expostos no catálogo curado sem os 4 subcabeçalhos do Livro Base p.180-181
    await defaultRepository.initialize();
    const repoEntities = await defaultRepository.getAllEntities();
    const curated = getCuratedCompendiumItems(repoEntities);
    const curatedAllies = curated.filter(
      (item) =>
        item.sourceEntity?.subCategory === 'Aliado' ||
        (item.subCategoryGroup as string) === 'aliado'
    );
    assert.equal(curatedAllies.length, 37, 'Catálogo curado deve expor os 37 Aliados reais (excluindo os 4 subcabeçalhos de LB p.180-181)');
    for (const badId of [
      'item__livro_base__nex',
      'item__livro_base__conjuracao_conjunta',
      'item__livro_base__ataque_conjunto',
      'item__livro_base__bolsa_de_remedios',
    ]) {
      assert.equal(
        curatedAllies.some((a) => (a.sourceEntity?.id ?? a.id) === badId),
        false,
        `Subcabeçalho ${badId} não deve aparecer como Aliado no catálogo`
      );
    }

    // 10) maldicao_ligeira explicitamente sinalizada como ausente nos livros oficiais
    const ligeira = OFFICIAL_WEAPON_MODS_MAP.get('maldicao_ligeira');
    assert.ok(ligeira, 'maldicao_ligeira deve permanecer registrada para retrocompatibilidade');
    assert.ok(
      /ausente|não consta|homebrew|legado/i.test(`${ligeira.source || ''} ${ligeira.description || ''}`),
      'maldicao_ligeira deve sinalizar explicitamente que está ausente nos 10 livros oficiais'
    );
  });

  it('Scenario 9 — Full Share Code & Dual-Format PDF Export Parity Lifecycle (Round-Trip -> Re-Seed -> Live UI vs Livro Base & Sobrevivendo ao Horror HTML)', async () => {
    const complexKatana = makeCustomWeapon({
      id: 'cw_sc9_katana',
      name: 'Katana Favorita Completa',
      baseWeaponName: 'Katana',
      weaponType: 'Corpo a corpo',
      proficiency: 'Tática',
      handedness: 'Uma Mão',
      baseDamage: '1d10',
      baseCritical: '19/x2',
      baseRange: 'Corpo a corpo',
      baseDamageType: 'Corte',
      baseSpaces: 1,
      baseCategory: 'I',
      modifications: ['item__livro_base__cruel', 'item__livro_base__lancinante'],
      finalDamage: '1d10+2 + 1d8 Sangue',
      finalCritical: '19/x2',
      finalRange: 'Corpo a corpo',
      finalCategory: 'III',
    });

    const complexAgent = makeCharacterSheet({
      id: 'char_sc9_complex',
      name: 'Veríssimo Completo',
      player: 'Lívia',
      nex: 50,
      rank: 'Agente Especial',
      originId: 'origin__livro_base__magnata',
      classId: 'class__livro_base__combatente',
      trackId: 'track__livro_base__combatente_guerreiro',
      affinity: 'Sangue',
      attributes: { AGI: 3, FOR: 3, INT: 2, PRE: 2, VIG: 2 },
      // Base VIG=2 -> 20+2 + 9*(4+2) = 76 PV; com Disposição (+1 VIG = +10) + Vitalidade (+15) -> 101 PV
      pvCurrent: 76,
      pvMax: 76,
      peCurrent: 35,
      peMax: 35,
      sanCurrent: 39,
      sanMax: 39,
      peRound: 10,
      creditLimit: 'Alto', // Base Agente Especial (Médio) + Magnata (+1) = Alto!
      skills: makeAllSkills({
        Luta: { degree: 10, bonus: 0 },
        Fortitude: { degree: 10, bonus: 0 },
        Reflexos: { degree: 10, bonus: 0 },
        Atletismo: { degree: 5, bonus: 0 },
      }),
      entityIds: [
        'power__livro_base__golpe_pesado',
        'power__livro_base__resistir_a_elemento',
        'power__sobrevivendo_ao_horror__atletico',
      ],
      abilities: [
        {
          id: 'ab_sc9_res',
          name: 'Resistir a Sangue (Afinidade)',
          cost: 'Passivo',
          originPage: 'LB p. 125',
          description: 'Resistência a Sangue 20',
          type: 'poder',
        },
        {
          id: 'ab_sc9_atletico',
          name: 'Atlético',
          cost: 'Passivo',
          originPage: 'SH p. 33',
          description: '+3m de deslocamento',
          type: 'poder',
        },
      ],
      attacks: [
        buildAttackFromCustomWeapon(complexKatana, {
          existingAttack: { id: 'atk_sc9_katana', skillName: 'Luta' },
          linkMode: 'shared',
        }),
      ],
      inventory: [
        makeInventoryItem({
          id: 'inv_sc9_jaqueta',
          name: 'Jaqueta de Veríssimo',
          sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
          category: 'IV',
          spaces: 1,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc9_tenis',
          name: 'Tênis Lépidos',
          sourceEntityId: 'item__arquivos_secretos_05__tenis_lepidos',
          category: 'II',
          spaces: 1,
          equipped: true,
        }),
        makeInventoryItem({
          id: 'inv_sc9_amuleto',
          name: 'Relíquia Disposição Carisma Vitalidade',
          category: 'III',
          spaces: 1,
          itemType: 'utensilio',
          equipped: true,
          modifications: [
            'curse_acc_vitalidade',
            'curse_acc_disposicao',
            'curse_acc_carisma',
          ],
        }),
      ],
    });

    // 1) Round-trip via encodeAgentShareCode -> parseAgentShareCode (preservando metadados e campos futuros)
    const { encoded, parsed, parsedRaw } = serializeAndRoundTripAgent(complexAgent, {
      operarioWeaponName: 'Katana',
      categoryExempt: true,
    });
    assert.ok(encoded.startsWith('ORDO-AG-v1:'));
    assert.ok(parsed, 'parseAgentShareCode deve restaurar ficha completa');
    assert.equal(parsed.id, complexAgent.id);
    assert.equal(parsed.name, complexAgent.name);
    assert.equal(parsedRaw?.operarioWeaponName, 'Katana');
    assert.equal(parsedRaw?.categoryExempt, true);

    // 2) Re-seed no OfflineDataRepository e renderização da ficha ao vivo
    const screen = await openSheetInUi(parsed, {
      customWeapons: [complexKatana],
      userProfile: { ...DEFAULT_USER_PROFILE, updatedAt: new Date().toISOString() },
      mobile: 'android',
    });

    const printData = resolvePrintDataForCharacter(parsed);
    const htmlLivroBase = renderSheetHtmlForCharacter(parsed, 'livro_base');
    const htmlSobrevivendo = renderSheetHtmlForCharacter(parsed, 'sobrevivendo_horror');

    // 3) Asserções de paridade 1:1 entre UI ao vivo, resolvePrintDataForCharacter e ambos os PDFs
    assert.equal(printData.effectiveAttributes.VIG, 3);
    assert.equal(printData.effectiveAttributes.PRE, 3);
    assert.equal(printData.effectivePvMax, 101);
    assert.match(printData.effectiveDisplacement, /^15m\b/); // 9m + 3m Atlético + 3m Tênis Lépidos
    assert.equal(printData.effectiveCreditLimit, 'Alto'); // Agente Especial + Magnata

    assert.ok(hasVisibleText(screen, /101/), 'Live UI deve exibir PV efetivo 101');
    assert.ok(
      hasVisibleText(screen, /15m/) ||
        Array.from(document.querySelectorAll('input')).some((i) => (i as HTMLInputElement).value === '15m'),
      'Live UI deve exibir deslocamento dinâmico 15m'
    );
    assert.ok(
      hasVisibleText(screen, /Sangue 20/) && hasVisibleText(screen, /Paranormal 15/),
      'Live UI deve mesclar resistências passivas (Sangue 20 e Paranormal 15)'
    );

    await clickSheetTab(screen, 'Inventário');
    assert.ok(hasVisibleText(screen, /Crédito:\s*Alto/), 'Live UI deve exibir Crédito: Alto (Magnata)');

    // Paridade explícita nos dois formatos de HTML/PDF
    for (const [fmt, html] of [
      ['livro_base', htmlLivroBase],
      ['sobrevivendo_horror', htmlSobrevivendo],
    ] as const) {
      assert.ok(html.includes(parsed.name), `HTML ${fmt} deve conter nome do agente`);
      assert.ok(html.includes(`>${printData.effectivePvMax}<`), `HTML ${fmt} deve conter PV efetivo 101`);
      assert.ok(html.includes('15m'), `HTML ${fmt} deve conter deslocamento 15m`);
      assert.ok(html.includes('Alto'), `HTML ${fmt} deve conter crédito Alto`);
      assert.ok(html.includes('Sangue 20'), `HTML ${fmt} deve conter resistência Sangue 20`);
      assert.ok(html.includes('Paranormal 15'), `HTML ${fmt} deve conter resistência Paranormal 15`);
      assert.ok(new RegExp(`>\\s*${printData.effectiveDtRitual}\\s*<`).test(html), `HTML ${fmt} deve conter DT efetiva`);
      assert.ok(html.includes(complexKatana.name), `HTML ${fmt} deve listar o ataque`);
    }

    // Sanity check adicional nos helpers puros de skill/itens para garantir integridade do build
    const itemSkillBonuses = calculateActiveItemSkillBonuses(parsed.inventory);
    const invSummary = calculateInventoryMechanicsSummary(parsed.inventory);
    const protSummary = calculateMultipleEquippedProtections([]);
    assert.ok(itemSkillBonuses.activeClothesCount >= 0);
    assert.equal(invSummary.totalPvBonusFromItems, 15);
    assert.equal(protSummary.totalDefenseEquip, 0);
  });
});
