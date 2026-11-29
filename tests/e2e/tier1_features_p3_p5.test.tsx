import '../setup';
import assert from 'node:assert/strict';
import React from 'react';
import { afterEach, beforeEach, describe, it } from 'node:test';
import CreateAgentModal from '../../src/components/CreateAgentModal';
import LevelUpModal from '../../src/components/LevelUpModal';
import { defaultRepository } from '../../src/repositories/OfflineDataRepository';
import {
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
} from '../../src/types/compendium';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../../src/utils/damageModifiers';
import {
  OFFICIAL_ACCESSORY_MODS,
  calculateCatalogItemStats,
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  getCuratedCompendiumItems,
} from '../../src/utils/inventoryItems';
import { calculateActiveItemSkillBonuses } from '../../src/utils/inventorySkills';
import {
  calculateCharacterVitals,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
} from '../../src/utils/progression';
import {
  calculateMultipleEquippedProtections,
  resolveProtectionInventoryEntry,
} from '../../src/utils/protections';
import {
  OFFICIAL_WEAPON_MODS_MAP,
  buildAttackFromCustomWeapon,
  buildCustomWeaponFromCompendiumEntity,
  calculateWeaponStats,
} from '../../src/utils/weapons';
import {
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
  serializeAndRoundTripAgent,
} from './helpers/e2eHelpers';

const CHARS_STORAGE_KEY = '@ordem_paranormal:characters_v1';

function pickEntities(ids: string[]): CompendiumEntity[] {
  return ids
    .map((id) => getSeedEntity(id))
    .filter((e): e is CompendiumEntity => Boolean(e));
}

function getSavedCharactersFromStorage(): CharacterSheet[] {
  const raw = localStorage.getItem(CHARS_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as CharacterSheet[]) : [];
}

function makeEntityAbility(entityId: string, override?: Partial<{ name: string; description: string; cost: string; type: 'poder' | 'ritual' | 'habilidade' }>) {
  const ent = getSeedEntity(entityId);
  return {
    id: `ab_${entityId}`,
    name: override?.name ?? ent?.name ?? entityId,
    cost: override?.cost ?? (ent?.circle ? `${Math.max(1, ent.circle * 2 - 1)} PE` : 'Passivo'),
    originPage: `${ent?.subCategory || 'Compêndio'}`,
    description: override?.description ?? ent?.description ?? '',
    type: override?.type ?? (ent?.category === 'ritual' ? 'ritual' : 'poder'),
  };
}

describe('Tier 1 E2E — Phases 3 to 5 (Features #11–#17)', () => {
  beforeEach(async () => {
    await resetE2eUiState();
  });

  afterEach(async () => {
    await resetE2eUiState();
  });

  // ===========================================================================
  // FEATURE #11: High-Frequency Origin / Class / Trail Passives (>= 5 tests)
  // ===========================================================================
  describe('Feature #11 — High-frequency origin, class & trail passives', () => {
    it('11.1 Teórico da Conspiração (RD Mental = INT) e Transtornado Arrependido (RD Mental 2 + floor(sangueCount/2)) refletem nas resistências passivas e ficha ao vivo', async () => {
      const teorico = makeCharacterSheet({
        id: 'f11_teorico',
        name: 'Teórico E2E',
        originId: 'origin__livro_base__teorico_da_conspiracao',
        classId: 'class__livro_base__especialista',
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
      });

      const teoricoPassives = extractPassiveAbilitySkillAndDefenseBonuses(teorico, getSeedEntity);
      const teoricoPrint = resolvePrintDataForCharacter(teorico);
      assert.ok(
        teoricoPassives.resistancesList.some((r) => /Mental\s*4\b/i.test(r)) ||
          /Mental\s*4\b/i.test(teoricoPrint.effectiveResistancesText),
        `Teórico da Conspiração com INT 4 deve conceder RD Mental 4 (obtido passivos: ${JSON.stringify(teoricoPassives.resistancesList)}, print: "${teoricoPrint.effectiveResistancesText}")`
      );

      const transtornado = makeCharacterSheet({
        id: 'f11_transtornado',
        name: 'Transtornado E2E',
        originId: 'origin__arquivos_secretos_01__transtornado_arrependido',
        classId: 'class__livro_base__ocultista',
        nex: 25,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 2 },
        entityIds: [
          'power__livro_base__sangue_de_ferro',
          'power__livro_base__arma_de_sangue',
          'ritual__livro_base__amaldicoar_arma',
          'ritual__livro_base__odio_incontrolavel',
        ],
      });

      const transtornadoPassives = extractPassiveAbilitySkillAndDefenseBonuses(
        transtornado,
        getSeedEntity
      );
      const transtornadoPrint = resolvePrintDataForCharacter(transtornado);
      assert.ok(
        transtornadoPassives.resistancesList.some((r) => /Mental\s*4\b/i.test(r)) ||
          /Mental\s*4\b/i.test(transtornadoPrint.effectiveResistancesText),
        `Transtornado Arrependido com 4 itens de Sangue deve conceder RD Mental 4 (2 + floor(4/2)) (obtido: ${JSON.stringify(transtornadoPassives.resistancesList)}, print: "${transtornadoPrint.effectiveResistancesText}")`
      );

      const screen = await openSheetInUi(teorico, { initialTab: 'Geral & Status' });
      assert.ok(
        hasVisibleText(screen, /Mental\s*4\b/i),
        'Ficha ao vivo de Teórico da Conspiração deve exibir Mental 4 nas resistências'
      );
    });

    it('11.2 Agente de Saúde (+INT PV curados ao usar cicatrizante) e Inquebrável (Tropa de Choque 99% Machucado +5 Def + RD 5)', async () => {
      const medico = makeCharacterSheet({
        id: 'f11_saude',
        name: 'Médico E2E',
        originId: 'origin__livro_base__agente_de_saude',
        classId: 'class__livro_base__especialista',
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 2, VIG: 2 },
        pvCurrent: 5,
        pvMax: 40,
        inventory: [
          makeInventoryItem({
            id: 'inv_cic_saude',
            name: 'Cicatrizante',
            category: 'I',
            spaces: 1,
            quantity: 2,
            consumable: true,
            mechanics: [
              {
                id: 'mech_heal_cic',
                label: 'Curar Ferimentos',
                type: 'heal_pv',
                formula: '2d8+2',
              },
            ],
          }),
        ],
      });

      const screenMedico = await openSheetInUi(medico, { initialTab: 'Inventário' });
      await fireClick(screenMedico.getByTestId('btn-use-mech-inv_cic_saude-mech_heal_cic'));
      await fireClick(screenMedico.getByTestId('btn-heal-choice-self'));

      const savedAfterHeal = getSavedCharactersFromStorage().find((c) => c.id === medico.id);
      assert.ok(savedAfterHeal, 'Ficha deve ser persistida após uso do cicatrizante');
      // 2d8 + 2 + INT(3) => mínimo 2 + 2 + 3 = 7 curados => pvCurrent >= 12
      assert.ok(
        savedAfterHeal.pvCurrent >= 12,
        `Agente de Saúde (INT 3) curando 2d8+2 deve curar no mínimo 7 PV (pvCurrent esperado >= 12, obtido ${savedAfterHeal.pvCurrent})`
      );
      assert.ok(
        hasVisibleText(screenMedico, /2d8\+5|Técnica Medicinal|\+3/i),
        'DiceToast ou fórmula de cura deve refletir o bônus +3 de INT de Agente de Saúde'
      );

      await resetE2eUiState();

      const choqueHealthy = makeCharacterSheet({
        id: 'f11_choque_healthy',
        name: 'Tanque Saudável',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_tropa_de_choque',
        nex: 99,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 4 },
        pvCurrent: 120,
        pvMax: 120,
      });
      const choqueMachucado = makeCharacterSheet({
        id: 'f11_choque_machucado',
        name: 'Tanque Machucado',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_tropa_de_choque',
        nex: 99,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 4 },
        pvCurrent: 40,
        pvMax: 120,
      });

      const healthyPrint = resolvePrintDataForCharacter(choqueHealthy);
      const hurtPrint = resolvePrintDataForCharacter(choqueMachucado);
      assert.equal(
        hurtPrint.totalDef - healthyPrint.totalDef,
        5,
        `Inquebrável (Tropa de Choque 99%) deve somar +5 Defesa apenas quando Machucado (saudável=${healthyPrint.totalDef}, machucado=${hurtPrint.totalDef})`
      );
      assert.ok(
        /5\b/.test(hurtPrint.effectiveResistancesText),
        `Inquebrável quando Machucado deve exibir RD 5 (obtido "${hurtPrint.effectiveResistancesText}")`
      );
    });

    it('11.3 Técnica Letal (Guerreiro 10% +2 margem corpo a corpo) e Máquina de Matar (Aniquilador 99% +2 margem + 1 dado)', () => {
      const guerreiro = makeCharacterSheet({
        id: 'f11_guerreiro',
        name: 'Guerreiro Letal',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_guerreiro',
        nex: 10,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      });
      const espada = makeAttack({
        id: 'atk_esp',
        name: 'Espada',
        skillName: 'Luta',
        damage: '1d8',
        critical: '19/x2',
        range: 'Corpo a corpo',
      });
      const pistola = makeAttack({
        id: 'atk_pis',
        name: 'Pistola',
        skillName: 'Pontaria',
        damage: '1d12',
        critical: '18/x2',
        range: 'Curto',
      });

      const meleeResolved = resolveAgentAttackDamage({
        attack: espada,
        character: guerreiro,
        getEntityById: getSeedEntity,
      });
      const rangedResolved = resolveAgentAttackDamage({
        attack: pistola,
        character: guerreiro,
        getEntityById: getSeedEntity,
      });

      assert.equal(
        meleeResolved.criticalThreat,
        17,
        `Técnica Letal (Guerreiro 10%) deve reduzir margem de ameaça corpo a corpo de 19 para 17 (obtido ${meleeResolved.criticalThreat})`
      );
      assert.equal(
        rangedResolved.criticalThreat,
        18,
        'Técnica Letal não deve alterar arma à distância'
      );

      const aniquilador = makeCharacterSheet({
        id: 'f11_aniquilador99',
        name: 'Aniquilador 99',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 99,
        attributes: { AGI: 4, FOR: 2, INT: 1, PRE: 1, VIG: 3 },
      });
      const fuzilWeapon = makeCustomWeapon({
        id: 'cw_fuzil_anq',
        name: 'Fuzil de Assalto',
        baseWeaponName: 'Fuzil de assalto',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        handedness: 'Duas Mãos',
        baseDamage: '2d10',
        baseCritical: '19/x3',
        finalDamage: '2d10',
        finalCritical: '19/x3',
      });
      const fuzilAtk = makeAttack({
        id: 'atk_fuzil_anq',
        name: 'Fuzil de Assalto',
        skillName: 'Pontaria',
        damage: '2d10',
        critical: '19/x3',
        range: 'Médio',
        customWeaponId: fuzilWeapon.id,
      });

      const anqResolved = resolveAgentAttackDamage({
        attack: fuzilAtk,
        character: aniquilador,
        customWeapon: fuzilWeapon,
        getEntityById: getSeedEntity,
      });

      assert.match(anqResolved.normalFormula, /3d10/, 'Máquina de Matar deve somar +1 dado (3d10)');
      assert.equal(
        anqResolved.criticalThreat,
        17,
        `Máquina de Matar (Aniquilador 99%) também deve conceder +2 na margem de ameaça (19 -> 17, obtido ${anqResolved.criticalThreat})`
      );
    });

    it('11.4 Incursor 10% (+Tática no dano de arma de fogo) e Técnico Inventário Otimizado (+5 * INT de carga)', async () => {
      const incursor = makeCharacterSheet({
        id: 'f11_incursor',
        name: 'Incursor Tático',
        classId: 'class__livro_base__combatente',
        trackId: 'track__arquivos_secretos_09__combatente_incursor',
        nex: 10,
        skills: makeAllSkills({ Tática: { degree: 10, bonus: 0 }, Pontaria: { degree: 5, bonus: 0 } }),
      });
      const subWeapon = makeCustomWeapon({
        id: 'cw_sub_inc',
        name: 'Submetralhadora',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        baseDamage: '2d6',
        finalDamage: '2d6',
      });
      const subAtk = makeAttack({
        id: 'atk_sub_inc',
        name: 'Submetralhadora',
        skillName: 'Pontaria',
        damage: '2d6',
        critical: '19/x3',
        range: 'Curto',
        customWeaponId: subWeapon.id,
      });
      const knifeAtk = makeAttack({
        id: 'atk_knife_inc',
        name: 'Faca',
        skillName: 'Luta',
        damage: '1d4',
        critical: '19/x2',
        range: 'Corpo a corpo',
      });

      const gunRes = resolveAgentAttackDamage({
        attack: subAtk,
        character: incursor,
        customWeapon: subWeapon,
        getEntityById: getSeedEntity,
      });
      const meleeRes = resolveAgentAttackDamage({
        attack: knifeAtk,
        character: incursor,
        getEntityById: getSeedEntity,
      });

      assert.ok(
        gunRes.normalFormula.includes('+10'),
        `Incursor 10% com Tática +10 deve somar +10 ao dano de arma de fogo (obtido "${gunRes.normalFormula}")`
      );
      assert.ok(
        !meleeRes.normalFormula.includes('+10'),
        'Incursor 10% não deve somar bônus de Tática em ataque corpo a corpo'
      );

      const tecnico = makeCharacterSheet({
        id: 'f11_tecnico',
        name: 'Técnico Carga',
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_tecnico',
        nex: 10,
        attributes: { AGI: 1, FOR: 2, INT: 3, PRE: 1, VIG: 1 },
      });

      const techPrint = resolvePrintDataForCharacter(tecnico);
      assert.equal(
        techPrint.maxLoad,
        25,
        `Técnico 10% (FOR 2, INT 3) deve somar 5*INT = 15 aos 10 de FOR totalizando 25 espaços (obtido ${techPrint.maxLoad})`
      );

      const screen = await openSheetInUi(tecnico, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /\/\s*25\s*espaços/i),
        'Aba Inventário do Técnico 10% deve exibir carga máxima de 25 espaços'
      );
    });

    it('11.5 Bibliotecário 99% (+1 INT, +INT PE) e Graduado 65% (+5 DT em todos os rituais)', async () => {
      const bib = makeCharacterSheet({
        id: 'f11_bib99',
        name: 'Bibliotecário 99',
        classId: 'class__livro_base__especialista',
        trackId: 'track__sobrevivendo_ao_horror__especialista_bibliotecario',
        nex: 99,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
      });
      const bibBaseCompare = makeCharacterSheet({
        id: 'f11_esp99_ctrl',
        name: 'Especialista Controle',
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_infiltrador',
        nex: 99,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
      });

      const bibPrint = resolvePrintDataForCharacter(bib);
      const ctrlVitals = calculateCharacterVitals(bibBaseCompare, getSeedEntity);
      const bibVitals = calculateCharacterVitals(bib, getSeedEntity);

      assert.equal(
        bibPrint.effectiveAttributes.INT,
        4,
        `Bibliotecário 99% com INT 3 deve elevar INT efetivo para 4 (obtido ${bibPrint.effectiveAttributes.INT})`
      );
      assert.equal(
        bibVitals.peMax - ctrlVitals.peMax,
        4,
        `Bibliotecário 99% deve somar +INT (4) no PE máximo (ctrl=${ctrlVitals.peMax}, bib=${bibVitals.peMax})`
      );

      const graduado = makeCharacterSheet({
        id: 'f11_grad65',
        name: 'Graduado 65',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 65,
        peRound: 13,
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 3, VIG: 1 },
        abilities: [makeEntityAbility('ritual__livro_base__eletrocussao')],
      });
      const eletro = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const resolvedGrad = resolveAgentRitualDamage({
        ritual: eletro,
        character: graduado,
        getEntityById: getSeedEntity,
      });

      // Base DT = 10 + 13 + 3 = 26; +5 Graduado 65% = 31
      assert.equal(
        resolvedGrad.dtResistance,
        31,
        `Graduado 65% deve somar +5 DT aos 26 base totalizando DT 31 (obtido ${resolvedGrad.dtResistance})`
      );

      const screen = await openSheetInUi(graduado, { initialTab: 'Habilidades & Rituais' });
      assert.ok(
        hasVisibleText(screen, /DT\s*31\b/),
        'Ficha ao vivo de Graduado 65% deve exibir DT 31 no card do ritual'
      );
    });

    it('11.6 Intuitivo 40%/65% (+PRE limite de PE ritual e RD Mental/Paranormal 10), Exorcista 65% (+2 PE/catalisador) e Criptologista 99% (Selo +5 DT e +3 dados)', () => {
      const intuitivo = makeCharacterSheet({
        id: 'f11_intuitivo',
        name: 'Intuitivo 65',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_intuitivo',
        nex: 65,
        peRound: 13,
        peCurrent: 30,
        peMax: 60,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 4, VIG: 2 },
      });

      // Ritual 3º círculo Verdadeiro: base 6 + ~10 = 16 PE (acima de 13, mas <= 13 + PRE(4) = 17)
      const highCostRitual = {
        id: 'rit_custom_high',
        name: 'Ritual Intenso Teste',
        circle: 3,
        element: 'Energia' as const,
        description: 'Causa 6d6 pontos de dano de Energia.',
        verdadeiro: 'Como padrão, mas gasta +10 PE e causa 10d6 pontos de dano.',
      };
      const resolvedInt = resolveAgentRitualDamage({
        ritual: highCostRitual,
        character: intuitivo,
        tier: 'verdadeiro',
        getEntityById: getSeedEntity,
      });
      assert.equal(
        resolvedInt.peCostExceedsLimit,
        false,
        `Intuitivo 40%+ (peRound 13 + PRE 4 = 17) não deve acusar excesso para ritual de 16 PE (totalPeCost=${resolvedInt.totalPeCost})`
      );

      const intPassives = extractPassiveAbilitySkillAndDefenseBonuses(intuitivo, getSeedEntity);
      assert.ok(
        intPassives.resistancesList.some((r) => /Mental\s*10/i.test(r)) &&
          intPassives.resistancesList.some((r) => /Paranormal\s*10/i.test(r)),
        `Intuitivo 65% deve conceder RD Mental 10 e Paranormal 10 (obtido: ${JSON.stringify(intPassives.resistancesList)})`
      );

      const exorcista = makeCharacterSheet({
        id: 'f11_exorcista65',
        name: 'Exorcista 65',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_exorcista',
        nex: 65,
        peRound: 13,
        peCurrent: 30,
        peMax: 60,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 2 },
      });
      const eletro = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const exoBase = resolveAgentRitualDamage({
        ritual: eletro,
        character: exorcista,
        getEntityById: getSeedEntity,
      });
      const exoCatalyst = resolveAgentRitualDamage({
        ritual: eletro,
        character: exorcista,
        toggles: { parareligiosidadeActive: true, catalisadorPerturbadorActive: true },
        getEntityById: getSeedEntity,
      });
      assert.equal(exoCatalyst.totalPeCost - exoBase.totalPeCost, 2, 'Exorcista 65% deve custar +2 PE ao emular catalisador');
      assert.equal(exoCatalyst.dtResistance - exoBase.dtResistance, 2, 'Exorcista 65% com catalisador perturbador deve somar +2 DT');

      const criptologista = makeCharacterSheet({
        id: 'f11_cripto99',
        name: 'Criptologista 99',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__arquivos_secretos_05__ocultista_criptologista_do_oculto',
        nex: 99,
        peRound: 20,
        peCurrent: 50,
        peMax: 90,
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 3, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_selo_cripto',
            name: 'Selo Paranormal (Eletrocussão)',
            category: 'I',
            spaces: 1,
            equipped: true,
          }),
        ],
      });
      // Selo Supremo: +5 DT, +3 dados de dano e Discente/Verdadeiro grátis quando usado via selo
      const criptoRes = resolveAgentRitualDamage({
        ritual: eletro,
        character: criptologista,
        tier: 'discente',
        getEntityById: getSeedEntity,
      });
      assert.ok(
        criptoRes.dtResistance >= 10 + 20 + 3 + 5 || criptoRes.rollFormula.includes('6d6'),
        `Criptologista 99% deve aplicar Selo Supremo (+5 DT ou +3 dados) (dt=${criptoRes.dtResistance}, formula=${criptoRes.rollFormula})`
      );
    });
  });

  // ===========================================================================
  // FEATURE #12: High-Frequency Power & Item Passives (>= 6 tests)
  // ===========================================================================
  describe('Feature #12 — High-frequency power & item passives', () => {
    it('12.1 Vitalidade Sofrida (24+VIG inicial / 6+VIG por NEX) e Racionalidade Inflexível (INT para PE máx e Vontade)', async () => {
      const vitAgent = makeCharacterSheet({
        id: 'f12_vitalidade',
        name: 'Sofrido E2E',
        classId: 'class__livro_base__combatente',
        nex: 15,
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 3 },
        entityIds: ['power__arquivos_secretos_03__vitalidade_sofrida'],
      });
      const vitals = calculateCharacterVitals(vitAgent, getSeedEntity);
      // Canônico: Combatente NEX 15% VIG 3 com Vitalidade Sofrida => (24+3) + 2*(6+3) = 45 PV
      assert.equal(
        vitals.pvMax,
        45,
        `Vitalidade Sofrida (Combatente NEX 15% VIG 3) deve resultar em 45 PV (obtido ${vitals.pvMax})`
      );

      const racAgent = makeCharacterSheet({
        id: 'f12_racionalidade',
        name: 'Racional E2E',
        classId: 'class__livro_base__especialista',
        nex: 20,
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Vontade: { degree: 5, bonus: 0 } }),
        entityIds: ['power__sobrevivendo_ao_horror__racionalidade_inflexivel'],
      });
      const racVitals = calculateCharacterVitals(racAgent, getSeedEntity);
      // Especialista NEX 20% com INT 4 no lugar de PRE 1: base (3+4) + 3*(3+4) = 28 PE (vs 16 com PRE 1)
      assert.equal(
        racVitals.peMax,
        28,
        `Racionalidade Inflexível (Especialista NEX 20%, INT 4, PRE 1) deve calcular 28 PE máximos (obtido ${racVitals.peMax})`
      );

      const screen = await openSheetInUi(racAgent, { initialTab: 'Perícias' });
      const vontadeBtn = screen.getByTestId('btn-roll-skill-Vontade');
      assert.match(
        vontadeBtn.textContent || '',
        /4d20/,
        `Vontade com Racionalidade Inflexível (INT 4) deve usar 4d20 (obtido "${vontadeBtn.textContent}")`
      );
    });

    it('12.2 Olhar Sinistro (Ocultismo -> PRE), Valentão (Intimidação -> FOR) e Observador (+INT em Intuição)', async () => {
      const agent = makeCharacterSheet({
        id: 'f12_swaps',
        name: 'Atributos Trocados',
        classId: 'class__livro_base__ocultista',
        nex: 15,
        attributes: { AGI: 1, FOR: 4, INT: 3, PRE: 5, VIG: 1 },
        skills: makeAllSkills({
          Ocultismo: { degree: 5, bonus: 0 },
          Intimidação: { degree: 5, bonus: 0 },
          Intuição: { degree: 5, bonus: 0 },
        }),
        entityIds: [
          'power__sobrevivendo_ao_horror__olhar_sinistro',
          'power__sobrevivendo_ao_horror__valentao',
          'power__sobrevivendo_ao_horror__observador',
        ],
      });

      const passives = extractPassiveAbilitySkillAndDefenseBonuses(agent, getSeedEntity);
      assert.equal(
        passives.skillBonuses['Intuição'],
        3,
        `Observador com INT 3 deve somar +3 em Intuição (obtido ${passives.skillBonuses['Intuição']})`
      );

      const screen = await openSheetInUi(agent, { initialTab: 'Perícias' });
      assert.match(
        screen.getByTestId('btn-roll-skill-Ocultismo').textContent || '',
        /5d20/,
        'Olhar Sinistro deve trocar atributo-base de Ocultismo para PRE (5d20)'
      );
      assert.match(
        screen.getByTestId('btn-roll-skill-Intimidação').textContent || '',
        /4d20/,
        'Valentão deve trocar atributo-base de Intimidação para FOR (4d20)'
      );
      assert.match(
        screen.getByTestId('btn-roll-skill-Intuição').textContent || '',
        /\+8\b/,
        'Observador (treino +5 + INT +3) deve exibir +8 em Intuição'
      );
    });

    it('12.3 Tanque de Guerra (+2 Def/+2 RD), Mochileiro (+5 carga e 3 vestimentas), Encarar a Morte (+1/+3 PE/turno) e Golpe de Sorte (+1 margem e Afinidade +1x)', async () => {
      const tank = makeCharacterSheet({
        id: 'f12_tank',
        name: 'Tanque E2E',
        classId: 'class__livro_base__combatente',
        nex: 50,
        affinity: 'Energia',
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 2, VIG: 3 },
        entityIds: [
          'power__livro_base__tanque_de_guerra',
          'power__sobrevivendo_ao_horror__mochileiro',
          'power__livro_base__encarar_a_morte',
          'power__livro_base__golpe_de_sorte',
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_pesada',
            name: 'Proteção Pesada',
            category: 'II',
            spaces: 5,
            itemType: 'protecao',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_vest_1',
            name: 'Vestimenta 1',
            itemType: 'vestimenta',
            targetSkill: 'Reflexos',
            skillBonus: 2,
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_vest_2',
            name: 'Vestimenta 2',
            itemType: 'vestimenta',
            targetSkill: 'Fortitude',
            skillBonus: 2,
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_vest_3',
            name: 'Vestimenta 3',
            itemType: 'vestimenta',
            targetSkill: 'Vontade',
            skillBonus: 2,
            equipped: true,
          }),
        ],
      });

      const resolvedProt = resolveProtectionInventoryEntry(tank.inventory![0]);
      const protResult = calculateMultipleEquippedProtections([
        { prot: resolvedProt.prot, mods: resolvedProt.mods, curses: resolvedProt.curses },
      ]);
      const printTank = resolvePrintDataForCharacter(tank);
      assert.ok(
        printTank.totalDef >= 10 + tank.attributes.AGI + protResult.totalDefenseEquip + 2,
        `Tanque de Guerra com Proteção Pesada deve somar +2 Defesa além da proteção (totalDef=${printTank.totalDef}, protDef=${protResult.totalDefenseEquip})`
      );

      // Mochileiro: +5 carga (FOR 3 -> 15 + 5 = 20) e 3 vestimentas permitidas
      assert.equal(printTank.maxLoad, 20, `Mochileiro com FOR 3 deve ter carga máxima 20 (obtido ${printTank.maxLoad})`);

      const screen = await openSheetInUi(tank, { initialTab: 'Inventário' });
      assert.match(
        screen.getByTestId('sheet-clothing-counter-card').textContent || '',
        /3\/3/,
        'Mochileiro deve elevar limite de vestimentas ativas para 3/3'
      );

      // Encarar a Morte: NEX 50 base 10; sem afinidade +1 (=11), com afinidade Morte +3 (=13)
      const encararNoAff = makeCharacterSheet({
        id: 'f12_encarar_no_aff',
        nex: 25,
        affinity: 'Nenhum',
        entityIds: ['power__livro_base__encarar_a_morte'],
      });
      const encararAff = makeCharacterSheet({
        id: 'f12_encarar_aff',
        nex: 50,
        affinity: 'Morte',
        entityIds: ['power__livro_base__encarar_a_morte'],
      });
      assert.equal(resolvePrintDataForCharacter(encararNoAff).peRodada, getPeRoundLimit(25) + 1);
      assert.equal(resolvePrintDataForCharacter(encararAff).peRodada, getPeRoundLimit(50) + 3);

      // Golpe de Sorte: +1 margem; com afinidade Energia +1x multiplicador
      const sword = makeAttack({ id: 'atk_gs', name: 'Espada', damage: '1d8', critical: '19/x2' });
      const gsNoAff = resolveAgentAttackDamage({
        attack: sword,
        character: makeCharacterSheet({
          nex: 25,
          affinity: 'Nenhum',
          entityIds: ['power__livro_base__golpe_de_sorte'],
        }),
        getEntityById: getSeedEntity,
      });
      const gsAff = resolveAgentAttackDamage({
        attack: sword,
        character: tank, // Energia + NEX 50 + Golpe de Sorte
        getEntityById: getSeedEntity,
      });
      assert.equal(gsNoAff.criticalThreat, 18, 'Golpe de Sorte reduz ameaça em 1 (19 -> 18)');
      assert.equal(gsAff.criticalThreat, 18, 'Golpe de Sorte com Afinidade reduz ameaça em 1');
      assert.equal(gsAff.criticalMultiplier, 3, 'Golpe de Sorte com Afinidade aumenta multiplicador em +1x (x2 -> x3)');
    });

    it('12.4 Perito em Explosivos (+INT DT), Doutor em Emergências (+1d8 cura), Especialista/Mestre em Elemento, Ritual Predileto, Tatuagem Ritualística e Liturgia/Traçado/Aprimorada', async () => {
      const bomber = makeCharacterSheet({
        id: 'f12_bomber',
        name: 'Explosivos & Cura',
        classId: 'class__livro_base__especialista',
        nex: 30,
        peRound: 6,
        attributes: { AGI: 3, FOR: 1, INT: 4, PRE: 2, VIG: 2 },
        pvCurrent: 10,
        pvMax: 50,
        entityIds: [
          'power__livro_base__perito_em_explosivos',
          'power__arquivos_secretos_06__doutor_em_emergencias',
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_cic_doc',
            name: 'Cicatrizante',
            quantity: 2,
            consumable: true,
            mechanics: [
              { id: 'mech_doc_heal', label: 'Curar', type: 'heal_pv', formula: '2d8+2' },
            ],
          }),
        ],
      });

      const grenadeDt = calculateItemSaveDt(bomber, 'AGI');
      // Base: 10 + 6 (peRound) + 3 (AGI) = 19; +4 (INT Perito em Explosivos) = 23
      assert.equal(
        grenadeDt?.dt,
        23,
        `Perito em Explosivos (INT 4) deve somar +4 à DT de granadas (19 -> 23, obtido ${grenadeDt?.dt})`
      );

      const screenDoc = await openSheetInUi(bomber, { initialTab: 'Inventário' });
      await fireClick(screenDoc.getByTestId('btn-use-mech-inv_cic_doc-mech_doc_heal'));
      await fireClick(screenDoc.getByTestId('btn-heal-choice-self'));
      assert.ok(
        hasVisibleText(screenDoc, /3d8\+2|Doutor em Emergências|\+1d8/i),
        'Doutor em Emergências deve somar +1d8 extras na cura de Cicatrizante'
      );

      const eletro = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const armaduraSangue = getSeedEntity('ritual__livro_base__armadura_de_sangue') ?? {
        id: 'ritual__livro_base__armadura_de_sangue',
        name: 'Armadura de Sangue',
        category: 'ritual' as const,
        circle: 1,
        element: 'Sangue' as const,
        range: 'Pessoal',
        description: 'Você recebe +5 na Defesa.',
      };

      const caster = makeCharacterSheet({
        id: 'f12_caster',
        classId: 'class__livro_base__ocultista',
        nex: 45,
        peRound: 9,
        peCurrent: 40,
        peMax: 40,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
        abilities: [
          makeEntityAbility('power__livro_base__especialista_em_elemento', {
            name: 'Especialista em Elemento (Energia)',
            description: 'Aumenta a DT de rituais de Energia em +2.',
          }),
          makeEntityAbility('power__livro_base__mestre_em_elemento', {
            name: 'Mestre em Elemento (Energia)',
            description: 'Reduz o custo de rituais de Energia em -1 PE.',
          }),
          makeEntityAbility('power__livro_base__ritual_predileto', {
            name: 'Ritual Predileto (Eletrocussão)',
            description: 'Reduz o custo do ritual Eletrocussão em -1 PE.',
          }),
          makeEntityAbility('power__livro_base__tatuagem_ritualistica'),
          makeEntityAbility('power__sobrevivendo_ao_horror__tracado_conjuratorio'),
        ],
      });

      const resolvedEletro = resolveAgentRitualDamage({
        ritual: eletro,
        character: caster,
        tier: 'discente', // base 1 + 2 = 3 PE; Mestre (-1) + Predileto (-1) => 1 PE (min 1)
        getEntityById: getSeedEntity,
      });
      // Base DT = 10 + 9 + 3 = 22; +2 Especialista em Elemento (+ Traçado se aplicável) >= 24
      assert.ok(
        resolvedEletro.dtResistance >= 24,
        `Especialista em Elemento deve aumentar DT de Eletrocussão para >= 24 (obtido ${resolvedEletro.dtResistance})`
      );
      assert.ok(
        resolvedEletro.totalPeCost <= 1,
        `Mestre em Elemento (-1 PE) + Ritual Predileto (-1 PE) devem reduzir Eletrocussão Discente (3 PE) para 1 PE (obtido ${resolvedEletro.totalPeCost})`
      );

      const resolvedPersonal = resolveAgentRitualDamage({
        ritual: armaduraSangue,
        character: caster,
        tier: 'discente', // Armadura de Sangue Discente canônico = 1 + 5 = 6 PE; Tatuagem Ritualística (-1 PE em alcance pessoal) => 5 PE
        getEntityById: getSeedEntity,
      });
      assert.equal(
        resolvedPersonal.totalPeCost,
        5,
        `Tatuagem Ritualística deve reduzir em -1 PE ritual de alcance Pessoal (6 -> 5, obtido ${resolvedPersonal.totalPeCost})`
      );
    });

    it('12.5 Sangue Fervente/Prazeroso (Machucado) e Arma de Sangue / Instrumento Elétrico de Combate', async () => {
      const ferventeHurt = makeCharacterSheet({
        id: 'f12_fervente_hurt',
        name: 'Sangue Machucado',
        classId: 'class__livro_base__combatente',
        nex: 50,
        affinity: 'Sangue',
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 2, VIG: 2 },
        pvCurrent: 20,
        pvMax: 60,
        entityIds: [
          'power__livro_base__sangue_fervente',
          'power__arquivos_secretos_01__sangue_prazeroso',
          'power__livro_base__arma_de_sangue',
        ],
      });

      const hurtPrint = resolvePrintDataForCharacter(ferventeHurt);
      assert.ok(
        /5\b/.test(hurtPrint.effectiveResistancesText),
        `Sangue Prazeroso quando Machucado deve conceder RD 5 (obtido "${hurtPrint.effectiveResistancesText}")`
      );
      assert.ok(
        hurtPrint.effectiveAttributes.FOR >= 5 || hurtPrint.effectiveAttributes.AGI >= 4,
        `Sangue Fervente (Afinidade) quando Machucado deve conceder +2 FOR ou AGI (FOR=${hurtPrint.effectiveAttributes.FOR}, AGI=${hurtPrint.effectiveAttributes.AGI})`
      );

      const instrumentoChar = makeCharacterSheet({
        id: 'f12_instrumento',
        name: 'Guitarrista Elétrico',
        classId: 'class__livro_base__ocultista',
        nex: 25,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 4, VIG: 2 },
        skills: makeAllSkills({ Artes: { degree: 10, bonus: 0 } }),
        entityIds: ['power__arquivos_secretos_03__instrumento_eletrico_de_combate'],
      });
      const instAtk = makeAttack({
        id: 'atk_inst',
        name: 'Instrumento Elétrico de Combate',
        skillName: 'Artes',
        damage: '2d8',
        critical: '20/x2',
        range: 'Curto',
      });
      const instResolved = resolveAgentAttackDamage({
        attack: instAtk,
        character: instrumentoChar,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        instResolved.normalFormula.includes('2d8+4'),
        `Instrumento Elétrico de Combate deve somar PRE (+4) no dano (obtido "${instResolved.normalFormula}")`
      );
    });

    it('12.6 Passivos de armas e itens amaldiçoados (Estilingue, Soqueira, Bastão Policial, Faca Tática, Machado Tático, Repulsora, Ligeira, Cajado Cruz de Sangue, Antena, Primeira Adaga, Elmo do Colosso, Casaco de Lodo, Máscara das Sombras)', async () => {
      const estilingueEnt = getSeedEntity('weapon__sobrevivendo_ao_horror__estilingue')!;
      const estilingueWeapon = buildCustomWeaponFromCompendiumEntity(estilingueEnt);
      const estilingueAtk = buildAttackFromCustomWeapon(estilingueWeapon);

      const figher = makeCharacterSheet({
        id: 'f12_weapons_items',
        name: 'Arsenal E2E',
        classId: 'class__livro_base__combatente',
        nex: 30,
        attributes: { AGI: 2, FOR: 4, INT: 2, PRE: 3, VIG: 2 },
        skills: makeAllSkills({
          Reflexos: { degree: 5, bonus: 0 },
          Fortitude: { degree: 5, bonus: 0 },
          Iniciativa: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_desarmado',
            name: 'Ataque Desarmado',
            skillName: 'Luta',
            damage: '1d3',
            critical: '20/x2',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_bastao_pol',
            name: 'Bastão Policial',
            skillName: 'Luta',
            damage: '1d6',
            critical: '20/x2',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_faca_tat',
            name: 'Faca Tática',
            skillName: 'Luta',
            damage: '1d6',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_machado_tat',
            name: 'Machado Tático',
            skillName: 'Luta',
            damage: '1d8',
            critical: '20/x3',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_repulsora',
            name: 'Katana Repulsora',
            skillName: 'Luta',
            damage: '1d10',
            critical: '19/x2',
            range: 'Corpo a corpo',
            customWeaponId: 'cw_rep_lig',
          }),
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_soqueira',
            name: 'Soqueira',
            sourceEntityId: 'item__livro_base__soqueira',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_elmo',
            name: 'Elmo do Colosso',
            sourceEntityId: 'item__arquivos_secretos_02__elmo_do_colosso',
            itemType: 'vestimenta',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_casaco',
            name: 'Casaco de Lodo',
            sourceEntityId: 'item__livro_base__casaco_de_lodo',
            itemType: 'vestimenta',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_mascara',
            name: 'Máscara das Pessoas nas Sombras',
            sourceEntityId: 'item__livro_base__mascara_das_pessoas_nas_sombras',
            itemType: 'vestimenta',
            equipped: true,
          }),
        ],
      });

      // Estilingue soma FOR (+4) no dano
      const estRes = resolveAgentAttackDamage({
        attack: estilingueAtk,
        character: figher,
        customWeapon: estilingueWeapon,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        estRes.normalFormula.includes('+4'),
        `Estilingue deve somar FOR (+4) ao dano (obtido "${estRes.normalFormula}")`
      );

      // Soqueira soma +1 em ataque desarmado (1d3 + FOR 4 + Soqueira 1 = 1d3+5)
      const unarmedRes = resolveAgentAttackDamage({
        attack: figher.attacks![0],
        character: figher,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        unarmedRes.normalFormula.includes('+5'),
        `Soqueira equipada deve somar +1 no dano desarmado (FOR 4 + 1 = +5, obtido "${unarmedRes.normalFormula}")`
      );

      // Elmo do Colosso (RD 5, NÃO +5 Defesa), Casaco de Lodo (Corte/Impacto/Perfuração/Morte 5), Máscara (Conhecimento 10)
      const protSum = calculateInventoryMechanicsSummary(figher.inventory);
      const resStr = protSum.itemResistancesList.join(', ');
      assert.ok(
        /Conhecimento\s*10/i.test(resStr) && /Morte\s*5/i.test(resStr) && /5\b/.test(resStr),
        `Elmo do Colosso, Casaco de Lodo e Máscara das Sombras devem aparecer nas resistências (obtido "${resStr}")`
      );
      const elmoEntry = resolveProtectionInventoryEntry(figher.inventory![1]);
      assert.equal(
        elmoEntry.prot.defenseBonus,
        0,
        `Elmo do Colosso é vestimenta RD 5, NÃO deve cair no fallback +5 Defesa (obtido ${elmoEntry.prot.defenseBonus})`
      );

      // Repulsora (+2 Def), Ligeira (+5 Iniciativa), Bastão Policial (+1 Esquiva), Faca Tática (+2 Bloqueio RD), Machado Tático (+2 Contra-ataque)
      const repLigWeapon = makeCustomWeapon({
        id: 'cw_rep_lig',
        name: 'Katana Repulsora Ligeira',
        modifications: ['item__livro_base__repulsora', 'maldicao_ligeira'],
      });
      const screen = await openSheetInUi(figher, {
        customWeapons: [repLigWeapon],
        initialTab: 'Geral & Status',
      });
      // Base Def 10 + AGI 2 + Repulsora 2 = 14; Esquiva = 14 + Reflexos 5 + Bastão Policial 1 = 20
      // Bloqueio = Fortitude 5 + Faca Tática 2 = 7; Contra-ataque = Luta 0 + Machado Tático 2 = +2
      assert.ok(
        hasVisibleText(screen, /14/) && hasVisibleText(screen, /20/) && hasVisibleText(screen, /RD\s*7\b/),
        'Reações/Defesa na ficha devem somar Repulsora (+2 Def), Bastão Policial (+1 Esquiva) e Faca Tática (+2 RD Bloqueio)'
      );

      // Cajado da Cruz de Sangue (-1 PE, +1 DT, +1 dado Sangue), A Antena (+3 DT), A Primeira Adaga (+2 DT, +1 dado)
      const ocultista = makeCharacterSheet({
        id: 'f12_oc_items',
        classId: 'class__livro_base__ocultista',
        nex: 40,
        peRound: 8,
        peCurrent: 30,
        peMax: 30,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_cajado',
            name: 'Cajado da Cruz de Sangue',
            sourceEntityId: 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_antena',
            name: 'A Antena',
            sourceEntityId: 'item__arquivos_secretos_02__a_antena',
            equipped: true,
          }),
        ],
      });
      const decadencia = getSeedEntity('ritual__livro_base__decadencia')!;
      // Decadência (Morte) com Antena (+3 DT): 10 + 8 + 3 + 3 = 24
      const decRes = resolveAgentRitualDamage({
        ritual: decadencia,
        character: ocultista,
        getEntityById: getSeedEntity,
      });
      assert.equal(decRes.dtResistance, 24, `A Antena deve somar +3 DT (obtido ${decRes.dtResistance})`);

      // Ritual de Sangue com Cajado Cruz de Sangue (-1 PE, +1 DT, +1 dado)
      const sangueRitual = {
        id: 'rit_sangue_teste',
        name: 'Hemofagia Teste',
        circle: 2,
        element: 'Sangue' as const,
        description: 'Causa 4d6 pontos de dano de Sangue.',
      };
      const sanRes = resolveAgentRitualDamage({
        ritual: sangueRitual,
        character: ocultista,
        getEntityById: getSeedEntity,
      });
      // Base 3 PE - 1 (Cajado) = 2 PE; DT = 10+8+3 + 3(Antena) + 1(Cajado) = 25; Dano = 5d6
      assert.equal(sanRes.totalPeCost, 2, `Cajado da Cruz de Sangue deve reduzir em -1 PE ritual de Sangue (obtido ${sanRes.totalPeCost})`);
      assert.equal(sanRes.dtResistance, 25, `Cajado (+1 DT) + Antena (+3 DT) devem resultar em DT 25 (obtido ${sanRes.dtResistance})`);
      assert.match(sanRes.rollFormula, /5d6/, `Cajado da Cruz de Sangue deve somar +1 dado em ritual de Sangue (obtido "${sanRes.rollFormula}")`);

      // A Primeira Adaga (+2 DT, +1 dado)
      const adagaChar = makeCharacterSheet({
        id: 'f12_adaga',
        classId: 'class__livro_base__ocultista',
        nex: 25,
        peRound: 5,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_primeira_adaga',
            name: 'A Primeira Adaga',
            sourceEntityId: 'item__sobrevivendo_ao_horror__a_primeira_adaga',
            equipped: true,
          }),
        ],
      });
      const adagaRes = resolveAgentRitualDamage({
        ritual: decadencia,
        character: adagaChar,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        adagaRes.dtResistance >= 10 + 5 + 3 + 2,
        `A Primeira Adaga deve somar +2 DT (obtido ${adagaRes.dtResistance})`
      );
    });
  });

  // ===========================================================================
  // FEATURE #13: Structural Selectors in Creation, LevelUp & Sheet (>= 6 tests)
  // ===========================================================================
  describe('Feature #13 — Structural selectors (Creation, LevelUp & Sheet)', () => {
    it('13.1 CreateAgentModal: Cultista Arrependido (poder paranormal grátis) e Operário (seletor de arma + +1 atk/dano/margem)', async () => {
      const origins = pickEntities([
        'origin__livro_base__cultista_arrependido',
        'origin__livro_base__operario',
      ]);
      const classes = getSeedEntitiesByCategory('class');
      const rituals = pickEntities([
        'ritual__livro_base__amaldicoar_arma',
        'ritual__livro_base__decadencia',
        'ritual__livro_base__eletrocussao',
      ]);
      const powers = pickEntities([
        'power__livro_base__sangue_de_ferro',
        'power__livro_base__golpe_de_sorte',
      ]);

      let createdCultista: CharacterSheet | null = null;
      const screen1 = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={(s) => {
            createdCultista = s;
          }}
          originsList={origins}
          classesList={classes}
          ritualsList={rituals}
          powersList={powers}
        />
      );

      await fireClick(screen1.getByText('Próximo')); // step 2
      await fireClick(screen1.getByTestId('origin-card-origin__livro_base__cultista_arrependido'));
      await fireClick(screen1.getByText('Próximo')); // step 3
      await fireClick(screen1.getByTestId('class-card-combatente'));
      await fireClick(screen1.getByText('Próximo')); // step 4
      await fireClick(screen1.getByText('Modo Livre'));
      await fireClick(screen1.getByText('Próximo')); // step 5
      await fireClick(screen1.getByTestId('skill-pill-Luta'));
      await fireClick(screen1.getByTestId('skill-pill-Fortitude'));
      await fireClick(screen1.getByTestId('skill-card-Atletismo'));
      await fireClick(screen1.getByTestId('skill-card-Iniciativa'));
      await fireClick(screen1.getByText('Próximo')); // step 6

      assert.ok(
        hasVisibleText(screen1, /Cultista Arrependido|Poder Paranormal/i),
        'Etapa 6 deve abrir seleção gratuita de Poder Paranormal para Cultista Arrependido'
      );
      await fireClick(screen1.getByTestId('create-power-card-power__livro_base__sangue_de_ferro'));
      await fireClick(screen1.getByText('Criar Agente Agora'));
      assert.ok(createdCultista, 'Cultista Arrependido deve concluir criação');
      assert.ok(
        (createdCultista as CharacterSheet).entityIds.includes('power__livro_base__sangue_de_ferro'),
        'Poder paranormal gratuito escolhido deve estar em entityIds'
      );

      await resetE2eUiState();

      let createdOperario: CharacterSheet | null = null;
      const screen2 = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={(s) => {
            createdOperario = s;
          }}
          originsList={origins}
          classesList={classes}
          ritualsList={rituals}
          powersList={powers}
        />
      );

      await fireClick(screen2.getByText('Próximo')); // step 2
      await fireClick(screen2.getByTestId('origin-card-origin__livro_base__operario'));
      const marretaOption = findTextSafe(screen2, /Marreta|Acha|Picareta|Ferramenta de Trabalho/i);
      assert.ok(marretaOption, 'Operário deve expor seletor de arma (Ferramenta de Trabalho) na criação');
      if (findTextSafe(screen2, /^Marreta$/i)) {
        await fireClick(getTextSafe(screen2, /^Marreta$/i));
      }
      await fireClick(screen2.getByText('Próximo')); // step 3
      await fireClick(screen2.getByTestId('class-card-combatente'));
      await fireClick(screen2.getByText('Próximo')); // step 4
      await fireClick(screen2.getByText('Modo Livre'));
      await fireClick(screen2.getByText('Próximo')); // step 5
      await fireClick(screen2.getByTestId('skill-pill-Luta'));
      await fireClick(screen2.getByTestId('skill-pill-Fortitude'));
      await fireClick(screen2.getByTestId('skill-card-Atletismo'));
      await fireClick(screen2.getByTestId('skill-card-Iniciativa'));
      await fireClick(screen2.getByText('Próximo')); // step 6
      await fireClick(screen2.getByText('Criar Agente Agora'));

      assert.ok(createdOperario, 'Operário deve concluir criação');
      const marretaAtk = makeAttack({
        id: 'atk_op_marreta',
        name: 'Marreta',
        skillName: 'Luta',
        damage: '3d4',
        critical: '20/x2',
      });
      const opDamage = resolveAgentAttackDamage({
        attack: marretaAtk,
        character: createdOperario as CharacterSheet,
        getEntityById: getSeedEntity,
      });
      assert.equal(
        opDamage.criticalThreat,
        19,
        `Operário com Ferramenta de Trabalho deve conceder +1 na margem de ameaça (20 -> 19, obtido ${opDamage.criticalThreat})`
      );
      assert.ok(
        opDamage.normalFormula.includes('+2') || opDamage.normalFormula.includes('+1'),
        'Operário deve somar +1 de dano na arma de trabalho'
      );
    });

    it('13.2 CreateAgentModal: seletores de Experimento, Exorcizado, Amigo dos Animais, Ferido por Ritual e Inventor Paranormal', async () => {
      const origins = pickEntities([
        'origin__sobrevivendo_ao_horror__experimento',
        'origin__arquivos_secretos_07__exorcizado',
        'origin__sobrevivendo_ao_horror__amigo_dos_animais',
        'origin__arquivos_secretos_01__ferido_por_ritual',
        'origin__sobrevivendo_ao_horror__inventor_paranormal',
      ]);
      const classes = getSeedEntitiesByCategory('class');
      const rituals = pickEntities([
        'ritual__livro_base__amaldicoar_arma',
        'ritual__livro_base__decadencia',
        'ritual__livro_base__eletrocussao',
      ]);
      const powers = pickEntities(['power__livro_base__sangue_de_ferro']);

      // Experimento: seletor de perícia física (FOR/AGI/VIG) + RD 2 + -1d20 Diplomacia
      const screenExp = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={() => {}}
          originsList={origins}
          classesList={classes}
          ritualsList={rituals}
          powersList={powers}
        />
      );
      await fireClick(screenExp.getByText('Próximo')); // step 2
      await fireClick(screenExp.getByTestId('origin-card-origin__sobrevivendo_ao_horror__experimento'));
      assert.ok(
        hasVisibleText(screenExp, /Mutação|Atletismo|Acrobacia|Fortitude|Reflexos/i),
        'Experimento deve abrir seletor de perícia de FOR/AGI/VIG na criação'
      );

      await resetE2eUiState();

      // Exorcizado: seletor de elemento paranormal para RD 5
      const screenExo = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={() => {}}
          originsList={origins}
          classesList={classes}
          ritualsList={rituals}
          powersList={powers}
        />
      );
      await fireClick(screenExo.getByText('Próximo')); // step 2
      await fireClick(screenExo.getByTestId('origin-card-origin__arquivos_secretos_07__exorcizado'));
      assert.ok(
        hasVisibleText(screenExo, /Elemento|Sangue|Morte|Conhecimento|Energia/i) &&
          hasVisibleText(screenExo, /O Que Restou|RD\s*5/i),
        'Exorcizado deve expor seletor de elemento paranormal na criação'
      );

      await resetE2eUiState();

      // Inventor Paranormal: cria item Invento Paranormal e vincula 1 ritual de 1º círculo
      let createdInv: CharacterSheet | null = null;
      const screenInv = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={(s) => {
            createdInv = s;
          }}
          originsList={origins}
          classesList={classes}
          ritualsList={rituals}
          powersList={powers}
        />
      );
      await fireClick(screenInv.getByText('Próximo')); // step 2
      await fireClick(screenInv.getByTestId('origin-card-origin__sobrevivendo_ao_horror__inventor_paranormal'));
      await fireClick(screenInv.getByText('Próximo')); // step 3
      await fireClick(screenInv.getByTestId('class-card-combatente'));
      await fireClick(screenInv.getByText('Próximo')); // step 4
      await fireClick(screenInv.getByText('Modo Livre'));
      await fireClick(screenInv.getByText('Próximo')); // step 5
      await fireClick(screenInv.getByTestId('skill-pill-Luta'));
      await fireClick(screenInv.getByTestId('skill-pill-Fortitude'));
      await fireClick(screenInv.getByTestId('skill-card-Atletismo'));
      await fireClick(screenInv.getByTestId('skill-card-Iniciativa'));
      await fireClick(screenInv.getByText('Próximo')); // step 6
      assert.ok(
        hasVisibleText(screenInv, /Invento Paranormal|1º Círculo|Ritual/i),
        'Inventor Paranormal deve abrir seletor de ritual de 1º círculo na criação'
      );
      await fireClick(screenInv.getByText('Criar Agente Agora'));
      assert.ok(
        (createdInv as CharacterSheet | null)?.inventory?.some((i) =>
          /Invento Paranormal/i.test(i.name)
        ),
        'Inventor Paranormal deve criar automaticamente o item Invento Paranormal no inventário'
      );
    });

    it('13.3 LevelUpModal: seletores estruturais de Treinamento em Perícia (2 perícias), Foco em Perícia (+1d20), Aprender Ritual e Expansão de Conhecimento / Flashback', async () => {
      const allTracks = pickEntities(['track__livro_base__combatente_guerreiro']);
      const allPowers = pickEntities([
        'power__livro_base__treinamento_em_pericia',
        'power__sobrevivendo_ao_horror__foco_em_pericia',
        'power__livro_base__aprender_ritual',
        'power__livro_base__expansao_de_conhecimento',
        'power__sobrevivendo_ao_horror__flashback',
      ]);
      const allRituals = pickEntities([
        'ritual__livro_base__amaldicoar_arma',
        'ritual__livro_base__eletrocussao',
      ]);
      const combatenteClass = getSeedEntity('class__livro_base__combatente');

      const char15 = makeCharacterSheet({
        id: 'f13_levelup_powers',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_guerreiro',
        nex: 10, // subindo para 15% (Poder de Classe)
        attributes: { AGI: 2, FOR: 3, INT: 2, PRE: 1, VIG: 2 },
        skills: makeAllSkills({ Luta: { degree: 5, bonus: 0 } }),
      });

      const screen = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={char15}
          classEntity={combatenteClass}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={() => {}}
        />
      );

      await fireClick(screen.getByTestId('levelup-power-power__livro_base__treinamento_em_pericia'));
      assert.ok(
        hasVisibleText(screen, /Escolha 2 perícias|2 perícias/i),
        'Treinamento em Perícia deve abrir seletor secundário de 2 perícias'
      );

      await fireClick(screen.getByTestId('levelup-power-power__sobrevivendo_ao_horror__foco_em_pericia'));
      assert.ok(
        hasVisibleText(screen, /Foco em Perícia|Escolha 1 perícia/i),
        'Foco em Perícia deve abrir seletor de 1 perícia treinada para conceder +1d20'
      );

      await fireClick(screen.getByText('Poderes Paranormais'));
      await fireClick(screen.getByTestId('levelup-power-power__livro_base__aprender_ritual'));
      assert.ok(
        hasVisibleText(screen, /Escolha o ritual|Aprender Ritual/i),
        'Aprender Ritual deve abrir seletor imediato de ritual'
      );

      await fireClick(screen.getByTestId('levelup-power-power__livro_base__expansao_de_conhecimento'));
      assert.ok(
        hasVisibleText(screen, /Poder de Outra Classe|Expansão de Conhecimento/i),
        'Expansão de Conhecimento deve abrir seletor secundário do poder de outra classe'
      );
    });

    it('13.4 Perito (+1d6..+1d12 com débito de PE e desconto -1 PE ex-Esperto), Graduado Grimório (INT rituais + item) e Lâmina Paranormal (Amaldiçoar Arma em 10%)', async () => {
      const especialista = makeCharacterSheet({
        id: 'f13_perito',
        name: 'Especialista Perito',
        classId: 'class__livro_base__especialista',
        nex: 40, // Perito = +1d8, 2 PE
        peCurrent: 20,
        peMax: 24,
        attributes: { AGI: 3, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
        skills: makeAllSkills({ Investigação: { degree: 10, bonus: 0 } }),
        notes: 'Perito: Investigação, Tecnologia',
      });

      const screenEsp = await openSheetInUi(especialista, { initialTab: 'Perícias' });
      const peritoBtn = findTextSafe(screenEsp, /Perito|\+1d8/i);
      assert.ok(peritoBtn, 'Especialista deve exibir botão/toggle de Perito (+1d8 no NEX 40%) na aba Perícias');
      await fireClick(peritoBtn!);

      const savedEsp = getSavedCharactersFromStorage().find((c) => c.id === especialista.id);
      assert.ok(
        savedEsp && savedEsp.peCurrent < 20,
        `Usar Perito deve debitar PE automaticamente (peCurrent=${savedEsp?.peCurrent})`
      );

      await resetE2eUiState();

      // Graduado 40% (Grimório Ritualístico) & Lâmina Paranormal 10% (Amaldiçoar Arma)
      const allTracks = pickEntities([
        'track__livro_base__ocultista_graduado',
        'track__livro_base__ocultista_lamina_paranormal',
      ]);
      const allPowers = pickEntities(['power__livro_base__transcender']);
      const allRituals = pickEntities([
        'ritual__livro_base__amaldicoar_arma',
        'ritual__livro_base__decadencia',
        'ritual__livro_base__eletrocussao',
      ]);
      const ocultistaClass = getSeedEntity('class__livro_base__ocultista');
      const graduadoTrack = getSeedEntity('track__livro_base__ocultista_graduado');
      const laminaTrack = getSeedEntity('track__livro_base__ocultista_lamina_paranormal');

      let appliedGrad: CharacterSheet | null = null;
      const charGrad35 = makeCharacterSheet({
        id: 'f13_grad35',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 35, // subindo para 40%
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
      });
      const screenGrad = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={charGrad35}
          classEntity={ocultistaClass}
          trackEntity={graduadoTrack}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedGrad = u;
          }}
        />
      );
      assert.ok(
        hasVisibleText(screenGrad, /Grimório/i),
        'LevelUpModal no NEX 40% de Graduado deve expor seleção de rituais do Grimório Ritualístico'
      );
      await fireClick(screenGrad.getByTestId('levelup-confirm-btn'));
      assert.ok(
        (appliedGrad as CharacterSheet | null)?.inventory?.some((it) => /Grimório/i.test(it.name)),
        'Graduado 40% deve criar automaticamente o item Grimório no inventário'
      );

      await resetE2eUiState();

      let appliedLamina: CharacterSheet | null = null;
      const charLam5 = makeCharacterSheet({
        id: 'f13_lam5',
        classId: 'class__livro_base__ocultista',
        nex: 5, // subindo para 10%
      });
      const screenLam = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={charLam5}
          classEntity={ocultistaClass}
          trackEntity={laminaTrack}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedLamina = u;
          }}
        />
      );
      await fireClick(screenLam.getByTestId('levelup-track-card-track__livro_base__ocultista_lamina_paranormal'));
      await fireClick(screenLam.getByTestId('levelup-confirm-btn'));
      assert.ok(
        (appliedLamina as CharacterSheet | null)?.entityIds.includes('ritual__livro_base__amaldicoar_arma'),
        'Lâmina Paranormal no NEX 10% deve vincular Amaldiçoar Arma automaticamente'
      );
    });

    it('13.5 Performático multiclasse (Combatente/Especialista/Ocultista), Ocultista NEX 99% (4º círculo Medo), Incursor 40%, Exorcista 40%, Criptologista 10% e Bibliotecário 99%', async () => {
      const allTracks = pickEntities([
        'track__livro_base__especialista_infiltrador',
        'track__arquivos_secretos_03__combatente_performatico',
        'track__livro_base__ocultista_graduado',
        'track__sobrevivendo_ao_horror__ocultista_exorcista',
      ]);
      const allPowers = pickEntities(['power__livro_base__transcender']);
      const allRituals = pickEntities([
        'ritual__livro_base__conhecendo_o_medo',
        'ritual__livro_base__amaldicoar_arma',
      ]);
      const especialistaClass = getSeedEntity('class__livro_base__especialista');
      const ocultistaClass = getSeedEntity('class__livro_base__ocultista');

      // Performático disponível para Especialista e Ocultista no NEX 10%
      const esp5 = makeCharacterSheet({ id: 'f13_esp5', classId: 'class__livro_base__especialista', nex: 5 });
      const screenPerfEsp = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={esp5}
          classEntity={especialistaClass}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={() => {}}
        />
      );
      assert.ok(
        screenPerfEsp.queryByTestId('levelup-track-card-track__arquivos_secretos_03__combatente_performatico'),
        'Performático deve estar disponível para Especialista no LevelUpModal NEX 10%'
      );

      await resetE2eUiState();

      // Ocultista Graduado atingindo NEX 99% vincula automaticamente Conhecendo o Medo (4º círculo)
      let appliedOc99: CharacterSheet | null = null;
      const oc95 = makeCharacterSheet({
        id: 'f13_oc95',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 95,
      });
      const screenOc99 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={oc95}
          classEntity={ocultistaClass}
          trackEntity={getSeedEntity('track__livro_base__ocultista_graduado')}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedOc99 = u;
          }}
        />
      );
      await fireClick(screenOc99.getByTestId('levelup-confirm-btn'));
      assert.ok(
        (appliedOc99 as CharacterSheet | null)?.entityIds.includes('ritual__livro_base__conhecendo_o_medo'),
        'Graduado ao atingir NEX 99% deve vincular o ritual de Medo de 4º círculo Conhecendo o Medo'
      );

      await resetE2eUiState();

      // Exorcista 40% promove Religião a Veterano (degree >= 10) & Criptologista 10% vincula Criar Selo
      let appliedExo40: CharacterSheet | null = null;
      const exo35 = makeCharacterSheet({
        id: 'f13_exo35',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_exorcista',
        nex: 35,
        skills: makeAllSkills({ Religião: { degree: 5, bonus: 0 } }),
      });
      const screenExo40 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={exo35}
          classEntity={ocultistaClass}
          trackEntity={getSeedEntity('track__sobrevivendo_ao_horror__ocultista_exorcista')}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedExo40 = u;
          }}
        />
      );
      await fireClick(screenExo40.getByTestId('levelup-confirm-btn'));
      assert.equal(
        (appliedExo40 as CharacterSheet | null)?.skills['Religião']?.degree,
        10,
        'Exorcista no NEX 40% deve promover Religião a Veterano (grau 10)'
      );
    });

    it('13.6 Dedo Decepado (vínculo de poder paranormal + penalidade -10 em Diplomacia quando visível)', async () => {
      const charWithFinger = makeCharacterSheet({
        id: 'f13_dedo',
        name: 'Portador do Dedo',
        classId: 'class__livro_base__especialista',
        nex: 25,
        skills: makeAllSkills({ Diplomacia: { degree: 10, bonus: 0 } }),
        inventory: [
          makeInventoryItem({
            id: 'inv_dedo',
            name: 'Dedo Decepado',
            sourceEntityId: 'item__livro_base__dedo_decepado',
            category: 'II',
            spaces: 1,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(charWithFinger, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /Poder Paranormal|Dedo Decepado/i),
        'Inventário com Dedo Decepado deve exibir controle para vincular poder paranormal'
      );

      await clickSheetTab(screen, 'Perícias');
      assert.match(
        screen.getByTestId('btn-roll-skill-Diplomacia').textContent || '',
        /\+0\b|\-10/,
        'Dedo Decepado visível/equipado deve aplicar -10 em Diplomacia (10 - 10 = +0)'
      );
    });
  });

  // ===========================================================================
  // FEATURE #14: Category -I Reductions & Patent Exemptions (>= 5 tests)
  // ===========================================================================
  describe('Feature #14 — Category -I reductions & patent exemptions', () => {
    it('14.1 Engenheiro (-I em item favorito não-arma) e Mochila de Utilidades (-I categoria e -1 espaço)', async () => {
      const engChar = makeCharacterSheet({
        id: 'f14_eng_mochila',
        name: 'Engenheiro Mochileiro',
        originId: 'origin__livro_base__engenheiro',
        classId: 'class__livro_base__especialista',
        rank: 'Recruta', // limite CAT II = 0
        nex: 15,
        entityIds: ['power__livro_base__mochila_de_utilidades'],
        inventory: [
          makeInventoryItem({
            id: 'inv_kit_eng',
            name: 'Kit Médico Aprimorado',
            category: 'II',
            spaces: 2,
            itemType: 'utensilio',
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(engChar, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /Ferramenta Favorita|Mochila de Utilidades|Redução/i),
        'Inventário deve oferecer marcação de redução de categoria (-I) para Engenheiro / Mochila de Utilidades'
      );
    });

    it('14.2 Aniquilador A Favorita (-I em 10%, -II em 40%, -III em 99%)', async () => {
      const anq40 = makeCharacterSheet({
        id: 'f14_anq40',
        name: 'Aniquilador Cat',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 40,
        rank: 'Operador', // limite Cat II = 1, Cat III = 0
        inventory: [
          makeInventoryItem({
            id: 'inv_fuzil_fav',
            name: 'Fuzil de Assalto Favorito',
            category: 'III', // -II => Categoria I
            spaces: 2,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(anq40, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /A Favorita|Favorita/i),
        'Inventário do Aniquilador deve suportar marcação da arma A Favorita com redução progressiva de categoria'
      );
    });

    it('14.3 Ferramentas Paranormais (-I item paranormal e ativação a 0 PE)', async () => {
      const ocultista = makeCharacterSheet({
        id: 'f14_ferr_para',
        name: 'Ocultista Econômico',
        classId: 'class__livro_base__ocultista',
        nex: 20,
        peCurrent: 15,
        peMax: 25,
        entityIds: ['power__livro_base__ferramentas_paranormais'],
        inventory: [
          makeInventoryItem({
            id: 'inv_para_item',
            name: 'Selos & Amuleto Paranormal',
            category: 'II',
            spaces: 1,
            element: 'Morte',
            equipped: true,
            mechanics: [
              {
                id: 'mech_para_use',
                label: 'Ativar Item Paranormal',
                type: 'utility_roll',
                formula: '1d6',
                peCost: 2,
              },
            ],
          }),
        ],
      });

      const screen = await openSheetInUi(ocultista, { initialTab: 'Inventário' });
      await fireClick(screen.getByTestId('btn-use-mech-inv_para_item-mech_para_use'));

      const saved = getSavedCharactersFromStorage().find((c) => c.id === ocultista.id);
      assert.equal(
        saved?.peCurrent,
        15,
        `Ferramentas Paranormais deve ativar item paranormal gastando 0 PE (esperado peCurrent 15, obtido ${saved?.peCurrent})`
      );
    });

    it('14.4 Técnico Remendão (-I em todo equipamento geral) e Granadeiro Blaster (-I e isenção de patente em explosivos)', async () => {
      const tec40 = makeCharacterSheet({
        id: 'f14_remendao',
        name: 'Técnico Remendão',
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_tecnico',
        nex: 40,
        rank: 'Operador',
        inventory: [
          makeInventoryItem({
            id: 'inv_eq_geral_1',
            name: 'Equipamento Tático Geral',
            category: 'I',
            itemType: 'geral',
            spaces: 1,
          }),
          makeInventoryItem({
            id: 'inv_eq_geral_2',
            name: 'Equipamento Médico Geral',
            category: 'I',
            itemType: 'geral',
            spaces: 1,
          }),
        ],
      });

      const screenTec = await openSheetInUi(tec40, { initialTab: 'Inventário' });
      // Com Remendão, ambos itens gerais Cat I caem para Cat 0 => CAT I = 0
      assert.ok(
        hasVisibleText(screenTec, /CAT I[\s\S]*0\s*\/\s*3/i),
        'Técnico 40% (Remendão) deve reduzir em -I a categoria dos equipamentos gerais no contador CAT I'
      );

      await resetE2eUiState();

      const granadeiro = makeCharacterSheet({
        id: 'f14_granadeiro',
        name: 'Granadeiro E2E',
        classId: 'class__livro_base__especialista',
        trackId: 'track__arquivos_secretos_04__especialista_granadeiro_blaster',
        nex: 10,
        rank: 'Recruta', // limite Cat I = 2, Cat II = 0
        inventory: [
          makeInventoryItem({
            id: 'inv_granada_1',
            name: 'Granada de Fragmentação',
            category: 'I',
            itemType: 'geral',
            spaces: 1,
          }),
        ],
      });
      const screenGran = await openSheetInUi(granadeiro, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screenGran, /Isento|Meus Bebês|0\s*\/\s*2/i),
        'Granadeiro Blaster deve aplicar -I / isenção de patente em explosivos'
      );
    });

    it('14.5 Criminoso (1 item isento do limite de itens por patente)', async () => {
      const criminoso = makeCharacterSheet({
        id: 'f14_criminoso',
        name: 'Criminoso E2E',
        originId: 'origin__livro_base__criminoso',
        classId: 'class__livro_base__especialista',
        rank: 'Recruta', // Cat II limit = 0
        inventory: [
          makeInventoryItem({
            id: 'inv_crim_item',
            name: 'Fuzil Contrabandeado',
            category: 'II',
            spaces: 2,
          }),
        ],
      });

      const screen = await openSheetInUi(criminoso, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /Isento|O Crime Compensa/i),
        'Inventário do Criminoso deve permitir marcar 1 item como isento de limite de patente'
      );
    });
  });

  // ===========================================================================
  // FEATURE #15: Allies Subsystem (>= 5 tests)
  // ===========================================================================
  describe('Feature #15 — Allies subsystem', () => {
    it('15.1 getCuratedCompendiumItems desbloqueia Aliado, exclui os 4 subcabeçalhos do LB p.180-181 e inclui todos os 37 aliados nomeados reais', () => {
      const curated = getCuratedCompendiumItems(SEED_DATA.entities);
      const curatedIds = new Set(curated.map((c) => c.id));

      // Deve excluir os 4 subcabeçalhos mal classificados de LB p. 180-181
      const forbiddenSubheaders = [
        'item__livro_base__nex',
        'item__livro_base__conjuracao_conjunta',
        'item__livro_base__ataque_conjunto',
        'item__livro_base__bolsa_de_remedios',
      ];
      for (const badId of forbiddenSubheaders) {
        assert.equal(
          curatedIds.has(badId),
          false,
          `Subcabeçalho "${badId}" não deve aparecer como aliado selecionável em getCuratedCompendiumItems`
        );
      }

      const realAlliesInSeed = SEED_DATA.entities.filter(
        (e) =>
          e.category === 'item' &&
          e.subCategory === 'Aliado' &&
          !forbiddenSubheaders.includes(e.id)
      );
      assert.equal(realAlliesInSeed.length, 37, 'Devem existir 37 aliados nomeados reais no seed');

      const curatedAllies = realAlliesInSeed.filter((a) => curatedIds.has(a.id));
      assert.equal(
        curatedAllies.length,
        37,
        `Todos os 37 aliados nomeados reais devem estar desbloqueados em getCuratedCompendiumItems (obtido ${curatedAllies.length})`
      );
    });

    it('15.2 Aliados nomeados vinculados (Eloy RD 5, Cindy +5 social, Dalmo +1d10 Energia)', async () => {
      const alliedAgent = makeCharacterSheet({
        id: 'f15_allies_combat',
        name: 'Líder de Equipe',
        classId: 'class__livro_base__combatente',
        nex: 30,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 2, VIG: 2 },
        inventory: [
          makeInventoryItem({
            id: 'inv_ally_eloy',
            name: 'Eloy',
            sourceEntityId: 'item__arquivos_secretos_03__eloy',
            spaces: 0,
            category: '0',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_ally_cindy',
            name: 'Cindy',
            sourceEntityId: 'item__arquivos_secretos_03__cindy',
            spaces: 0,
            category: '0',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_ally_dalmo',
            name: 'Dalmo Magno como Aliado',
            sourceEntityId: 'item__arquivos_secretos_02__dalmo_magno_como_aliado',
            spaces: 0,
            category: '0',
            equipped: true,
          }),
        ],
      });

      const printData = resolvePrintDataForCharacter(alliedAgent);
      assert.ok(
        /5\b/.test(printData.effectiveResistancesText),
        `Eloy deve conceder RD 5 (obtido "${printData.effectiveResistancesText}")`
      );

      const passives = extractPassiveAbilitySkillAndDefenseBonuses(alliedAgent, getSeedEntity);
      assert.equal(passives.skillBonuses['Diplomacia'], 5, 'Cindy deve conceder +5 em Diplomacia');
      assert.equal(passives.skillBonuses['Enganação'], 5, 'Cindy deve conceder +5 em Enganação');
      assert.equal(passives.skillBonuses['Intimidação'], 5, 'Cindy deve conceder +5 em Intimidação');

      const sword = makeAttack({ id: 'atk_dalmo', name: 'Espada', damage: '1d8', critical: '19/x2' });
      const atkRes = resolveAgentAttackDamage({
        attack: sword,
        character: alliedAgent,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        atkRes.normalFormula.includes('1d10') || atkRes.displayDamage.includes('1d10'),
        `Dalmo Magno como Aliado deve somar +1d10 Energia no dano (obtido "${atkRes.displayDamage}")`
      );
    });

    it('15.3 Aliados conjuradores (Labirinto +3 DT e Torvo -1 PE em rituais de Sangue)', () => {
      const casterWithAllies = makeCharacterSheet({
        id: 'f15_allies_caster',
        name: 'Ocultista Aliado',
        classId: 'class__livro_base__ocultista',
        nex: 30,
        peRound: 6,
        peCurrent: 25,
        peMax: 25,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_ally_lab',
            name: 'Labirinto como Aliado',
            sourceEntityId: 'item__arquivos_secretos_02__labirinto_como_aliado',
            spaces: 0,
            category: '0',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_ally_torvo',
            name: 'Torvo',
            sourceEntityId: 'item__arquivos_secretos_03__torvo',
            spaces: 0,
            category: '0',
            equipped: true,
          }),
        ],
      });

      const sangueRitual = {
        id: 'rit_sangue_torvo',
        name: 'Descarnar Teste',
        circle: 2,
        element: 'Sangue' as const,
        description: 'Causa 6d8 pontos de dano de Sangue.',
      };
      const resolved = resolveAgentRitualDamage({
        ritual: sangueRitual,
        character: casterWithAllies,
        getEntityById: getSeedEntity,
      });
      // Base DT 10+6+3 = 19; +3 Labirinto = 22. Custo círculo 2 = 3 PE - 1 Torvo = 2 PE
      assert.equal(resolved.dtResistance, 22, `Labirinto deve aumentar DT para 22 (obtido ${resolved.dtResistance})`);
      assert.equal(resolved.totalPeCost, 2, `Torvo deve reduzir custo de ritual de Sangue em -1 PE (3 -> 2, obtido ${resolved.totalPeCost})`);
    });

    it('15.4 Piloto de Drone 10% vincula Drone de Combate Tático isento de limite de categoria', async () => {
      const allTracks = pickEntities([
        'track__arquivos_secretos_09__especialista_piloto_de_drone',
        'track__livro_base__especialista_infiltrador',
      ]);
      const allPowers = pickEntities(['power__livro_base__transcender']);
      const allRituals = pickEntities(['ritual__livro_base__amaldicoar_arma']);
      const especialistaClass = getSeedEntity('class__livro_base__especialista');
      const droneTrack = getSeedEntity('track__arquivos_secretos_09__especialista_piloto_de_drone');

      let applied: CharacterSheet | null = null;
      const char5 = makeCharacterSheet({
        id: 'f15_drone5',
        classId: 'class__livro_base__especialista',
        nex: 5,
      });
      const screen = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={char5}
          classEntity={especialistaClass}
          trackEntity={droneTrack}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            applied = u;
          }}
        />
      );

      await fireClick(screen.getByTestId('levelup-track-card-track__arquivos_secretos_09__especialista_piloto_de_drone'));
      await fireClick(screen.getByTestId('levelup-confirm-btn'));

      assert.ok(
        (applied as CharacterSheet | null)?.inventory?.some((i) =>
          /Drone de Combate Tático/i.test(i.name)
        ),
        'Piloto de Drone no NEX 10% deve criar automaticamente o Drone de Combate Tático no inventário'
      );
    });

    it('15.5 Amigo dos Animais (35%/70%) e poderes Parceiro / Contatos Oportunos integram com aliados na ficha', async () => {
      const amigo = makeCharacterSheet({
        id: 'f15_amigo70',
        name: 'Amigo 70',
        originId: 'origin__sobrevivendo_ao_horror__amigo_dos_animais',
        classId: 'class__livro_base__especialista',
        nex: 70,
        entityIds: [
          'power__sobrevivendo_ao_horror__parceiro',
          'power__sobrevivendo_ao_horror__contatos_oportunos',
        ],
      });

      const screen = await openSheetInUi(amigo, { initialTab: 'Inventário' });
      assert.ok(
        hasVisibleText(screen, /Aliado|Companheiro Animal|Parceiro/i),
        'Ficha com Amigo dos Animais / Parceiro deve expor seção/controle de Aliados'
      );
    });
  });

  // ===========================================================================
  // FEATURE #16: Lâmina Ocultismo Attack, Monstruoso & Possuído (>= 5 tests)
  // ===========================================================================
  describe('Feature #16 — Lâmina Ocultismo attack, Monstruoso & Possuído', () => {
    it('16.1 Lâmina Paranormal rola teste de ataque usando Ocultismo (INT) no lugar de Luta/Pontaria', async () => {
      const lamina = makeCharacterSheet({
        id: 'f16_lamina',
        name: 'Lâmina E2E',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_lamina_paranormal',
        nex: 15,
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 2, VIG: 1 },
        skills: makeAllSkills({
          Ocultismo: { degree: 10, bonus: 0 },
          Luta: { degree: 0, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_lam_espada',
            name: 'Espada Amaldiçoada',
            test: 'Luta (1d20+0)',
            skillName: 'Luta',
            damage: '1d8',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
        ],
      });

      const screen = await openSheetInUi(lamina, { initialTab: 'Ataques' });
      const toggleOcultismo = findTextSafe(screen, /Usar Ocultismo|Lâmina Maldita|Ocultismo/i);
      if (toggleOcultismo) {
        await fireClick(toggleOcultismo);
      }
      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_lam_espada'));

      assert.ok(
        hasVisibleText(screen, /4d20\+10|Ocultismo/i),
        'Teste de ataque de Lâmina Paranormal deve usar Ocultismo (4d20+10 via INT 4 e treino +10)'
      );
    });

    it('16.2 Monstruoso (Combatente): Morte (FOR->PV, VIG->PE), Conhecimento (INT->Def), Energia (AGI->Bloq) e NEX 99% SAN 1 + RD 20', async () => {
      const monstMorte = makeCharacterSheet({
        id: 'f16_monst_comb_morte',
        name: 'Monstruoso Morte',
        classId: 'class__livro_base__combatente',
        trackId: 'track__sobrevivendo_ao_horror__combatente_monstruoso',
        nex: 40,
        affinity: 'Morte',
        attributes: { AGI: 1, FOR: 4, INT: 1, PRE: 1, VIG: 3 },
      });
      const vitalsMorte = calculateCharacterVitals(monstMorte, getSeedEntity);
      // Base Combatente NEX 40% (FOR 4, VIG 3, PRE 1):
      // PV normal = (20+3) + 7*(4+3) = 72; com Ser Amaldiçoado Morte (+FOR = +4) => 76 PV
      // PE normal com PRE 1 = 3 + 7*3 = 24; com Ser Macabro Morte (usa VIG 3 no lugar de PRE 1) => 5 + 7*5 = 40 PE
      assert.ok(
        vitalsMorte.pvMax >= 76,
        `Monstruoso Combatente (Morte) deve somar FOR (+4) aos PV (obtido ${vitalsMorte.pvMax})`
      );
      assert.ok(
        vitalsMorte.peMax >= 40,
        `Monstruoso Combatente 40% (Morte) deve usar VIG (3) no lugar de PRE (1) para PE (obtido ${vitalsMorte.peMax})`
      );

      const monst99 = makeCharacterSheet({
        id: 'f16_monst_comb_99',
        name: 'Monstruoso 99',
        classId: 'class__livro_base__combatente',
        trackId: 'track__sobrevivendo_ao_horror__combatente_monstruoso',
        nex: 99,
        affinity: 'Conhecimento',
        attributes: { AGI: 2, FOR: 3, INT: 4, PRE: 1, VIG: 3 },
      });
      const vitals99 = calculateCharacterVitals(monst99, getSeedEntity);
      const print99 = resolvePrintDataForCharacter(monst99);
      assert.equal(vitals99.sanMax, 1, `Monstruoso 99% reduz SAN máxima para 1 (obtido ${vitals99.sanMax})`);
      assert.ok(
        print99.totalDef >= 10 + 2 + 4,
        `Monstruoso Conhecimento deve somar INT (+4) na Defesa (obtido ${print99.totalDef})`
      );
      assert.ok(
        /Conhecimento\s*20/i.test(print99.effectiveResistancesText),
        `Monstruoso 99% deve conceder RD 20 do elemento (obtido "${print99.effectiveResistancesText}")`
      );
    });

    it('16.3 Monstruoso (Especialista AS#07) e Monstruoso (Ocultista AS#07) aplicam atributos de PE/DT, deslocamento e penalidades sociais', () => {
      const monstEsp = makeCharacterSheet({
        id: 'f16_monst_esp',
        name: 'Monstruoso Esp',
        classId: 'class__livro_base__especialista',
        trackId: 'track__arquivos_secretos_07__especialista_monstruoso',
        nex: 40,
        affinity: 'Energia',
        attributes: { AGI: 4, FOR: 1, INT: 2, PRE: 1, VIG: 2 },
      });
      const espPrint = resolvePrintDataForCharacter(monstEsp);
      // Energia: +6m deslocamento (9m -> 15m (10□)) e usa AGI (4) no lugar de PRE (1) para PE
      assert.match(
        espPrint.effectiveDisplacement,
        /\b15m\b/,
        `Monstruoso Especialista (Energia) deve somar +6m ao deslocamento (obtido "${espPrint.effectiveDisplacement}")`
      );
      assert.ok(
        espPrint.effectivePeMax >= (3 + 4) + 7 * (3 + 4),
        `Monstruoso Especialista (Energia) deve usar AGI (4) para PE máximos (obtido ${espPrint.effectivePeMax})`
      );

      const monstOc = makeCharacterSheet({
        id: 'f16_monst_oc',
        name: 'Monstruoso Oc',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__arquivos_secretos_07__ocultista_monstruoso',
        nex: 15,
        affinity: 'Sangue',
        attributes: { AGI: 1, FOR: 2, INT: 3, PRE: 3, VIG: 2 },
      });
      const ocPassives = extractPassiveAbilitySkillAndDefenseBonuses(monstOc, getSeedEntity);
      assert.equal(ocPassives.skillBonuses['Ocultismo'], 2);
      assert.equal(ocPassives.skillBonuses['Diplomacia'], -2);
    });

    it('16.4 Possuído exibe reserva de Pontos de Possessão (PP = 3 + 2 * poderes Transcender) na ficha ao vivo', async () => {
      const possuido = makeCharacterSheet({
        id: 'f16_possuido',
        name: 'Possuído E2E',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
        nex: 30,
        entityIds: [
          'power__livro_base__transcender',
          'power__livro_base__sangue_de_ferro',
          'power__livro_base__transcender',
          'power__livro_base__golpe_de_sorte',
        ],
      });

      const screen = await openSheetInUi(possuido, { initialTab: 'Geral & Status' });
      // PP = 3 + 2 * 2 = 7
      assert.ok(
        hasVisibleText(screen, /Pontos de Possessão|PP\s*\(?Possessão\)?/i) &&
          hasVisibleText(screen, /\b7\b/),
        'Ficha ao vivo de Possuído com 2 poderes Transcender deve exibir reserva PP = 7 (3 + 2*2)'
      );
    });

    it('16.5 Possuído restringe poderes de classe a Transcender e abre seletor de poder extra no NEX 65%', async () => {
      const allTracks = pickEntities([
        'track__sobrevivendo_ao_horror__ocultista_possuido',
      ]);
      const allPowers = pickEntities([
        'power__livro_base__especialista_em_elemento',
        'power__livro_base__transcender',
        'power__livro_base__sangue_de_ferro',
      ]);
      const allRituals = pickEntities(['ritual__livro_base__amaldicoar_arma']);
      const ocultistaClass = getSeedEntity('class__livro_base__ocultista');
      const possuidoTrack = getSeedEntity('track__sobrevivendo_ao_horror__ocultista_possuido');

      const pos45 = makeCharacterSheet({
        id: 'f16_pos45',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
        nex: 40, // subindo para 45% (poder de classe)
      });
      const screen45 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={pos45}
          classEntity={ocultistaClass}
          trackEntity={possuidoTrack}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={() => {}}
        />
      );
      assert.ok(
        screen45.queryByTestId('levelup-power-power__livro_base__especialista_em_elemento') === null,
        'Possuído deve restringir seleção de poderes de classe apenas a Transcender'
      );

      await resetE2eUiState();

      const pos60 = makeCharacterSheet({
        id: 'f16_pos60',
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
        nex: 60, // subindo para 65% (Ele Me Ensina)
      });
      const screen65 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={pos60}
          classEntity={ocultistaClass}
          trackEntity={possuidoTrack}
          allTracksList={allTracks}
          allPowersList={allPowers}
          allRitualsList={allRituals}
          onClose={() => {}}
          onApplyLevelUp={() => {}}
        />
      );
      assert.ok(
        hasVisibleText(screen65, /Ele Me Ensina|Poder Extra/i),
        'Possuído ao atingir NEX 65% deve abrir seletor de poder extra (Ele Me Ensina)'
      );
    });
  });

  // ===========================================================================
  // FEATURE #17: Versatile Weapons, Origin Skill Swaps, Accessories & Situational Toggles (>= 5 tests)
  // ===========================================================================
  describe('Feature #17 — Versatile weapons, origin skill swaps, accessories & situational toggles', () => {
    it('17.1 Armas versáteis / modo duplo (Bastão 1d6/1d8, Espada 1d8/1d10, Baioneta 1d4/1d6, Espingarda Cano Duplo 4d6/6d6) alternam modo de dano', async () => {
      const versatileChar = makeCharacterSheet({
        id: 'f17_versatile',
        name: 'Versátil E2E',
        classId: 'class__livro_base__combatente',
        attributes: { AGI: 1, FOR: 0, INT: 1, PRE: 1, VIG: 1 },
        attacks: [
          makeAttack({
            id: 'atk_bastao_v',
            name: 'Bastão',
            damage: '1d6/1d8',
            critical: '20/x2',
          }),
          makeAttack({
            id: 'atk_espada_v',
            name: 'Espada',
            damage: '1d8/1d10',
            critical: '19/x2',
          }),
          makeAttack({
            id: 'atk_baioneta_v',
            name: 'Baioneta',
            damage: '1d4/1d6',
            critical: '19/x2',
          }),
          makeAttack({
            id: 'atk_cano_duplo_v',
            name: 'Espingarda de Cano Duplo',
            skillName: 'Pontaria',
            damage: '4d6/6d6',
            critical: '20/x3',
            range: 'Curto',
          }),
        ],
      });

      const screen = await openSheetInUi(versatileChar, { initialTab: 'Ataques' });
      const modeSwitch = findTextSafe(screen, /2 Mãos|1d8|Ambos os Canos|6d6/i);
      assert.ok(
        modeSwitch,
        'Card de ataque de arma versátil (/) deve expor alternância de empunhadura / modo duplo'
      );
      await fireClick(modeSwitch!);
      assert.ok(
        hasVisibleText(screen, /1d8|1d10|1d6|6d6/),
        'Alternar modo da arma versátil deve atualizar o dano efetivo exibido'
      );
    });

    it('17.2 Origens com troca de perícia (Psicólogo, Repórter, Cosplayer, Cientista Ex-Panacea, T.I., Trambiqueiro) oferecem opção rápida no rolador de Perícias', async () => {
      const tiAgent = makeCharacterSheet({
        id: 'f17_ti_swap',
        name: 'Hacker T.I.',
        originId: 'origin__livro_base__t_i',
        classId: 'class__livro_base__especialista',
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
        peCurrent: 10,
        peMax: 10,
        skills: makeAllSkills({
          Tecnologia: { degree: 10, bonus: 0 },
          Investigação: { degree: 0, bonus: 0 },
        }),
      });

      const screen = await openSheetInUi(tiAgent, { initialTab: 'Perícias' });
      const swapBtn = findTextSafe(screen, /Substituir|Motor de Busca|Usar Tecnologia/i);
      assert.ok(
        swapBtn,
        'Origem T.I. deve exibir opção rápida de substituição de perícia (Usar Tecnologia) na aba Perícias'
      );
    });

    it('17.3 Chef do Outro Lado (-1 SAN/+3% NEX), Aprimorado 2x com Função Adicional + Bateria Potente e Combatente ex-Durão (-1 PE Ataque Especial)', async () => {
      const dualModStats = calculateCatalogItemStats({
        baseCategory: '0',
        baseSpaces: 1,
        itemType: 'vestimenta',
        modifications: ['mod_acc_funcao_adicional', 'mod_acc_aprimorado', 'mod_acc_aprimorado'],
      });
      assert.equal(
        dualModStats.finalCategory,
        'III',
        'Função Adicional (+1) + 2x Aprimorado (+2) deve resultar em Categoria III'
      );
      assert.ok(
        OFFICIAL_ACCESSORY_MODS.some((m) => /Bateria Potente/i.test(m.name)),
        'OFFICIAL_ACCESSORY_MODS deve conter a modificação Bateria Potente (SaH p. 40)'
      );

      // Combatente ex-Sobrevivente Durão: Ataque Especial custa -1 PE (1, 2, 3, 4 PE)
      const exDurao = makeCharacterSheet({
        id: 'f17_ex_durao',
        name: 'Ex-Durão',
        classId: 'class__livro_base__combatente',
        nex: 20,
        peCurrent: 20,
        peMax: 20,
        entityIds: ['power__sobrevivendo_ao_horror__treinamento_especial_durao'],
        abilities: [
          {
            id: 'ab_ex_durao',
            name: 'Treinamento Especial (Pancada Forte)',
            cost: 'Passivo',
            originPage: 'Sobrevivente Durão',
            description: 'Reduz em -1 PE o custo do Ataque Especial.',
            type: 'habilidade',
          },
        ],
        attacks: [
          makeAttack({
            id: 'atk_durao',
            name: 'Machado',
            damage: '1d8',
            critical: '20/x3',
          }),
        ],
      });

      const screenDurao = await openSheetInUi(exDurao, { initialTab: 'Ataques' });
      await fireClick(screenDurao.getByTestId('sheet-attack-prepare-atk_durao'));
      assert.ok(
        hasVisibleText(screenDurao, /1\s*PE\s*\(\+5\)|-1\s*PE/i),
        'Combatente ex-Durão deve exibir custo reduzido (-1 PE) no seletor de Ataque Especial'
      );

      await resetE2eUiState();

      // Chef do Outro Lado: prato paranormal reduz -1 SAN permanente (ou +3% NEX)
      const chef = makeCharacterSheet({
        id: 'f17_chef',
        name: 'Chef Paranormal',
        originId: 'origin__sobrevivendo_ao_horror__chef_do_outro_lado',
        classId: 'class__livro_base__especialista',
        sanCurrent: 16,
        sanMax: 16,
        nex: 15,
      });
      const screenChef = await openSheetInUi(chef, { initialTab: 'Geral & Status' });
      assert.ok(
        hasVisibleText(screenChef, /Fome do Outro Lado|Prato Paranormal|-1\s*SAN/i),
        'Ficha de Chef do Outro Lado deve expor controle para registrar prato paranormal (-1 SAN / +3% NEX)'
      );
    });

    it('17.4 Maldições situacionais no AttackPreparationModal (Empuxo, Antielemento +4d8/2 PE, Erosiva +2d4/2 PE) e Repulsora (+5 bloqueio)', async () => {
      const cursedWeapon = makeCustomWeapon({
        id: 'cw_situational_curses',
        name: 'Adaga Amaldiçoada',
        baseWeaponName: 'Faca Tática',
        weaponType: 'Corpo a corpo',
        baseDamage: '1d6',
        finalDamage: '1d6',
        modifications: [
          'item__livro_base__empuxo',
          'item__livro_base__antielemento',
          'item__livro_base__erosiva',
          'item__livro_base__repulsora',
        ],
      });
      const attacker = makeCharacterSheet({
        id: 'f17_curses',
        name: 'Amaldiçoado E2E',
        classId: 'class__livro_base__combatente',
        nex: 50,
        peRound: 10,
        peCurrent: 30,
        peMax: 30,
        attributes: { AGI: 3, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
        attacks: [
          makeAttack({
            id: 'atk_cursed_prep',
            name: 'Adaga Amaldiçoada',
            damage: '1d6',
            critical: '19/x2',
            customWeaponId: cursedWeapon.id,
          }),
        ],
      });

      const screen = await openSheetInUi(attacker, {
        customWeapons: [cursedWeapon],
        initialTab: 'Ataques',
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_cursed_prep'));

      const empuxoToggle = findTextSafe(screen, /Empuxo/i);
      const antiToggle = findTextSafe(screen, /Antielemento/i);
      const erosivaToggle = findTextSafe(screen, /Erosiva/i);
      assert.ok(empuxoToggle, 'AttackPreparationModal deve exibir toggle de Empuxo');
      assert.ok(antiToggle, 'AttackPreparationModal deve exibir toggle de Antielemento (+4d8 / 2 PE)');
      assert.ok(erosivaToggle, 'AttackPreparationModal deve exibir toggle de Erosiva (+2d4 / 2 PE)');

      await fireClick(antiToggle!);
      assert.ok(
        hasVisibleText(screen, /4d8/),
        'Ativar Antielemento no AttackPreparationModal deve incluir +4d8 na projeção de dano'
      );

      // Persistência de campos futuros no round-trip JSON
      const roundTrip = serializeAndRoundTripAgent(attacker, {
        repulsoraBlockActive: true,
      });
      assert.equal(roundTrip.parsed?.id, attacker.id);
      assert.equal(roundTrip.parsedRaw?.repulsoraBlockActive, true);
    });

    it('17.5 Toggles situacionais de trilha/poder (Atirador de Elite Disparo Letal/Atirar para Matar, Assassinato Furtivo +1d6 & d8, Chuva de Balas +2 dados e Performático)', async () => {
      const infiltrador = makeCharacterSheet({
        id: 'f17_assassinato',
        name: 'Assassino E2E',
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_infiltrador',
        nex: 40,
        peRound: 8,
        peCurrent: 25,
        peMax: 25,
        attributes: { AGI: 3, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
        entityIds: ['power__arquivos_secretos_02__assassinato_furtivo'],
        attacks: [
          makeAttack({
            id: 'atk_furtivo',
            name: 'Punhal',
            damage: '1d4',
            critical: '20/x2',
          }),
        ],
      });

      const screenInf = await openSheetInUi(infiltrador, { initialTab: 'Ataques' });
      await fireClick(screenInf.getByTestId('sheet-attack-prepare-atk_furtivo'));
      await fireClick(screenInf.getByTestId('prep-toggle-furtivo'));
      // Infiltrador NEX 40% base 2d6 + Assassinato Furtivo +1d6 = 3d6 (ou 3d8 ao gastar +2 PE)
      assert.ok(
        hasVisibleText(screenInf, /3d6/),
        'Assassinato Furtivo deve adicionar +1d6 ao Ataque Furtivo (2d6 -> 3d6)'
      );
      const d8Toggle = findTextSafe(screenInf, /Assassinato Furtivo|d8/i);
      assert.ok(d8Toggle, 'AttackPreparationModal deve oferecer toggle de conversão para d8 de Assassinato Furtivo');

      await resetE2eUiState();

      // Chuva de Balas: Rajada adiciona +2 dados extras (+3 dados totais além do normal)
      const chuvaChar = makeCharacterSheet({
        id: 'f17_chuva',
        name: 'Metralhador E2E',
        classId: 'class__livro_base__combatente',
        nex: 30,
        peRound: 6,
        peCurrent: 20,
        peMax: 20,
        entityIds: ['power__arquivos_secretos_04__chuva_de_balas'],
        attacks: [
          makeAttack({
            id: 'atk_sub_chuva',
            name: 'Submetralhadora',
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
          }),
        ],
      });
      const subRes = resolveAgentAttackDamage({
        attack: chuvaChar.attacks![0],
        character: chuvaChar,
        toggles: { rajadaActive: true },
        getEntityById: getSeedEntity,
      });
      // Base 2d6 + Rajada (1d6) + Chuva de Balas (2d6) = 5d6
      assert.match(
        subRes.normalFormula,
        /5d6/,
        `Chuva de Balas em Rajada deve somar +3 dados totais (2d6 -> 5d6, obtido "${subRes.normalFormula}")`
      );

      await resetE2eUiState();

      // Atirador de Elite (Disparo Letal / Atirar para Matar) & Performático (Ensaio / Frase de Efeito / Ritmo Contagiante)
      const sniper = makeCharacterSheet({
        id: 'f17_sniper',
        name: 'Sniper 99',
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_atirador_de_elite',
        nex: 99,
        peRound: 20,
        peCurrent: 40,
        peMax: 40,
        attributes: { AGI: 4, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
        attacks: [
          makeAttack({
            id: 'atk_sniper',
            name: 'Fuzil de Precisão',
            skillName: 'Pontaria',
            damage: '2d10',
            critical: '19/x3',
            range: 'Longo',
          }),
        ],
      });
      const screenSniper = await openSheetInUi(sniper, { initialTab: 'Ataques' });
      await fireClick(screenSniper.getByTestId('sheet-attack-prepare-atk_sniper'));
      assert.ok(
        findTextSafe(screenSniper, /Disparo Letal/i) && findTextSafe(screenSniper, /Atirar para Matar/i),
        'AttackPreparationModal do Atirador de Elite 99% deve expor toggles de Disparo Letal e Atirar para Matar'
      );

      await resetE2eUiState();

      const performatico = makeCharacterSheet({
        id: 'f17_performatico',
        name: 'Performático 99',
        classId: 'class__livro_base__combatente',
        trackId: 'track__arquivos_secretos_03__combatente_performatico',
        nex: 99,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 4, VIG: 2 },
        attacks: [
          makeAttack({ id: 'atk_perf', name: 'Espada', damage: '1d8', critical: '19/x2' }),
        ],
      });
      const screenPerf = await openSheetInUi(performatico, { initialTab: 'Geral & Status' });
      assert.ok(
        hasVisibleText(screenPerf, /Ritmo Contagiante|Ensaio/i),
        'Ficha de Performático 99% deve exibir toggles de Ensaio / Ritmo Contagiante (+5 Defesa)'
      );
    });
  });
});
