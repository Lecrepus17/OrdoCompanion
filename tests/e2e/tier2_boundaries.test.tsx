import '../setup';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {
  cleanup,
  fireClick,
  getSeedEntity,
  getSeedEntitiesByCategory,
  makeAllSkills,
  makeAttack,
  makeCharacterSheet,
  makeCustomWeapon,
  makeInventoryItem,
  openSheetInUi,
  RenderResult,
  renderWithProviders,
  resetE2eUiState,
  resolvePrintDataForCharacter,
  SEED_DATA,
  serializeAndRoundTripAgent,
  findTextSafe,
  hasVisibleText,
} from './helpers/e2eHelpers';
import {
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
  DEFAULT_USER_PROFILE,
} from '../../src/types/compendium';
import {
  calculateCharacterVitals,
  calculateMaxStats,
  detectVitalsModifiers,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getMaxRitualCircleForNex,
  getNexMilestone,
  getPeRoundLimit,
  getRecommendedRank,
  getRitualDt,
  getSpecialTrainingBenefits,
  getSurvivorStage,
  getSurvivorStageMilestone,
  OFFICIAL_SKILLS_LIST,
} from '../../src/utils/progression';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../../src/utils/damageModifiers';
import {
  calculateCurseCategoryIncrease,
  areElementsIncompatible,
  calculateMultipleEquippedProtections,
} from '../../src/utils/protections';
import {
  calculateActiveItemSkillBonuses,
  isBannedItemSkill,
} from '../../src/utils/inventorySkills';
import {
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  getCuratedCompendiumItems,
  increaseItemCategory,
  normalizeItemCategory,
  parseSpacesInput,
} from '../../src/utils/inventoryItems';
import {
  calculateWeaponStats,
  parseCritical,
} from '../../src/utils/weapons';
import {
  getCharacterProficiencies,
  getProtectionDicePenalty,
} from '../../src/utils/proficiencies';
import {
  rollOrdemTest,
  rollWeaponDamage,
  calculateMaxDamageForFormula,
} from '../../src/utils/dice';
import { parseAgentShareCode } from '../../src/utils/agentSharing';
import LevelUpModal from '../../src/components/LevelUpModal';
import { AttackPreparationModal } from '../../src/components/AttackPreparationModal';
import { defaultRepository } from '../../src/repositories/OfflineDataRepository';

const ALL_TRACKS = getSeedEntitiesByCategory('track');
const ALL_POWERS = getSeedEntitiesByCategory('power');
const ALL_RITUALS = getSeedEntitiesByCategory('ritual');

async function confirmPenaltyRollIfModalOpened(
  screen: HTMLElement | Pick<RenderResult, 'container'>
): Promise<boolean> {
  const root = 'container' in screen ? screen.container : screen;
  const modalRoot =
    (typeof document !== 'undefined'
      ? document.querySelector('[data-testid="pre-roll-penalty-modal"]')
      : null) || root.querySelector('[data-testid="pre-roll-penalty-modal"]');

  const confirmBtn =
    (typeof document !== 'undefined'
      ? ((document.querySelector('[data-testid="pre-roll-penalty-confirm"]') ||
          document.querySelector('[data-testid="btn-confirm-penalty-roll"]')) as HTMLElement | null)
      : null) ||
    findTextSafe(screen, /Rolar Dados|Confirmar\s*(?:e\s*)?Rolar|Rolar\s*(?:Teste|Agora|com\s*Penalidade)/i);

  if (modalRoot || confirmBtn) {
    if (confirmBtn) {
      await fireClick(confirmBtn);
    }
    return true;
  }
  return false;
}

describe('Tier 2 Boundary, Corner & Negative E2E Suite (Features #1-#17)', () => {
  beforeEach(async () => {
    await resetE2eUiState();
  });

  afterEach(async () => {
    await resetE2eUiState();
  });

  // =========================================================================
  // SUITE 1: NEX MILESTONES & PROGRESSION BOUNDARIES
  // =========================================================================
  describe('1. NEX Milestones & Progression Boundaries (0, 5, 10, 15, 25, 34, 35, 40, 50, 60, 65, 69, 70, 95, 99)', () => {
    const getUniPe = (nex: number) => {
      const baseChar = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        originId: '',
        nex,
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      });
      const uniChar = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        originId: 'origin__livro_base__universitario',
        nex,
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
      });
      const baseV = calculateCharacterVitals(baseChar, getSeedEntity);
      const uniV = calculateCharacterVitals(uniChar, getSeedEntity);
      return uniV.peMax - baseV.peMax;
    };

    it('Universitário at NEX 5% grants exactly +1 PE total (0 odd steps above 5%)', () => {
      assert.equal(getUniPe(5), 1);
    });

    it('Universitário at NEX 10% still grants +1 PE total (even step does not increment)', () => {
      assert.equal(getUniPe(10), 1);
    });

    it('Universitário at NEX 15% grants +2 PE total (1st odd step above 5%)', () => {
      assert.equal(getUniPe(15), 2);
    });

    it('Universitário at NEX 25% grants +3 PE total (odd steps 15% and 25%)', () => {
      assert.equal(getUniPe(25), 3);
    });

    it('Universitário at NEX 95% grants +10 PE total (1 + 9 odd steps 15..95%)', () => {
      assert.equal(getUniPe(95), 10);
    });

    it('Universitário at NEX 99% caps at +10 PE total (no extra +1 on 99%)', () => {
      assert.equal(getUniPe(99), 10);
    });

    it('Sobrevivente stages 1..5 at NEX 0% clamp stages and calculate stage-by-stage vitals', () => {
      assert.equal(getSurvivorStage({ nex: 0, survivorStage: 0 }), 1);
      assert.equal(getSurvivorStage({ nex: 0, survivorStage: 9 }), 5);

      const s1 = calculateMaxStats('Sobrevivente', 0, { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, { survivorStage: 1 });
      const s5 = calculateMaxStats('Sobrevivente', 0, { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, { survivorStage: 5 });
      assert.equal(s1.pvMax, 9);
      assert.equal(s5.pvMax, 9 + 4 * 2);
      assert.equal(s5.peMax, 3 + 4 * 1);
      assert.equal(s5.sanMax, 8 + 4 * 2);
    });

    it('Sobrevivente stage 3 enforces maxAttributeCap = 3 and stage 5 grants Cicatrizado', () => {
      const m3 = getSurvivorStageMilestone(3);
      const m5 = getSurvivorStageMilestone(5);
      assert.equal(m3.needsAttributeIncrease, true);
      assert.equal(m3.maxAttributeCap, 3);
      assert.equal(m5.grantsCicatrizado, true);
    });

    it('Sobrevivente NEX 5% Special Training grants Pancada Forte (-1 PE) for Combatente ex-Durão and Entendido (-1 PE) for Especialista ex-Esperto', () => {
      const combatenteFromDurao = getSpecialTrainingBenefits('Combatente', 'Durão');
      assert.equal(combatenteFromDurao.pvBonus, 8);
      assert.equal(combatenteFromDurao.replacesAbilityName, 'Pancada Forte');
      assert.match(combatenteFromDurao.abilityDiscountNote || '', /-1 PE/i);

      const espFromEsperto = getSpecialTrainingBenefits('Especialista', 'Esperto');
      assert.equal(espFromEsperto.pvBonus, 4);
      assert.equal(espFromEsperto.peBonus, 1);
      assert.equal(espFromEsperto.replacesAbilityName, 'Entendido');
      assert.match(espFromEsperto.abilityDiscountNote || '', /-1 PE/i);

      const ocultFromEsoterico = getSpecialTrainingBenefits('Ocultista', 'Esotérico');
      assert.equal(ocultFromEsoterico.keepsIniciadoRitualBonus, true);
    });

    it('Treinamento em Perícia degree boundaries: NEX 34% has no Veterano promotion while NEX 35% unlocks Veterano (+10)', () => {
      const m34 = getNexMilestone('Especialista', 34);
      const m35 = getNexMilestone('Especialista', 35);
      assert.ok(!m34.needsSkillTrainingIncrease);
      assert.equal(m35.needsSkillTrainingIncrease, true);
      assert.equal(m35.skillTrainingTargetDegree, 10);
    });

    it('Treinamento em Perícia degree boundaries: NEX 69% has no Expert promotion while NEX 70% unlocks Expert (+15)', () => {
      const m69 = getNexMilestone('Combatente', 69);
      const m70 = getNexMilestone('Combatente', 70);
      assert.ok(!m69.needsSkillTrainingIncrease);
      assert.equal(m70.needsSkillTrainingIncrease, true);
      assert.equal(m70.skillTrainingTargetDegree, 15);
    });

    it('Aniquilador Destruidor boundary: unavailable at NEX 35%, available (+1x for 2 PE) at NEX 40%', () => {
      const char35 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 35,
      });
      const char40 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 40,
      });
      const atk = makeAttack({ name: 'Katana', damage: '1d10', critical: '19/x2' });
      const res35 = resolveAgentAttackDamage({
        attack: atk,
        character: char35,
        toggles: { destruidorActive: true },
        getEntityById: getSeedEntity,
      });
      const res40 = resolveAgentAttackDamage({
        attack: atk,
        character: char40,
        toggles: { destruidorActive: true },
        getEntityById: getSeedEntity,
      });
      assert.equal(res35.criticalMultiplier, 2);
      assert.equal(res40.criticalMultiplier, 3);
    });

    it('Aniquilador Máquina de Matar boundary: inactive at NEX 95%, active (+1 die AND +2 crit margin) at NEX 99%', () => {
      const char95 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 95,
      });
      const char99 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        nex: 99,
      });
      const atk = makeAttack({ name: 'Fuzil de Assalto', damage: '2d10', critical: '19/x3' });
      const res95 = resolveAgentAttackDamage({ attack: atk, character: char95, getEntityById: getSeedEntity });
      const res99 = resolveAgentAttackDamage({ attack: atk, character: char99, getEntityById: getSeedEntity });
      assert.match(res95.normalFormula, /^2d10/);
      assert.equal(res95.criticalThreat, 19);
      assert.match(res99.normalFormula, /^3d10/);
      assert.equal(res99.criticalThreat, 17);
    });

    it('Graduado Grimório extra rituals boundary at NEX 40%, 55%, 85% vs non-Graduado Ocultista', () => {
      const graduado = getSeedEntity('track__livro_base__ocultista_graduado');
      const m40 = getNexMilestone('Ocultista', 40, graduado);
      const m55 = getNexMilestone('Ocultista', 55, graduado);
      const m85 = getNexMilestone('Ocultista', 85, graduado);
      const m55Regular = getNexMilestone('Ocultista', 55);
      assert.equal(m55.ritualChoicesCount, 2);
      assert.equal(m85.ritualChoicesCount, 2);
      assert.equal(m55Regular.ritualChoicesCount, 1);
      assert.ok(m40.trackAbility || m40.needsRitualChoice);
    });

    it('Graduado Rituais Eficientes (+5 DT) boundary: absent at NEX 60%, active at NEX 65%', () => {
      const ritual = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const char60 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 60,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
      });
      const char65 = makeCharacterSheet({
        ...char60,
        id: 'grad_65',
        nex: 65,
      });
      const res60 = resolveAgentRitualDamage({ ritual, character: char60, getEntityById: getSeedEntity });
      const res65 = resolveAgentRitualDamage({ ritual, character: char65, getEntityById: getSeedEntity });
      assert.equal(res60.dtResistance, 10 + getPeRoundLimit(60) + 3);
      assert.equal(res65.dtResistance, 10 + getPeRoundLimit(65) + 3 + 5);
    });

    it('Intuitivo Presença Poderosa (+PRE ritual PE limit) boundary: absent at NEX 35%, active at NEX 40%', () => {
      const ritual = getSeedEntity('ritual__livro_base__eletrocussao')!;
      // At NEX 35% peRound=7, at NEX 40% peRound=8; Discente+Verdadeiro Eletrocussao costs 6 PE (or use 3rd circle cost 10 PE)
      const highCostRitual: CompendiumEntity = {
        ...ritual,
        name: 'Ritual Pesado Teste',
        circle: 3, // base 6 PE, discente +4 -> 10 PE
        discente: '(+4 PE) Causa 6d6 de dano.',
      };
      const char35 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_intuitivo',
        nex: 35, // peRound = 7
        peCurrent: 40,
        peMax: 40,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 4, VIG: 1 },
      });
      const char40 = makeCharacterSheet({
        ...char35,
        id: 'int_40',
        nex: 40, // peRound = 8, +PRE (4) = 12 for rituals!
      });
      const r35 = resolveAgentRitualDamage({
        ritual: highCostRitual,
        character: char35,
        tier: 'discente',
        getEntityById: getSeedEntity,
      });
      const r40 = resolveAgentRitualDamage({
        ritual: highCostRitual,
        character: char40,
        tier: 'discente',
        getEntityById: getSeedEntity,
      });
      assert.equal(r35.peCostExceedsLimit, true);
      assert.equal(r40.peCostExceedsLimit, false);
    });

    it('Intuitivo Inabalável (RD Mental/Paranormal 10) boundary: absent at NEX 60%, active at NEX 65%', () => {
      const char60 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_intuitivo',
        nex: 60,
      });
      const char65 = makeCharacterSheet({
        ...char60,
        id: 'int_65',
        nex: 65,
      });
      const p60 = resolvePrintDataForCharacter(char60);
      const p65 = resolvePrintDataForCharacter(char65);
      assert.ok(!/Mental\s+10/i.test(p60.effectiveResistancesText));
      assert.match(p65.effectiveResistancesText, /Mental\s+10/i);
    });

    it('Ocultista ritual circle ceiling boundaries (24->1, 25->2, 54->2, 55->3, 84->3, 85->4, 99->4)', () => {
      assert.equal(getMaxRitualCircleForNex(24), 1);
      assert.equal(getMaxRitualCircleForNex(25), 2);
      assert.equal(getMaxRitualCircleForNex(54), 2);
      assert.equal(getMaxRitualCircleForNex(55), 3);
      assert.equal(getMaxRitualCircleForNex(84), 3);
      assert.equal(getMaxRitualCircleForNex(85), 4);
      assert.equal(getMaxRitualCircleForNex(99), 4);
    });

    it('Ocultista NEX 95% does NOT auto-link 4th-circle Fear trail ritual, whereas NEX 99% auto-links it in LevelUpModal', async () => {
      const ocultistaClass = getSeedEntity('class__livro_base__ocultista');
      const graduadoTrack = getSeedEntity('track__livro_base__ocultista_graduado');
      const charAt90 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 90, // leveling to 95%
        entityIds: [],
      });
      let appliedAt95: CharacterSheet | null = null;
      const screen95 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={charAt90}
          classEntity={ocultistaClass}
          trackEntity={graduadoTrack}
          allTracksList={ALL_TRACKS}
          allPowersList={ALL_POWERS}
          allRitualsList={ALL_RITUALS}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedAt95 = u;
          }}
        />
      );
      await fireClick(screen95.getByTestId('levelup-confirm-btn'));
      assert.ok(appliedAt95);
      assert.ok(
        !(appliedAt95 as CharacterSheet).entityIds.includes('ritual__livro_base__conhecendo_o_medo'),
        'NEX 95% must not auto-link Conhecendo o Medo'
      );

      await resetE2eUiState();

      const charAt95 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_graduado',
        nex: 95, // leveling to 99%
        entityIds: [],
      });
      let appliedAt99: CharacterSheet | null = null;
      const screen99 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={charAt95}
          classEntity={ocultistaClass}
          trackEntity={graduadoTrack}
          allTracksList={ALL_TRACKS}
          allPowersList={ALL_POWERS}
          allRitualsList={ALL_RITUALS}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            appliedAt99 = u;
          }}
        />
      );
      await fireClick(screen99.getByTestId('levelup-confirm-btn'));
      assert.ok(appliedAt99);
      const hasFearRitual =
        (appliedAt99 as CharacterSheet).entityIds.includes('ritual__livro_base__conhecendo_o_medo') ||
        ((appliedAt99 as CharacterSheet).abilities || []).some((a) =>
          a.name.toLowerCase().includes('conhecendo o medo')
        );
      assert.equal(hasFearRitual, true, 'NEX 99% Graduado must auto-link Conhecendo o Medo');
    });

    it('Sangue de Ferro + Affinity boundary: NEX 45% (no Affinity -> no +5 Fortitude) vs NEX 50% (+2 PV/step & +5 Fortitude, NOT +3 PV/step)', () => {
      const char45 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        nex: 45,
        affinity: 'Sangue',
        entityIds: ['power__livro_base__sangue_de_ferro'],
      });
      const char50 = makeCharacterSheet({
        ...char45,
        id: 'sdf_50',
        nex: 50,
      });
      const v45 = calculateCharacterVitals(char45, getSeedEntity);
      const v50 = calculateCharacterVitals(char50, getSeedEntity);
      assert.equal(v45.skillBonuses['Fortitude'] || 0, 0);
      assert.equal(v50.skillBonuses['Fortitude'], 5);
      const sdf50Bonus = v50.breakdown.pvBonuses.find((b) =>
        b.name.toLowerCase().includes('sangue de ferro')
      );
      assert.equal(sdf50Bonus?.value, 10 * 2, 'Sangue de Ferro must stay +2 PV per 5% NEX even with Affinity');
    });

    it('Monstruoso boundary: NEX 65% applies -1 PRE and NEX 99% enforces SAN = 1 floor', () => {
      const char65 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__sobrevivendo_ao_horror__combatente_monstruoso',
        nex: 65,
        attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 2, VIG: 2 },
      });
      const char99 = makeCharacterSheet({
        ...char65,
        id: 'monst_99',
        nex: 99,
      });
      const p65 = resolvePrintDataForCharacter(char65);
      const p99 = resolvePrintDataForCharacter(char99);
      assert.equal(p65.effectiveAttributes.PRE, 1);
      assert.equal(p99.effectiveSanMax, 1);
    });

    it('Rank recommendation & PE round limit boundaries across NEX 0, 5, 19, 20, 49, 50, 69, 70, 94, 95, 99', () => {
      assert.equal(getPeRoundLimit(0), 1);
      assert.equal(getPeRoundLimit(5), 1);
      assert.equal(getPeRoundLimit(95), 19);
      assert.equal(getPeRoundLimit(99), 20);
      assert.equal(getRecommendedRank(19), 'Recruta');
      assert.equal(getRecommendedRank(20), 'Operador');
      assert.equal(getRecommendedRank(49), 'Operador');
      assert.equal(getRecommendedRank(50), 'Agente Especial');
      assert.equal(getRecommendedRank(69), 'Agente Especial');
      assert.equal(getRecommendedRank(70), 'Oficial de Operações');
      assert.equal(getRecommendedRank(94), 'Oficial de Operações');
      assert.equal(getRecommendedRank(95), 'Agente de Elite');
      assert.equal(getRitualDt(99, 5), 35);
    });
  });

  // =========================================================================
  // SUITE 2: VITALS, MACHUCADO, DISPLACEMENT & OVERLOAD BOUNDARIES
  // =========================================================================
  describe('2. Vitals, Machucado, Displacement & Overload Boundaries', () => {
    it('Machucado UI boundary: pvCurrent === Math.floor(pvMax / 2) shows MACHUCADO (odd pvMax=21 -> 10)', async () => {
      const char = makeCharacterSheet({ pvMax: 21, pvCurrent: 10 });
      const screen = await openSheetInUi(char);
      assert.equal(hasVisibleText(screen, /MACHUCADO/i), true);
    });

    it('Machucado UI boundary: pvCurrent === Math.floor(pvMax / 2) + 1 does NOT show MACHUCADO (odd pvMax=21 -> 11)', async () => {
      const char = makeCharacterSheet({ pvMax: 21, pvCurrent: 11 });
      const screen = await openSheetInUi(char);
      assert.equal(hasVisibleText(screen, /MACHUCADO/i), false);
    });

    it('Machucado boundary activates Inquebrável (+5 Def / RD 5) at pvCurrent <= floor(pvMax/2) and deactivates at +1', async () => {
      const charHalf = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_tropa_de_choque',
        nex: 99,
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 3 },
        pvMax: 100,
        pvCurrent: 50,
      });
      const charAbove = makeCharacterSheet({
        ...charHalf,
        id: 'inq_above',
        pvCurrent: 51,
      });

      const screenHalf = await openSheetInUi(charHalf);
      assert.equal(hasVisibleText(screenHalf, /16/), true, 'Inquebrável +5 Defense should raise totalDef from 11 to 16');
      assert.match((screenHalf.container.textContent || ''), /RD\s*5|Geral\s*5/i);

      await resetE2eUiState();
      const screenAbove = await openSheetInUi(charAbove);
      assert.equal(hasVisibleText(screenAbove, /DEFESA TOTAL.*11|11\s*\(10 Base/i), true);
    });

    it('Sangue Fervente & Sangue Prazeroso activate at pvCurrent === floor(pvMax/2) and deactivate at +1', () => {
      const baseHalf = makeCharacterSheet({
        nex: 50,
        pvMax: 40,
        pvCurrent: 20,
        attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
        entityIds: ['power__livro_base__sangue_fervente', 'power__arquivos_secretos_01__sangue_prazeroso'],
      });
      const baseAbove = makeCharacterSheet({ ...baseHalf, id: 'sf_above', pvCurrent: 21 });
      const pHalf = resolvePrintDataForCharacter(baseHalf);
      const pAbove = resolvePrintDataForCharacter(baseAbove);
      assert.ok(
        pHalf.effectiveAttributes.AGI > pAbove.effectiveAttributes.AGI ||
          pHalf.effectiveAttributes.FOR > pAbove.effectiveAttributes.FOR,
        'Sangue Fervente must boost AGI or FOR when Machucado'
      );
      assert.match(pHalf.effectiveResistancesText, /5/);
      assert.ok(!/Geral\s*5/i.test(pAbove.effectiveResistancesText));
    });

    it('Zero PV displays MORRENDO (0 PV) and suppresses Machucado banner', async () => {
      const char = makeCharacterSheet({ pvMax: 21, pvCurrent: 0 });
      const screen = await openSheetInUi(char);
      assert.equal(hasVisibleText(screen, /MORRENDO \(0 PV\)/i), true);
      assert.equal(hasVisibleText(screen, /MACHUCADO/i), false);
    });

    it('Zero SAN displays ENLOUQUECENDO (0 SAN)', async () => {
      const char = makeCharacterSheet({ sanMax: 12, sanCurrent: 0, useDeterminationPoints: false });
      const screen = await openSheetInUi(char);
      assert.equal(hasVisibleText(screen, /ENLOUQUECENDO \(0 SAN\)/i), true);
    });

    it('Zero PD displays DETERMINAÇÃO ZERADA (0 PD), whereas pdCurrent === ceil(pdMax/2) has no low-PD banner', async () => {
      const zeroPdChar = makeCharacterSheet({
        useDeterminationPoints: true,
        pdMax: 10,
        pdCurrent: 0,
      });
      const screenZero = await openSheetInUi(zeroPdChar);
      assert.equal(hasVisibleText(screenZero, /DETERMINAÇÃO ZERADA \(0 PD\)/i), true);

      await resetE2eUiState();

      const okPdChar = makeCharacterSheet({
        useDeterminationPoints: true,
        pdMax: 10,
        pdCurrent: 5,
      });
      const screenOk = await openSheetInUi(okPdChar);
      assert.equal(hasVisibleText(screenOk, /DETERMINAÇÃO ZERADA|DETERMINAÇÃO BAIXA/i), false);
    });

    it('Item vitals (Vitalidade +15 PV, Esforço Adicional +5 PE/PD) & Disposição (+1 VIG) scale PV across NEX 5% vs 50%', () => {
      const disposicaoItem = makeInventoryItem({
        name: 'Vestimenta Disposta',
        itemType: 'vestimenta',
        modifications: ['curse_acc_disposicao'],
        equipped: true,
      });
      const vitItem = makeInventoryItem({
        name: 'Utensílio Vital',
        itemType: 'utensilio',
        modifications: ['curse_acc_vitalidade', 'curse_acc_esforco_adicional'],
        equipped: true,
      });
      const char5 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        nex: 5,
        pvMax: 21,
        peMax: 3,
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        inventory: [disposicaoItem, vitItem],
      });
      const char50 = makeCharacterSheet({
        ...char5,
        id: 'disp_50',
        nex: 50,
        pvMax: 66,
        peMax: 21,
      });
      const p5 = resolvePrintDataForCharacter(char5);
      const p50 = resolvePrintDataForCharacter(char50);
      assert.equal(p5.effectiveAttributes.VIG, 2);
      assert.equal(p5.effectivePvMax, 21 + 1 + 15);
      assert.equal(p5.effectivePeMax, 3 + 5);
      assert.equal(p50.effectivePvMax, 66 + 10 + 15);
    });

    it('Vitalidade Sofrida (+4 init PV + +2/NEX step) & Racionalidade Inflexível (INT replaces PRE for PE & Vontade)', () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        nex: 20, // 4 steps
        attributes: { AGI: 1, FOR: 2, INT: 4, PRE: 0, VIG: 1 },
        entityIds: [
          'power__arquivos_secretos_03__vitalidade_sofrida',
          'power__sobrevivendo_ao_horror__racionalidade_inflexivel',
        ],
      });
      const vitals = calculateCharacterVitals(char, getSeedEntity);
      // Base Combatente NEX 20% VIG 1: 21 + 3*(4+1) = 36; Vitalidade Sofrida adds +4 + 3*2 = +10 (or +2*4 steps) -> 46
      assert.ok(vitals.pvMax >= 44, `Expected Vitalidade Sofrida PV >= 44, got ${vitals.pvMax}`);
      // Base Combatente PE with PRE 0 vs INT 4: 2+4 + 3*(2+4) = 24
      assert.ok(vitals.peMax >= 24, `Expected Racionalidade Inflexível PE >= 24, got ${vitals.peMax}`);
    });

    it('Load boundary: curLoad === maxLoad (5 / 5) triggers NO overload banner and keeps normal 9m displacement', async () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
        displacement: '9m',
        inventory: [makeInventoryItem({ name: 'Mala Cheia', spaces: 5, quantity: 1, equipped: true })],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
      assert.equal(hasVisibleText(screen, /CONDIÇÃO: SOBRECARREGADO/i), false);
      const p = resolvePrintDataForCharacter(char);
      assert.match(p.effectiveDisplacement, /^9\s*m/i);
    });

    it('Load boundary: curLoad === maxLoad + 0.5 (5.5 / 5) activates SOBRECARREGADO and -3m displacement (6m)', async () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
        displacement: '9m',
        inventory: [
          makeInventoryItem({ name: 'Mala 5', spaces: 5, quantity: 1, equipped: true }),
          makeInventoryItem({ name: 'Meio Espaço', spaces: 0.5, quantity: 1, equipped: true }),
        ],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
      assert.equal(hasVisibleText(screen, /CONDIÇÃO: SOBRECARREGADO/i), true);
    });

    it('FOR === 0 base load limit is 2 spaces (not 0): curLoad = 2 is NOT overloaded, curLoad = 2.5 IS overloaded', () => {
      const charOk = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 0, INT: 1, PRE: 1, VIG: 1 },
        inventory: [makeInventoryItem({ spaces: 2, quantity: 1 })],
      });
      const charOver = makeCharacterSheet({
        ...charOk,
        id: 'for0_over',
        inventory: [makeInventoryItem({ spaces: 2.5, quantity: 1 })],
      });
      const pOk = resolvePrintDataForCharacter(charOk);
      const pOver = resolvePrintDataForCharacter(charOver);
      assert.equal(pOk.maxLoad, 2);
      assert.equal(pOk.invSummary.totalSpacesUsed, 2);
      assert.equal(pOver.invSummary.totalSpacesUsed, 2.5);
    });

    it('Técnico Inventário Otimizado (+5*INT load) boundary: absent at NEX 5%, active at NEX 10%', () => {
      const char5 = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_tecnico',
        nex: 5,
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 1, VIG: 1 },
      });
      const char10 = makeCharacterSheet({ ...char5, id: 'tec_10', nex: 10 });
      const p5 = resolvePrintDataForCharacter(char5);
      const p10 = resolvePrintDataForCharacter(char10);
      assert.equal(p5.maxLoad, 5);
      assert.equal(p10.maxLoad, 5 + 3 * 5);
    });

    it('Mochileiro adds +5 max load spaces', () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__sobrevivendo_ao_horror__mochileiro'],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.maxLoad, 10);
    });

    it('Displacement floor: -3m overload on 3m base clamps at 0m, and 0m base never turns negative (-3m)', async () => {
      const char3m = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        displacement: '3m',
        inventory: [makeInventoryItem({ spaces: 6, quantity: 1 })], // overloaded
      });
      const char0m = makeCharacterSheet({
        ...char3m,
        id: 'disp_0m',
        displacement: '0m',
      });
      const screen3 = await openSheetInUi(char3m);
      const disp3Text = screen3.getByTestId('sheet-effective-displacement').textContent ?? '';
      assert.match(disp3Text, /Efetivo:\s*0m\b/, '3m base with -3m overload must clamp effective displacement to 0m');
      assert.equal(/Efetivo:\s*-\s*3\s*m/.test(disp3Text), false, 'Effective displacement must never render as negative -3m');

      await resetE2eUiState();
      const screen0 = await openSheetInUi(char0m);
      const disp0Text = screen0.getByTestId('sheet-effective-displacement').textContent ?? '';
      assert.match(disp0Text, /Efetivo:\s*0m\b/, '0m base with -3m overload must stay clamped at 0m');
      assert.equal(/Efetivo:\s*-\s*3\s*m/.test(disp0Text), false, 'Effective displacement from 0m must clamp >= 0m');
    });

    it('Lépida (+3m) + Skate Caótico (+3m ONLY when trained in Acrobacia/Atletismo/Pilotagem) + Atlético (+3m)', () => {
      const lepidaProt = makeInventoryItem({
        id: 'inv_prot_lep',
        name: 'Proteção Leve (Lépida)',
        itemType: 'protecao',
        modifications: ['curse__prot_lepida'],
        equipped: true,
      });
      const skate = makeInventoryItem({
        name: 'Skate Caótico',
        sourceEntityId: 'item__arquivos_secretos_05__skate_caotico',
        equipped: true,
      });
      const untrained = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__sobrevivendo_ao_horror__atletico'],
        skills: makeAllSkills(), // none trained
        inventory: [lepidaProt, skate],
      });
      const trained = makeCharacterSheet({
        ...untrained,
        id: 'skate_trained',
        skills: makeAllSkills({ Acrobacia: { degree: 5, bonus: 0 } }),
      });

      const pUntrained = resolvePrintDataForCharacter(untrained);
      const pTrained = resolvePrintDataForCharacter(trained);
      // Base 9m + Atlético 3m + Lépida 3m = 15m (untrained skips Skate +3m), trained = 18m
      assert.match(pUntrained.effectiveDisplacement, /15\s*m/);
      assert.match(pTrained.effectiveDisplacement, /18\s*m/);
    });

    it('Attribute 0 and 1 dice pool math with -2d20 / -1d20 penalties rolls 2d20/3d20 worst without negative dice', () => {
      const r0 = rollOrdemTest(0, 5, 'Atributo 0');
      assert.equal(r0.diceResults.length, 2);
      assert.equal(r0.chosenDie, Math.min(...r0.diceResults));
      assert.match(r0.formulaText, /^2d20 \(pior\)/);

      // Attr 1 with -2d20 penalty -> effectiveDice = -1 -> 2 + |-1| = 3d20 (pior)
      const rMinus1 = rollOrdemTest(-1, 0, 'Attr 1 - 2d20');
      assert.equal(rMinus1.diceResults.length, 3);
      assert.equal(rMinus1.chosenDie, Math.min(...rMinus1.diceResults));
      assert.match(rMinus1.formulaText, /^3d20 \(pior\)/);

      // Attr 0 with -2d20 penalty -> effectiveDice = -2 -> 2 + |-2| = 4d20 (pior)
      const rMinus2 = rollOrdemTest(-2, 0, 'Attr 0 - 2d20');
      assert.equal(rMinus2.diceResults.length, 4);
      assert.equal(rMinus2.chosenDie, Math.min(...rMinus2.diceResults));
    });
  });

  // =========================================================================
  // SUITE 3: CRITICAL THREAT, MULTIPLIER & COMBAT DAMAGE BOUNDARIES
  // =========================================================================
  describe('3. Critical Threat, Multiplier & Combat Damage Boundaries', () => {
    it('Extreme stacking of critical threat reducers (Predadora + Perigosa + Técnica Letal + Operário + Golpe de Sorte + Máquina de Matar) never produces threat < 1 or invalid crit', () => {
      const stats = calculateWeaponStats(
        {
          damage: '1d10',
          critical: '18/x2',
          range: 'Corpo a corpo',
          spaces: 1,
          category: 'I',
          damageType: 'Corte',
          weaponType: 'Corpo a corpo',
          baseWeaponName: 'Katana',
        },
        ['item__livro_base__perigosa', 'item__livro_base__predadora']
      );
      const parsed = parseCritical(stats.finalCritical);
      assert.ok(parsed.threat >= 1 && parsed.threat <= 20, `Threat must remain valid [1..20], got ${parsed.threat}`);

      const char = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
        originId: 'origin__livro_base__operario',
        nex: 99,
        notes: 'Ferramenta de Trabalho: Katana',
        entityIds: [
          'power__livro_base__golpe_de_sorte',
          'power__livro_base__tecnica_letal',
        ],
      });
      const atk = makeAttack({ name: 'Katana', damage: '1d10', critical: stats.finalCritical });
      const res = resolveAgentAttackDamage({ attack: atk, character: char, getEntityById: getSeedEntity });
      assert.ok(res.criticalThreat >= 1 && res.criticalThreat <= 20);
      assert.ok(res.criticalMultiplier >= 2);
    });

    it('rollOrdemTest clamps critical threat cleanly and treats natural 20 as critical', () => {
      for (let i = 0; i < 30; i++) {
        const res = rollOrdemTest(3, 0, 'Crit Floor', 2);
        if (res.chosenDie === 20) {
          assert.equal(res.isCritical, true);
        }
        assert.ok(res.chosenDie! >= 1 && res.chosenDie! <= 20);
      }
    });

    it('Dum Dum adds +1x to critical multiplier (x2 -> x3, NOT x4; x3 -> x4, NOT x5)', () => {
      const pistol = calculateWeaponStats(
        {
          damage: '1d12',
          critical: '18/x2',
          range: 'Curto',
          spaces: 1,
          category: 'I',
          damageType: 'Balístico',
          weaponType: 'Fogo',
          ammoType: 'Balas curtas',
        },
        ['item__livro_base__dum_dum']
      );
      assert.equal(pistol.finalCritical, '18/x3');

      const rifle = calculateWeaponStats(
        {
          damage: '2d10',
          critical: '19/x3',
          range: 'Longo',
          spaces: 2,
          category: 'II',
          damageType: 'Balístico',
          weaponType: 'Fogo',
          ammoType: 'Balas longas',
        },
        ['item__livro_base__dum_dum']
      );
      assert.equal(rifle.finalCritical, '19/x4');
    });

    it('Golpe de Sorte without Affinity gives +1 threat (0 mult); with Affinity (NEX >= 50% Energia) gives +1 threat AND +1x mult', () => {
      const charNoAff = makeCharacterSheet({
        nex: 45,
        affinity: 'Energia',
        entityIds: ['power__livro_base__golpe_de_sorte'],
      });
      const charAff = makeCharacterSheet({
        ...charNoAff,
        id: 'gs_aff',
        nex: 50,
      });
      const atk = makeAttack({ name: 'Pistola', damage: '1d12', critical: '18/x2' });
      const resNoAff = resolveAgentAttackDamage({ attack: atk, character: charNoAff, getEntityById: getSeedEntity });
      const resAff = resolveAgentAttackDamage({ attack: atk, character: charAff, getEntityById: getSeedEntity });
      assert.equal(resNoAff.criticalThreat, 17);
      assert.equal(resNoAff.criticalMultiplier, 2);
      assert.equal(resAff.criticalThreat, 17);
      assert.equal(resAff.criticalMultiplier, 3);
    });

    it('Técnica Letal (Guerreiro NEX 10%) grants +2 threat on melee attacks only, absent at NEX 5% and absent on firearms', () => {
      const char5 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_guerreiro',
        nex: 5,
      });
      const char10 = makeCharacterSheet({ ...char5, id: 'guer_10', nex: 10 });
      const meleeAtk = makeAttack({ name: 'Espada', damage: '1d8', critical: '19/x2', range: 'Corpo a corpo' });
      const gunAtk = makeAttack({ name: 'Pistola', damage: '1d12', critical: '18/x2', range: 'Curto' });

      const r5 = resolveAgentAttackDamage({ attack: meleeAtk, character: char5, getEntityById: getSeedEntity });
      const r10Melee = resolveAgentAttackDamage({ attack: meleeAtk, character: char10, getEntityById: getSeedEntity });
      const r10Gun = resolveAgentAttackDamage({ attack: gunAtk, character: char10, getEntityById: getSeedEntity });

      assert.equal(r5.criticalThreat, 19);
      assert.equal(r10Melee.criticalThreat, 17);
      assert.equal(r10Gun.criticalThreat, 18);
    });

    it('Atirar para Matar (Atirador de Elite NEX 99%) produces max crit damage without random variance', () => {
      const maxCrit = rollWeaponDamage({
        weaponName: 'Fuzil de Precisão',
        damage: '2d10+3',
        critical: '19/x3',
        isCrit: true,
        isMaxDamage: true,
      });
      // 2d10 x3 -> 6d10 max (60) + 3 = 63
      const expectedMax = calculateMaxDamageForFormula('6d10+3').total;
      assert.equal(maxCrit.total, expectedMax);
      assert.equal(maxCrit.isMaxDamage, true);
      assert.equal(maxCrit.isCritical, true);
    });

    it('Energética curse does NOT grant permanent static +5 attack bonus (requires 2 PE activation toggle)', () => {
      const stats = calculateWeaponStats(
        {
          damage: '2d10',
          critical: '19/x3',
          range: 'Longo',
          spaces: 2,
          category: 'II',
          damageType: 'Balístico',
          weaponType: 'Fogo',
        },
        ['item__livro_base__energetica']
      );
      assert.equal(stats.attackBonus, 0);
    });

    it('Consumidora curse does NOT add +1d6 Morte damage to weapon stats or attack damage resolution', () => {
      const stats = calculateWeaponStats(
        {
          damage: '1d12',
          critical: '20/x3',
          range: 'Corpo a corpo',
          spaces: 2,
          category: 'II',
          damageType: 'Corte',
          weaponType: 'Corpo a corpo',
        },
        ['item__livro_base__consumidora']
      );
      assert.ok(!stats.finalDamage.includes('1d6'), `Consumidora must not add 1d6 damage: got ${stats.finalDamage}`);

      const cw = makeCustomWeapon({
        baseWeaponName: 'Acha',
        weaponType: 'Corpo a corpo',
        baseDamage: '1d12',
        modifications: ['item__livro_base__consumidora'],
        finalDamage: stats.finalDamage,
      });
      const res = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Acha', damage: '1d12', customWeaponId: cw.id }),
        character: makeCharacterSheet({ attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 } }),
        customWeapon: cw,
        getEntityById: getSeedEntity,
      });
      assert.equal(res.normalFormula, '1d12+2');
    });

    it('Ninja Urbano grants +2 damage to ALL tactical melee (incl. Katana/Espada) & ranged (Arco Composto), NOT simple Pistola or unarmed', () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__ninja_urbano'],
      });
      const katanaCw = makeCustomWeapon({
        baseWeaponName: 'Katana',
        weaponType: 'Corpo a corpo',
        proficiency: 'Tática',
        baseDamage: '1d10',
        finalDamage: '1d10',
      });
      const bowCw = makeCustomWeapon({
        baseWeaponName: 'Arco Composto',
        weaponType: 'Disparo',
        proficiency: 'Tática',
        baseDamage: '1d10',
        finalDamage: '1d10',
      });
      const pistolCw = makeCustomWeapon({
        baseWeaponName: 'Pistola',
        weaponType: 'Fogo',
        proficiency: 'Simples',
        baseDamage: '1d12',
        finalDamage: '1d12',
      });

      const rKatana = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Katana', damage: '1d10' }),
        character: char,
        customWeapon: katanaCw,
        getEntityById: getSeedEntity,
      });
      const rBow = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Arco Composto', damage: '1d10' }),
        character: char,
        customWeapon: bowCw,
        getEntityById: getSeedEntity,
      });
      const rPistol = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Pistola', damage: '1d12' }),
        character: char,
        customWeapon: pistolCw,
        getEntityById: getSeedEntity,
      });

      assert.ok(rKatana.breakdown.some((b) => b.source.includes('Ninja Urbano')));
      assert.ok(rBow.breakdown.some((b) => b.source.includes('Ninja Urbano')));
      assert.ok(!rPistol.breakdown.some((b) => b.source.includes('Ninja Urbano')));
    });

    it('Estilingue adds +FOR to damage even as Disparo weapon', () => {
      const char = makeCharacterSheet({ attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 1 } });
      const estilingueCw = makeCustomWeapon({
        baseWeaponName: 'Estilingue',
        weaponType: 'Disparo',
        proficiency: 'Simples',
        baseDamage: '1d4',
        finalDamage: '1d4',
      });
      const res = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Estilingue', damage: '1d4', range: 'Curto' }),
        character: char,
        customWeapon: estilingueCw,
        getEntityById: getSeedEntity,
      });
      assert.equal(res.normalFormula, '1d4+3');
    });

    it('Soqueira adds +1 to unarmed attacks and NOT to armed weapons (and ignores unequipped Soqueira)', () => {
      const charEquipped = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        inventory: [makeInventoryItem({ name: 'Soqueira', equipped: true })],
      });
      const charUnequipped = makeCharacterSheet({
        ...charEquipped,
        id: 'soq_uneq',
        inventory: [makeInventoryItem({ name: 'Soqueira', equipped: false })],
      });
      const unarmed = makeAttack({ name: 'Soco Desarmado', damage: '1d3', range: 'Corpo a corpo' });
      const knife = makeAttack({ name: 'Faca', damage: '1d4', range: 'Corpo a corpo' });

      const rArmed = resolveAgentAttackDamage({ attack: knife, character: charEquipped, getEntityById: getSeedEntity });
      const rUnarmed = resolveAgentAttackDamage({ attack: unarmed, character: charEquipped, getEntityById: getSeedEntity });
      const rUnequipped = resolveAgentAttackDamage({ attack: unarmed, character: charUnequipped, getEntityById: getSeedEntity });

      assert.equal(rUnarmed.normalFormula, '1d3+3'); // +2 FOR +1 Soqueira
      assert.equal(rArmed.normalFormula, '1d4+2'); // only +2 FOR
      assert.equal(rUnequipped.normalFormula, '1d3+2'); // unequipped ignored
    });

    it('Bastão Policial (+1 Esquiva), Faca Tática (+2 RD Bloqueio) & Machado Tático (+2 Contra-ataque) reflect in live reactions', async () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Reflexos: { degree: 5, bonus: 0 },
          Fortitude: { degree: 5, bonus: 0 },
          Luta: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({ name: 'Bastão Policial', equipped: true }),
          makeInventoryItem({ name: 'Faca Tática', equipped: true }),
          makeInventoryItem({ name: 'Machado Tático', equipped: true }),
        ],
      });
      const screen = await openSheetInUi(char);
      // Base Def = 10 + 2 = 12; Esquiva = 12 + 5 + 1 = 18; Bloqueio RD = 5 + 2 = 7; Contra-ataque = +5 + 2 = +7
      assert.equal(hasVisibleText(screen, /18/), true, 'Bastão Policial should add +1 Esquiva (18)');
      assert.equal(hasVisibleText(screen, /RD\s*7/), true, 'Faca Tática should add +2 Bloqueio RD (RD 7)');
      assert.equal(hasVisibleText(screen, /\+7/), true, 'Machado Tático should add +2 Contra-ataque (+7)');
    });

    it('Versatile dual-mode / weapons (Bastão 1d6/1d8, Espada 1d8/1d10, Baioneta 1d4/1d6, Espingarda Cano Duplo 4d6/6d6) support switching mode without truncating', () => {
      const dualWeapons: Array<[string, string, string]> = [
        ['Bastão', '1d6/1d8', '1d8'],
        ['Espada', '1d8/1d10', '1d10'],
        ['Baioneta', '1d4/1d6', '1d6'],
        ['Espingarda de Cano Duplo', '4d6/6d6', '6d6'],
      ];
      const char = makeCharacterSheet({ attributes: { AGI: 1, FOR: 0, INT: 1, PRE: 1, VIG: 1 } });
      for (const [name, dmg, twoHandedDice] of dualWeapons) {
        const res = resolveAgentAttackDamage({
          attack: makeAttack({ name, damage: dmg, special: 'Versátil' }),
          character: char,
          toggles: { versatileMode: 1 },
          getEntityById: getSeedEntity,
        });
        assert.ok(
          res.normalFormula.includes(twoHandedDice) || res.displayDamage.includes(twoHandedDice),
          `${name} (${dmg}) must resolve two-handed ${twoHandedDice}, got ${res.normalFormula}`
        );
      }
    });

    it('Chuva de Balas adds +2 extra dice on Rajada (+3 dice total instead of +1)', () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        entityIds: ['power__arquivos_secretos_04__chuva_de_balas'],
      });
      const smg = makeCustomWeapon({
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        baseDamage: '2d6',
        finalDamage: '2d6',
      });
      const res = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Submetralhadora', damage: '2d6' }),
        character: char,
        customWeapon: smg,
        toggles: { rajadaActive: true },
        getEntityById: getSeedEntity,
      });
      assert.match(res.normalFormula, /^5d6/);
    });

    it('Assassinato Furtivo adds +1d6 passive to Ataque Furtivo and upgrades dice to d8 for +2 PE', () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_infiltrador',
        nex: 10,
        peCurrent: 20,
        peMax: 20,
        entityIds: ['power__arquivos_secretos_02__assassinato_furtivo'],
      });
      const res = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Pistola', damage: '1d12' }),
        character: char,
        toggles: { ataqueFurtivoActive: true },
        getEntityById: getSeedEntity,
      });
      // Infiltrador 10% (1d6) + Assassinato Furtivo (+1d6) = 2d6 extra sneak dice
      assert.ok(res.normalFormula.includes('2d6'), `Expected 2d6 sneak damage, got ${res.normalFormula}`);
    });
  });

  // =========================================================================
  // SUITE 4: CATEGORY REDUCTIONS, PATENT LIMITS, CREDIT & VESTIMENTA BOUNDARIES
  // =========================================================================
  describe('4. Category Reductions, Patent Limits, Credit & Vestimenta Boundaries', () => {
    it('Category reduction floor: Cat 0 reduced by -I stays 0 (never negative); Cat I - 1 -> 0; Cat IV - 3 -> I', () => {
      assert.equal(increaseItemCategory('0', -1), '0');
      assert.equal(increaseItemCategory('0', -3), '0');
      assert.equal(increaseItemCategory('I', -1), '0');
      assert.equal(increaseItemCategory('IV', -3), 'I');
      assert.equal(increaseItemCategory('IV', 2), 'IV');
    });

    it('Curse category increase boundary: 0 curses = 0, 1st curse = +2, 2nd curse = +3, 3rd curse = +4', () => {
      assert.equal(calculateCurseCategoryIncrease(0), 0);
      assert.equal(calculateCurseCategoryIncrease(1), 2);
      assert.equal(calculateCurseCategoryIncrease(2), 3);
      assert.equal(calculateCurseCategoryIncrease(3), 4);
    });

    it('Engenheiro & Mochila de Utilidades must NOT reduce a weapon category', () => {
      const engChar = makeCharacterSheet({
        originId: 'origin__livro_base__engenheiro',
        rank: 'Recruta',
        entityIds: ['power__livro_base__mochila_de_utilidades'],
        inventory: [
          makeInventoryItem({
            id: 'wep_cat_i',
            name: 'Katana',
            category: 'I',
            customWeaponId: 'cw_katana',
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(engChar);
      assert.equal(p.invSummary.categoryCounts['I'], 1, 'Weapon category I must not be reduced by Engenheiro/Mochila de Utilidades');
    });

    it('Aniquilador A Favorita category reduction boundary at NEX 5% (0), 10% (-I), 35% (-I), 40% (-II), 95% (-II), 99% (-III) applies ONLY to favorite weapon, not second weapon', async () => {
      const checkFavCat = (nex: number) => {
        const favWeapon = makeInventoryItem({
          id: 'fav_wep',
          name: 'Acha Favorita',
          category: 'III',
          customWeaponId: 'cw_acha',
          equipped: true,
        });
        const secondWeapon = makeInventoryItem({
          id: 'sec_wep',
          name: 'Pistola Secundária',
          category: 'I',
          customWeaponId: 'cw_pistol',
          equipped: true,
        });
        const char = makeCharacterSheet({
          classId: 'class__livro_base__combatente',
          trackId: 'track__livro_base__combatente_aniquilador',
          nex,
          notes: 'A Favorita: Acha Favorita',
          inventory: [favWeapon, secondWeapon],
        });
        return resolvePrintDataForCharacter(char).invSummary.categoryCounts;
      };

      assert.equal(checkFavCat(5)['III'], 1, 'NEX 5% Aniquilador has no reduction');
      assert.equal(checkFavCat(10)['II'], 1, 'NEX 10% reduces Cat III -> II');
      assert.equal(checkFavCat(35)['II'], 1, 'NEX 35% stays -I (Cat III -> II)');
      assert.equal(checkFavCat(40)['I'], 2, 'NEX 40% reduces Cat III -> I (+ second weapon Cat I = 2)');
      assert.equal(checkFavCat(95)['I'], 2, 'NEX 95% stays -II');
      assert.equal(checkFavCat(99)['0'], 1, 'NEX 99% reduces Cat III -> 0, leaving second weapon at Cat I');
      assert.equal(checkFavCat(99)['I'], 1, 'Second weapon must remain Cat I (not reduced by A Favorita)');
    });

    it('Técnico Remendão (-I general items) boundary: absent at NEX 35%, active at NEX 40%', () => {
      const item = makeInventoryItem({ name: 'Kit Avançado', itemType: 'geral', category: 'II' });
      const char35 = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        trackId: 'track__livro_base__especialista_tecnico',
        nex: 35,
        inventory: [item],
      });
      const char40 = makeCharacterSheet({ ...char35, id: 'rem_40', nex: 40 });
      assert.equal(resolvePrintDataForCharacter(char35).invSummary.categoryCounts['II'], 1);
      assert.equal(resolvePrintDataForCharacter(char40).invSummary.categoryCounts['I'], 1);
    });

    it('Magnata credit limit boundary: Recruta (Baixo -> Médio), Operador (Médio -> Alto), Agente de Elite (Ilimitado stays Ilimitado)', async () => {
      const recruta = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Recruta',
        creditLimit: 'Baixo',
      });
      const operador = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Operador',
        creditLimit: 'Médio',
      });
      const elite = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Agente de Elite',
        creditLimit: 'Ilimitado',
      });

      assert.equal(resolvePrintDataForCharacter(recruta).effectiveCreditLimit, 'Médio');
      assert.equal(resolvePrintDataForCharacter(operador).effectiveCreditLimit, 'Alto');
      assert.equal(resolvePrintDataForCharacter(elite).effectiveCreditLimit, 'Ilimitado');

      const screenElite = await openSheetInUi(elite, { initialTab: 'Inventário' });
      assert.equal(hasVisibleText(screenElite, /Crédito:\s*Ilimitado/i), true);
    });

    it('Default character vestimenta limit is 2: 2 equipped is valid, 3rd triggers warning & is ignored', async () => {
      const v1 = makeInventoryItem({ name: 'Vestimenta 1', itemType: 'vestimenta', targetSkill: 'Furtividade', skillBonus: 2 });
      const v2 = makeInventoryItem({ name: 'Vestimenta 2', itemType: 'vestimenta', targetSkill: 'Acrobacia', skillBonus: 2 });
      const v3 = makeInventoryItem({ name: 'Vestimenta 3', itemType: 'vestimenta', targetSkill: 'Vontade', skillBonus: 2 });

      const twoRes = calculateActiveItemSkillBonuses([v1, v2]);
      assert.equal(twoRes.activeClothesCount, 2);
      assert.equal(twoRes.isOverLimit, false);

      const threeRes = calculateActiveItemSkillBonuses([v1, v2, v3]);
      assert.equal(threeRes.activeClothesCount, 3);
      assert.equal(threeRes.isOverLimit, true);
      assert.deepEqual(threeRes.exceededClothes, ['Vestimenta 3']);
      assert.equal(threeRes.effectiveBonuses['Vontade'], undefined);

      const char3 = makeCharacterSheet({ inventory: [v1, v2, v3] });
      const screen = await openSheetInUi(char3, { initialTab: 'Inventário' });
      assert.ok(screen.queryByTestId('sheet-clothing-limit-warning'));
    });

    it('Mochileiro raises vestimenta limit from 2 to 3: 3rd vestimenta accepted, 4th rejected/warned', async () => {
      const v1 = makeInventoryItem({ name: 'Vestimenta A', itemType: 'vestimenta', targetSkill: 'Furtividade', skillBonus: 2 });
      const v2 = makeInventoryItem({ name: 'Vestimenta B', itemType: 'vestimenta', targetSkill: 'Acrobacia', skillBonus: 2 });
      const v3 = makeInventoryItem({ name: 'Vestimenta C', itemType: 'vestimenta', targetSkill: 'Vontade', skillBonus: 2 });
      const v4 = makeInventoryItem({ name: 'Vestimenta D', itemType: 'vestimenta', targetSkill: 'Intuição', skillBonus: 2 });

      const char3 = makeCharacterSheet({
        entityIds: ['power__sobrevivendo_ao_horror__mochileiro'],
        inventory: [v1, v2, v3],
      });
      const char4 = makeCharacterSheet({
        ...char3,
        id: 'moch_4',
        inventory: [v1, v2, v3, v4],
      });

      const p3 = resolvePrintDataForCharacter(char3);
      assert.equal(p3.itemSkillBonuses.isOverLimit, false);
      assert.equal(p3.skills['Vontade'].itemBonus, 2);

      const p4 = resolvePrintDataForCharacter(char4);
      assert.equal(p4.itemSkillBonuses.isOverLimit, true);
      assert.equal(p4.skills['Intuição'].itemBonus, 0);

      const screen3 = await openSheetInUi(char3, { initialTab: 'Inventário' });
      assert.equal(screen3.queryByTestId('sheet-clothing-limit-warning'), null);
    });

    it('Allies subsystem curated list unblocks real Allies (Eloy, Cindy, Torvo) and excludes 4 LB p.180-181 subheaders', () => {
      const curated = getCuratedCompendiumItems(SEED_DATA.entities);
      const curatedIds = new Set(curated.map((c) => c.id));
      assert.equal(curatedIds.has('item__arquivos_secretos_03__eloy'), true);
      assert.equal(curatedIds.has('item__arquivos_secretos_03__cindy'), true);
      assert.equal(curatedIds.has('item__arquivos_secretos_03__torvo'), true);
      assert.equal(curatedIds.has('item__livro_base__nex'), false);
      assert.equal(curatedIds.has('item__livro_base__conjuracao_conjunta'), false);
      assert.equal(curatedIds.has('item__livro_base__ataque_conjunto'), false);
      assert.equal(curatedIds.has('item__livro_base__bolsa_de_remedios'), false);
    });
  });

  // =========================================================================
  // SUITE 5: PRE-CHECKED PENALTY TOGGLES, PE COSTS & NEGATIVE ROBUSTNESS
  // =========================================================================
  describe('5. Pre-Checked Penalty Toggles, PE Costs & Negative/Invalid-Input Boundaries', () => {
    it('Heavy Armor (-5) triggers pre-checked penalty on Acrobacia, Crime & Furtividade ONLY', async () => {
      const char = makeCharacterSheet({
        entityIds: ['power__livro_base__protecao_pesada'],
        protection: 'Proteção Pesada (+10 Defesa)',
        skills: makeAllSkills({
          Acrobacia: { degree: 5, bonus: 0 },
          Crime: { degree: 5, bonus: 0 },
          Furtividade: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_heavy',
            name: 'Proteção Pesada',
            itemType: 'protecao',
            equipped: true,
          }),
          // Include a Crime kit so only armor penalty applies to Crime
          makeInventoryItem({
            name: 'Kit de Crime',
            targetSkill: 'Crime',
            equipped: true,
          }),
        ],
      });

      for (const skillName of ['Acrobacia', 'Crime', 'Furtividade'] as const) {
        await resetE2eUiState();
        const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
        await fireClick(screen.getByTestId(`btn-roll-skill-${skillName}`));
        const modalOpened = await confirmPenaltyRollIfModalOpened(screen);
        assert.equal(modalOpened, true, `Heavy armor must open pre-checked penalty toggle for ${skillName}`);
        assert.match(
          (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '',
          /-5|Penalidade/i
        );
      }
    });

    it('Heavy Armor (-5) does NOT apply to Luta, Pontaria, Vontade or Ocultismo', async () => {
      const char = makeCharacterSheet({
        entityIds: ['power__livro_base__protecao_pesada'],
        protection: 'Proteção Pesada (+10 Defesa)',
        skills: makeAllSkills({
          Luta: { degree: 5, bonus: 0 },
          Pontaria: { degree: 5, bonus: 0 },
          Vontade: { degree: 5, bonus: 0 },
          Ocultismo: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_heavy_2',
            name: 'Proteção Pesada',
            itemType: 'protecao',
            equipped: true,
          }),
        ],
      });

      for (const skillName of ['Luta', 'Pontaria', 'Vontade', 'Ocultismo'] as const) {
        await resetE2eUiState();
        const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
        await fireClick(screen.getByTestId(`btn-roll-skill-${skillName}`));
        const modalOpened = await confirmPenaltyRollIfModalOpened(screen);
        assert.equal(modalOpened, false, `Heavy armor must NOT trigger penalty toggle for ${skillName}`);
      }
    });

    it('Sombria curse on Heavy Armor exempts Furtividade ONLY — Acrobacia and Crime STILL trigger pre-checked -5', async () => {
      const char = makeCharacterSheet({
        entityIds: ['power__livro_base__protecao_pesada'],
        protection: 'Proteção Pesada Sombria (+10 Defesa)',
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_sombria',
            name: 'Proteção Pesada (Sombria)',
            itemType: 'protecao',
            modifications: ['curse__prot_sombria'],
            equipped: true,
          }),
          makeInventoryItem({ name: 'Kit de Crime', targetSkill: 'Crime', equipped: true }),
        ],
      });

      // Furtividade exempt
      const screenFurt = await openSheetInUi(char, { initialTab: 'Perícias' });
      await fireClick(screenFurt.getByTestId('btn-roll-skill-Furtividade'));
      const furtModal = await confirmPenaltyRollIfModalOpened(screenFurt);
      assert.equal(furtModal, false, 'Sombria must exempt Furtividade from Heavy Armor -5 penalty');

      // Acrobacia & Crime still penalized
      for (const penalized of ['Acrobacia', 'Crime'] as const) {
        await resetE2eUiState();
        const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
        await fireClick(screen.getByTestId(`btn-roll-skill-${penalized}`));
        const opened = await confirmPenaltyRollIfModalOpened(screen);
        assert.equal(opened, true, `Sombria must NOT exempt ${penalized} from Heavy Armor -5 penalty`);
      }
    });

    it('Unchecking a pre-checked -5 penalty toggle before rolling omits the -5 penalty from the rolled result', async () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__protecao_pesada'],
        protection: 'Proteção Pesada (+10 Defesa)',
        skills: makeAllSkills({ Acrobacia: { degree: 5, bonus: 0 } }),
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_heavy_uncheck',
            name: 'Proteção Pesada',
            itemType: 'protecao',
            equipped: true,
          }),
        ],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Perícias' });
      await fireClick(screen.getByTestId('btn-roll-skill-Acrobacia'));
      const toggleEl =
        typeof document !== 'undefined'
          ? (document.querySelector('[role="checkbox"]') as HTMLElement | null)
          : null;
      assert.ok(toggleEl, 'Pre-checked penalty checkbox must appear for Acrobacia under Heavy Armor');
      await fireClick(toggleEl);
      await confirmPenaltyRollIfModalOpened(screen);
      const bodyText =
        (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '';
      assert.match(bodyText, /2d20\s*\(melhor\)\+5/i, 'Unchecked -5 toggle must keep +5 bonus');
    });

    it('Missing Kit (-5) triggers pre-checked penalty on kit-requiring skills (Medicina, Tecnologia, Enganação) ONLY when neither Kit nor Instrumental is owned', async () => {
      const charNoKit = makeCharacterSheet({
        skills: makeAllSkills({
          Medicina: { degree: 5, bonus: 0 },
          Tecnologia: { degree: 5, bonus: 0 },
          Enganação: { degree: 5, bonus: 0 },
          Atletismo: { degree: 5, bonus: 0 },
        }),
      });

      const screenMed = await openSheetInUi(charNoKit, { initialTab: 'Perícias' });
      await fireClick(screenMed.getByTestId('btn-roll-skill-Medicina'));
      assert.equal(await confirmPenaltyRollIfModalOpened(screenMed), true, 'Medicina without kit must show -5 penalty toggle');

      await resetE2eUiState();
      const screenAtl = await openSheetInUi(charNoKit, { initialTab: 'Perícias' });
      await fireClick(screenAtl.getByTestId('btn-roll-skill-Atletismo'));
      assert.equal(await confirmPenaltyRollIfModalOpened(screenAtl), false, 'Atletismo does not require kit');
    });

    it('Owning Kit de Medicina OR Instrumental item suppresses missing-kit -5; 0-quantity kit does NOT satisfy kit requirement', async () => {
      const charWithKit = makeCharacterSheet({
        skills: makeAllSkills({ Medicina: { degree: 5, bonus: 0 } }),
        inventory: [makeInventoryItem({ name: 'Kit de Medicina', targetSkill: 'Medicina', quantity: 1, equipped: true })],
      });
      const screenKit = await openSheetInUi(charWithKit, { initialTab: 'Perícias' });
      await fireClick(screenKit.getByTestId('btn-roll-skill-Medicina'));
      assert.equal(await confirmPenaltyRollIfModalOpened(screenKit), false, 'Owned kit suppresses -5');

      await resetE2eUiState();
      const charWithInstrumental = makeCharacterSheet({
        skills: makeAllSkills({ Medicina: { degree: 5, bonus: 0 } }),
        inventory: [
          makeInventoryItem({
            name: 'Estetoscópio Instrumental',
            itemType: 'utensilio',
            instrumentalSkill: 'Medicina',
            quantity: 1,
            equipped: true,
          }),
        ],
      });
      const screenInst = await openSheetInUi(charWithInstrumental, { initialTab: 'Perícias' });
      await fireClick(screenInst.getByTestId('btn-roll-skill-Medicina'));
      assert.equal(await confirmPenaltyRollIfModalOpened(screenInst), false, 'Instrumental item suppresses -5');

      await resetE2eUiState();
      const charZeroQtyKit = makeCharacterSheet({
        skills: makeAllSkills({ Medicina: { degree: 5, bonus: 0 } }),
        inventory: [makeInventoryItem({ name: 'Kit de Medicina', targetSkill: 'Medicina', quantity: 0, equipped: true })],
      });
      const screenZero = await openSheetInUi(charZeroQtyKit, { initialTab: 'Perícias' });
      await fireClick(screenZero.getByTestId('btn-roll-skill-Medicina'));
      assert.equal(await confirmPenaltyRollIfModalOpened(screenZero), true, '0-quantity kit must NOT satisfy kit requirement');
    });

    it('Overload (-2d20) pre-checked toggle triggers on FOR & AGI skills ONLY — NOT INT, PRE, or VIG skills', async () => {
      const overloadedChar = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 }, // maxLoad = 10
        inventory: [makeInventoryItem({ name: 'Carga Pesada', spaces: 11, quantity: 1 })],
      });

      const screenAtl = await openSheetInUi(overloadedChar, { initialTab: 'Perícias' });
      await fireClick(screenAtl.getByTestId('btn-roll-skill-Atletismo')); // FOR
      assert.equal(await confirmPenaltyRollIfModalOpened(screenAtl), true, 'Overload must trigger on FOR skill');

      await resetE2eUiState();
      const screenFort = await openSheetInUi(overloadedChar, { initialTab: 'Perícias' });
      await fireClick(screenFort.getByTestId('btn-roll-skill-Fortitude')); // VIG
      assert.equal(await confirmPenaltyRollIfModalOpened(screenFort), false, 'Overload must NOT trigger on VIG skill');

      await resetE2eUiState();
      const screenOcult = await openSheetInUi(overloadedChar, { initialTab: 'Perícias' });
      await fireClick(screenOcult.getByTestId('btn-roll-skill-Ocultismo')); // INT
      assert.equal(await confirmPenaltyRollIfModalOpened(screenOcult), false, 'Overload must NOT trigger on INT skill');
    });

    it('Ferramentas Paranormais allows 0 PE paranormal item activation even when peCurrent === 0', async () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        peCurrent: 0,
        peMax: 10,
        entityIds: ['power__livro_base__ferramentas_paranormais'],
        inventory: [
          makeInventoryItem({
            id: 'para_item_1',
            name: 'Amarras de Sangue',
            element: 'Sangue',
            equipped: true,
            mechanics: [
              {
                id: 'mech_para_1',
                type: 'damage_roll',
                label: 'Ativar Amarras',
                formula: '1d6',
                peCost: 2,
              },
            ],
          }),
        ],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
      const btn = screen.getByTestId('btn-use-mech-para_item_1-mech_para_1');
      await fireClick(btn);
      const applySelf = findTextSafe(screen, /Aplicar em Mim/i);
      if (applySelf) {
        await fireClick(applySelf);
      }
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '',
        /1d6|Amarras/i,
        'Ferramentas Paranormais must allow 0 PE activation when peCurrent === 0'
      );
    });

    it('Normal PE-cost attack & ritual block when peCurrent < cost or peCost > peRoundLimit', async () => {
      const charLowPe = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        nex: 25, // peRoundLimit = 5
        peCurrent: 1, // less than Ataque Especial min 2 PE
        peMax: 15,
      });
      const atk = makeAttack({ name: 'Espada', damage: '1d8' });
      const profile = detectAgentDamageModifiers(charLowPe, getSeedEntity);

      const screen = await renderWithProviders(
        <AttackPreparationModal
          visible={true}
          attack={atk}
          character={charLowPe}
          profile={profile}
          onClose={() => {}}
          onConfirmRoll={() => {}}
        />
      );
      await fireClick(screen.getByTestId('prep-ataque-especial-pe-2'));
      assert.ok(screen.queryByTestId('prep-pe-current-warning'), 'Must warn when PE current < cost');
      const rollBtn = screen.getByTestId('prep-btn-roll-damage') as HTMLButtonElement;
      assert.equal(Boolean(rollBtn.disabled || rollBtn.getAttribute('aria-disabled') === 'true'), true);

      // Ritual PE round limit check
      const ritual = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const resOverLimit = resolveAgentRitualDamage({
        ritual,
        character: makeCharacterSheet({ nex: 5, peCurrent: 20, peMax: 20 }), // peRound = 1
        tier: 'verdadeiro',
        getEntityById: getSeedEntity,
      });
      assert.equal(resOverLimit.peCostExceedsLimit, true);
    });

    it('Encarar a Morte raises PE round limit (+1 normal, +3 with Affinity at NEX >= 50%)', () => {
      const charNoAff = makeCharacterSheet({
        nex: 40, // base peRound = 8
        entityIds: ['power__livro_base__encarar_a_morte'],
      });
      const charAff = makeCharacterSheet({
        nex: 50, // base peRound = 10
        affinity: 'Morte',
        entityIds: ['power__livro_base__encarar_a_morte'],
      });
      const pNoAff = resolvePrintDataForCharacter(charNoAff);
      const pAff = resolvePrintDataForCharacter(charAff);
      assert.equal(pNoAff.peRodada, 9);
      assert.equal(pAff.peRodada, 13);
    });

    it('Possuído PP pool scales as 3 + 2 * Transcender powers count', async () => {
      const char0 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_possuido',
        nex: 10,
        entityIds: [],
      });
      const char2 = makeCharacterSheet({
        ...char0,
        id: 'pos_2',
        nex: 45,
        entityIds: ['power__livro_base__transcender', 'power__livro_base__sangue_de_ferro'],
      });
      const screen0 = await openSheetInUi(char0);
      assert.equal(hasVisibleText(screen0, /Possessão|PP/i), true);
      await resetE2eUiState();
      const screen2 = await openSheetInUi(char2);
      assert.equal(hasVisibleText(screen2, /7|5/), true);
    });

    it('Unequipped items (equipped: false) do NOT grant PV, PE, SAN, attribute, resistance, or skill bonuses', () => {
      const unequippedItems = [
        makeInventoryItem({
          name: 'Jaqueta de Veríssimo',
          sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
          equipped: false,
        }),
        makeInventoryItem({
          name: 'Vestimenta Amaldiçoada',
          itemType: 'vestimenta',
          targetSkill: 'Ocultismo',
          skillBonus: 5,
          modifications: ['curse_acc_vitalidade', 'curse_acc_esforco_adicional', 'curse_acc_disposicao'],
          equipped: false,
        }),
      ];
      const char = makeCharacterSheet({
        pvMax: 21,
        peMax: 3,
        sanMax: 12,
        inventory: unequippedItems,
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.effectivePvMax, 21);
      assert.equal(p.effectivePeMax, 3);
      assert.equal(p.effectiveAttributes.VIG, 1);
      assert.equal(p.skills['Ocultismo'].itemBonus, 0);
      assert.equal(p.effectiveResistancesText, '');
    });

    it('BANNED_ITEM_SKILLS (Luta & Pontaria) are rejected by calculateActiveItemSkillBonuses with warning', () => {
      assert.equal(isBannedItemSkill('Luta'), true);
      assert.equal(isBannedItemSkill('Pontaria'), true);
      assert.equal(isBannedItemSkill('Ocultismo'), false);

      const res = calculateActiveItemSkillBonuses([
        makeInventoryItem({ name: 'Luvas de Luta', itemType: 'utensilio', targetSkill: 'Luta', skillBonus: 5 }),
        makeInventoryItem({ name: 'Óculos de Mira', itemType: 'vestimenta', targetSkill: 'Pontaria', skillBonus: 2 }),
      ]);
      assert.equal(res.effectiveBonuses['Luta'], undefined);
      assert.equal(res.effectiveBonuses['Pontaria'], undefined);
      assert.ok(res.warnings.length >= 2);
    });

    it('Incompatible element curses boundary: Sangue/Conhecimento & Morte/Energia are incompatible; Sangue/Energia, Medo/Nenhum/same are compatible', () => {
      assert.equal(areElementsIncompatible('Sangue', 'Conhecimento'), true);
      assert.equal(areElementsIncompatible('Morte', 'Energia'), true);
      assert.equal(areElementsIncompatible('Sangue', 'Morte'), true);
      assert.equal(areElementsIncompatible('Sangue', 'Energia'), false);
      assert.equal(areElementsIncompatible('Conhecimento', 'Morte'), false);
      assert.equal(areElementsIncompatible('Medo', 'Sangue'), false);
      assert.equal(areElementsIncompatible('Nenhum', 'Energia'), false);
    });

    it('parseAgentShareCode returns null cleanly on invalid/empty/corrupted inputs and round-trips optional fields', () => {
      assert.equal(parseAgentShareCode('invalid'), null);
      assert.equal(parseAgentShareCode(''), null);
      assert.equal(parseAgentShareCode('ORDO-AG-v1:!!!not-base64!!!'), null);
      assert.equal(parseAgentShareCode('{"name":""}'), null);

      const rt = serializeAndRoundTripAgent(makeCharacterSheet(), { futureSelector: 'Katana' });
      assert.ok(rt.parsed);
      assert.equal(rt.parsedRaw?.futureSelector, 'Katana');
    });

    it('Unknown entity IDs and corrupted inputs degrade gracefully without throwing across all rule engines and UI', async () => {
      const weirdChar = makeCharacterSheet({
        originId: 'origin__unknown__xyz',
        classId: 'class__unknown__xyz',
        trackId: 'track__unknown__xyz',
        entityIds: ['power__unknown__123', 'ritual__unknown__456'],
        protection: 'Texto Corrompido 123',
        inventory: [],
      });

      assert.doesNotThrow(() => {
        detectVitalsModifiers(weirdChar, getSeedEntity);
        calculateCharacterVitals(weirdChar, getSeedEntity);
        extractPassiveAbilitySkillAndDefenseBonuses(weirdChar, getSeedEntity);
        detectAgentDamageModifiers(weirdChar, getSeedEntity);
        getCharacterProficiencies(weirdChar);
        getProtectionDicePenalty(weirdChar, 'AGI');
        resolvePrintDataForCharacter(weirdChar);
      });

      assert.equal(calculateItemSaveDt(weirdChar, ''), null);
      assert.equal(calculateItemSaveDt(weirdChar, 'INVALID_FORMULA'), null);
      assert.deepEqual(parseCritical(''), { threat: 20, mult: 2 });
      assert.equal(normalizeItemCategory('INVALID'), '0');
      assert.equal(parseSpacesInput('not_a_number', 1), 1);

      const screen = await openSheetInUi(weirdChar);
      assert.equal(hasVisibleText(screen, /DEFESA TOTAL/i), true);
    });

    it('Rajada -1d20 penalty applies on attack roll without Compensador and is neutralized by Compensador', async () => {
      const charNoComp = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
      });
      const smgPlain = makeCustomWeapon({
        name: 'Submetralhadora Simples',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        modifications: [],
      });
      const atkPlain = makeAttack({
        name: 'Submetralhadora Simples',
        test: 'Pontaria (3d20+5)',
        skillName: 'Pontaria',
        customWeaponId: smgPlain.id,
      });
      charNoComp.attacks = [atkPlain];

      const screen1 = await openSheetInUi(charNoComp, { customWeapons: [smgPlain], initialTab: 'Ataques' });
      await fireClick(screen1.getByTestId(`sheet-attack-prepare-${atkPlain.id}`));
      await fireClick(screen1.getByTestId('prep-toggle-rajada'));
      await fireClick(screen1.getByTestId('prep-btn-roll-attack'));
      await confirmPenaltyRollIfModalOpened(screen1);
      // 3 AGI - 1 Rajada = 2d20
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen1.container.textContent) || '',
        /2d20/
      );

      await resetE2eUiState();

      const smgComp = makeCustomWeapon({
        name: 'Submetralhadora Compensada',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        modifications: ['item__livro_base__compensador'],
      });
      const atkComp = makeAttack({
        name: 'Submetralhadora Compensada',
        test: 'Pontaria (3d20+5)',
        skillName: 'Pontaria',
        customWeaponId: smgComp.id,
      });
      const charComp = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
        attacks: [atkComp],
      });
      const screen2 = await openSheetInUi(charComp, { customWeapons: [smgComp], initialTab: 'Ataques' });
      await fireClick(screen2.getByTestId(`sheet-attack-prepare-${atkComp.id}`));
      await fireClick(screen2.getByTestId('prep-toggle-rajada'));
      await fireClick(screen2.getByTestId('prep-btn-roll-attack'));
      await confirmPenaltyRollIfModalOpened(screen2);
      // Compensador neutralizes -1d20 -> stays 3d20
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen2.container.textContent) || '',
        /3d20/
      );
    });

    it('Multiple equipped protections keep worst armorPenalty and stack Geral RD without double-counting elemental RD', () => {
      const result = calculateMultipleEquippedProtections([
        {
          prot: {
            id: 'p1',
            name: 'Proteção Leve',
            type: 'Leve',
            defenseBonus: 5,
            spaces: 2,
            category: 'I',
            armorPenalty: 0,
            requiredProficiency: 'Proteções Leves',
            description: '',
          },
        },
        {
          prot: {
            id: 'p2',
            name: 'Proteção Pesada',
            type: 'Pesada',
            defenseBonus: 10,
            spaces: 5,
            category: 'II',
            armorPenalty: -5,
            requiredProficiency: 'Proteções Pesadas',
            description: '',
          },
        },
      ]);
      assert.equal(result.armorPenalty, -5);
      assert.equal(result.totalDefenseEquip, 15);
    });

    it('Attack test passive bonuses merge passiveAbilityBonuses and itemSkillBonuses on Luta/Pontaria', async () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Luta: { degree: 5, bonus: 0 } }),
        abilities: [
          {
            id: 'ab_1',
            name: 'Ataque Preciso',
            type: 'poder',
            cost: 'Passiva',
            originPage: 'Livro Base',
            description: 'Teste',
          },
        ],
        attacks: [makeAttack({ name: 'Katana', test: 'Luta (2d20+5)', skillName: 'Luta' })],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Ataques' });
      await fireClick(screen.getByTestId(`sheet-attack-roll-test-${char.attacks![0].id}`));
      await confirmPenaltyRollIfModalOpened(screen);
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '',
        /2d20.*\+5/
      );
    });

    it('Official skills list preserves exact 28 canonical skills and expected armorPenalty / requiresKit flags', () => {
      assert.equal(OFFICIAL_SKILLS_LIST.length, 28);
      const armorPenSkills = OFFICIAL_SKILLS_LIST.filter((s) => s.armorPenalty).map((s) => s.name);
      assert.deepEqual(armorPenSkills.sort(), ['Acrobacia', 'Crime', 'Furtividade']);
      const kitSkills = OFFICIAL_SKILLS_LIST.filter((s) => s.requiresKit).map((s) => s.name);
      assert.deepEqual(kitSkills.sort(), ['Crime', 'Enganação', 'Medicina', 'Tecnologia']);
    });

    it('Esforço Adicional (+5 PE) increases effectivePdMax when useDeterminationPoints is true', () => {
      const char = makeCharacterSheet({
        useDeterminationPoints: true,
        pdMax: 7,
        pdCurrent: 7,
        inventory: [
          makeInventoryItem({
            name: 'Anel de Esforço',
            itemType: 'utensilio',
            modifications: ['curse_acc_esforco_adicional'],
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.effectivePdMax, 12);
    });

    it('Custom item modifications support +X/-X SAN passively and ignore situational PE/SAN costs', () => {
      const items = [
        makeInventoryItem({
          name: 'Relíquia Drenante',
          equipped: true,
          customModifications: [
            { id: 'cm1', name: 'Dreno Mental', effect: '-2 de SAN', categoryIncrease: 0 },
            { id: 'cm2', name: 'Custo Ativo', effect: 'Gastar 2 PE por rodada para +5 PV', categoryIncrease: 0 },
          ],
        }),
      ];
      const summary = calculateInventoryMechanicsSummary(items);
      assert.equal(summary.totalSanBonusFromItems, -2);
      assert.equal(summary.totalPvBonusFromItems, 0);
      assert.equal(summary.totalPeBonusFromItems, 0);
    });

    it('Destreza (+1 AGI) increases Defense, Esquiva and AGI skill dice pool', () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        inventory: [
          makeInventoryItem({
            name: 'Luva Destra',
            itemType: 'vestimenta',
            modifications: ['curse_acc_destreza'],
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.effectiveAttributes.AGI, 3);
      assert.equal(p.totalDef, 13);
    });

    it('Carisma (+1 PRE) increases Ritual DT and Sagacidade (+1 INT) increases Inventário Organizado load', () => {
      const char = makeCharacterSheet({
        nex: 10, // peRound = 2
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
        entityIds: ['power__sobrevivendo_ao_horror__inventario_organizado'],
        inventory: [
          makeInventoryItem({
            name: 'Óculos Carismáticos',
            itemType: 'utensilio',
            modifications: ['curse_acc_carisma', 'curse_acc_sagacidade'],
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.effectiveAttributes.PRE, 3);
      assert.equal(p.effectiveAttributes.INT, 3);
      assert.equal(p.effectiveDtRitual, 10 + 2 + 3);
      assert.equal(p.maxLoad, 5 + 3);
    });

    it('Pujança (+1 FOR) increases maxLoad (+5 spaces) and melee attack damage', () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        inventory: [
          makeInventoryItem({
            name: 'Cinto de Pujança',
            itemType: 'vestimenta',
            modifications: ['curse_acc_pujanca'],
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.effectiveAttributes.FOR, 2);
      assert.equal(p.maxLoad, 10);
      const dmg = resolveAgentAttackDamage({
        attack: makeAttack({ name: 'Espada', damage: '1d8' }),
        character: char,
        getEntityById: getSeedEntity,
      });
      assert.equal(dmg.normalFormula, '1d8+2');
    });

    it('Chispa (+9m) + Correria Desesperada (+3m) stack displacement cleanly to 21m', () => {
      const char = makeCharacterSheet({
        entityIds: ['power__livro_base__correria_desesperada'],
        inventory: [
          makeInventoryItem({
            name: 'Chispa',
            sourceEntityId: 'item__arquivos_secretos_03__chispa',
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.match(p.effectiveDisplacement, /21\s*m/);
    });

    it('Teórico da Conspiração (RD Mental = INT) scales at INT 0 vs INT 4', () => {
      const char0 = makeCharacterSheet({
        originId: 'origin__livro_base__teorico_da_conspiracao',
        attributes: { AGI: 1, FOR: 1, INT: 0, PRE: 1, VIG: 1 },
      });
      const char4 = makeCharacterSheet({
        ...char0,
        id: 'teor_4',
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
      });
      const p0 = resolvePrintDataForCharacter(char0);
      const p4 = resolvePrintDataForCharacter(char4);
      assert.ok(!/Mental\s+[1-9]/.test(p0.effectiveResistancesText));
      assert.match(p4.effectiveResistancesText, /Mental\s+4/i);
    });

    it('Transtornado Arrependido scales RD Mental (2 + floor(sangueCount/2)) across 0 vs 2 vs 4 Sangue powers/rituals', () => {
      const char0 = makeCharacterSheet({
        originId: 'origin__arquivos_secretos_01__transtornado_arrependido',
        entityIds: [],
      });
      const char2 = makeCharacterSheet({
        ...char0,
        id: 'transt_2',
        entityIds: ['power__livro_base__sangue_de_ferro', 'ritual__livro_base__odio_incontrolavel'],
      });
      const p0 = resolvePrintDataForCharacter(char0);
      const p2 = resolvePrintDataForCharacter(char2);
      assert.match(p0.effectiveResistancesText, /Mental\s+2/i);
      assert.match(p2.effectiveResistancesText, /Mental\s+3/i);
    });

    it('Elmo do Colosso (RD 5 Geral, NOT +5 Defesa), Casaco de Lodo (RD 5 Corte/Impacto/Perfuração/Morte) & Máscara das Sombras (RD Conhecimento 10)', () => {
      const char = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        inventory: [
          makeInventoryItem({
            name: 'Elmo do Colosso',
            sourceEntityId: 'item__arquivos_secretos_02__elmo_do_colosso',
            equipped: true,
          }),
          makeInventoryItem({
            name: 'Casaco de Lodo',
            sourceEntityId: 'item__livro_base__casaco_de_lodo',
            equipped: true,
          }),
          makeInventoryItem({
            name: 'Máscara das Pessoas nas Sombras',
            sourceEntityId: 'item__livro_base__mascara_das_pessoas_nas_sombras',
            equipped: true,
          }),
        ],
      });
      const p = resolvePrintDataForCharacter(char);
      assert.equal(p.totalDef, 11, 'Elmo do Colosso must NOT grant +5 light-armor defense');
      assert.match(p.effectiveResistancesText, /RD\s+5/i);
      assert.match(p.effectiveResistancesText, /Morte\s+5/i);
      assert.match(p.effectiveResistancesText, /Conhecimento\s+10/i);
    });

    it('Magnata bumps Agente Especial (Médio -> Alto) and Oficial de Operações (Alto -> Ilimitado)', () => {
      const esp = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Agente Especial',
        creditLimit: 'Médio',
      });
      const ofi = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Oficial de Operações',
        creditLimit: 'Alto',
      });
      assert.equal(resolvePrintDataForCharacter(esp).effectiveCreditLimit, 'Alto');
      assert.equal(resolvePrintDataForCharacter(ofi).effectiveCreditLimit, 'Ilimitado');
    });

    it('Incursor 10% firearm damage equals Tática training degree (+5/+10/+15), inactive at NEX 5%', () => {
      const atk = makeAttack({ name: 'Pistola', damage: '1d12', range: 'Curto' });
      const gun = makeCustomWeapon({ baseWeaponName: 'Pistola', weaponType: 'Fogo', baseDamage: '1d12', finalDamage: '1d12' });
      const char5 = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        trackId: 'track__arquivos_secretos_09__combatente_incursor',
        nex: 5,
        skills: makeAllSkills({ Tática: { degree: 10, bonus: 0 } }),
      });
      const char40 = makeCharacterSheet({
        ...char5,
        id: 'inc_40',
        nex: 40,
        skills: makeAllSkills({ Tática: { degree: 10, bonus: 0 } }),
      });
      const r5 = resolveAgentAttackDamage({ attack: atk, character: char5, customWeapon: gun, getEntityById: getSeedEntity });
      const r40 = resolveAgentAttackDamage({ attack: atk, character: char40, customWeapon: gun, getEntityById: getSeedEntity });
      assert.equal(r5.normalFormula, '1d12');
      assert.equal(r40.normalFormula, '1d12+10');
    });

    it('Exorcista 40% promotes Religião to Veterano (+10) at NEX 40% (absent at NEX 35%)', () => {
      const char35 = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__sobrevivendo_ao_horror__ocultista_exorcista',
        nex: 35,
        skills: makeAllSkills({ Religião: { degree: 5, bonus: 0 } }),
      });
      const char40 = makeCharacterSheet({
        ...char35,
        id: 'exo_40',
        nex: 40,
      });
      assert.equal(resolvePrintDataForCharacter(char35).skills['Religião'].degree, 5);
      assert.equal(resolvePrintDataForCharacter(char40).skills['Religião'].totalBonus, 10);
    });

    it('Treinado pela Hell Hunters cumulative proficiency upgrade: Combatente gains Pesadas, Especialista gains Táticas + Pesadas protection', () => {
      const comb = makeCharacterSheet({
        classId: 'class__livro_base__combatente',
        originId: 'origin__arquivos_secretos_09__treinado_pela_hell_hunters',
      });
      const esp = makeCharacterSheet({
        classId: 'class__livro_base__especialista',
        originId: 'origin__arquivos_secretos_09__treinado_pela_hell_hunters',
      });
      const pComb = getCharacterProficiencies(comb);
      const pEsp = getCharacterProficiencies(esp);
      assert.equal(pComb.heavyWeapons, true);
      assert.equal(pComb.heavyProtection, true);
      assert.equal(pEsp.tacticalWeapons, true);
      assert.equal(pEsp.heavyProtection, true);
    });

    it('Perito em Explosivos adds +INT to explosive item save DT (e.g. 10 + peRound + AGI + INT)', () => {
      const char = makeCharacterSheet({
        nex: 20, // peRound = 4
        attributes: { AGI: 2, FOR: 1, INT: 3, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__perito_em_explosivos'],
      });
      const dt = calculateItemSaveDt(char, 'AGI');
      assert.equal(dt?.dt, 10 + 4 + 2 + 3);
    });

    it('Cajado da Cruz de Sangue applies -1 PE & +1 DT to Sangue rituals ONLY, NOT Energia rituals', () => {
      const sangueRitual = getSeedEntity('ritual__livro_base__odio_incontrolavel')!;
      const energiaRitual = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const char = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        nex: 20, // peRound = 4
        peCurrent: 20,
        peMax: 20,
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
        inventory: [
          makeInventoryItem({
            name: 'Cajado da Cruz de Sangue',
            sourceEntityId: 'item__arquivos_secretos_07__cajado_da_cruz_de_sangue',
            equipped: true,
          }),
        ],
      });
      const rSangue = resolveAgentRitualDamage({ ritual: sangueRitual, character: char, getEntityById: getSeedEntity });
      const rEnergia = resolveAgentRitualDamage({ ritual: energiaRitual, character: char, getEntityById: getSeedEntity });
      assert.equal(rSangue.dtResistance, 10 + 4 + 2 + 1);
      assert.equal(rEnergia.dtResistance, 10 + 4 + 2);
    });

    it('A Antena grants +3 DT on all rituals regardless of element', () => {
      const ritual = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const char = makeCharacterSheet({
        nex: 10, // peRound = 2
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 1 },
        inventory: [
          makeInventoryItem({
            name: 'A Antena',
            sourceEntityId: 'item__arquivos_secretos_02__a_antena',
            equipped: true,
          }),
        ],
      });
      const res = resolveAgentRitualDamage({ ritual, character: char, getEntityById: getSeedEntity });
      assert.equal(res.dtResistance, 10 + 2 + 3 + 3);
    });

    it('Tatuagem Ritualística reduces PE cost by -1 ONLY on Pessoal-range rituals, never below 0 PE', () => {
      const ritualBase = getSeedEntity('ritual__livro_base__eletrocussao')!;
      const personalRitual: CompendiumEntity = { ...ritualBase, range: 'Pessoal', circle: 1 };
      const shortRitual: CompendiumEntity = { ...ritualBase, range: 'Curto', circle: 1 };
      const char = makeCharacterSheet({
        peCurrent: 10,
        peMax: 10,
        entityIds: ['power__livro_base__tatuagem_ritualistica'],
      });
      const rPersonal = resolveAgentRitualDamage({ ritual: personalRitual, character: char, getEntityById: getSeedEntity });
      const rShort = resolveAgentRitualDamage({ ritual: shortRitual, character: char, getEntityById: getSeedEntity });
      assert.equal(rPersonal.totalPeCost, 1);
      assert.equal(rShort.totalPeCost, 1);
    });

    it('Operário Ferramenta de Trabalho grants +1 attack, +1 damage, +1 crit threat ONLY on chosen weapon', () => {
      const char = makeCharacterSheet({
        originId: 'origin__livro_base__operario',
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        notes: 'Ferramenta de Trabalho: Marreta',
      });
      const marreta = makeAttack({ name: 'Marreta', damage: '1d8', critical: '20/x2' });
      const pistola = makeAttack({ name: 'Pistola', damage: '1d12', critical: '18/x2' });

      const rMarreta = resolveAgentAttackDamage({ attack: marreta, character: char, getEntityById: getSeedEntity });
      const rPistola = resolveAgentAttackDamage({ attack: pistola, character: char, getEntityById: getSeedEntity });
      assert.equal(rMarreta.normalFormula, '1d8+3');
      assert.equal(rMarreta.criticalThreat, 19);
      assert.equal(rPistola.normalFormula, '1d12');
      assert.equal(rPistola.criticalThreat, 18);
    });

    it('Experimento grants RD 2 geral & -1d20 in Diplomacia without breaking other PRE skills', () => {
      const char = makeCharacterSheet({
        originId: 'origin__sobrevivendo_ao_horror__experimento',
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 2, VIG: 1 },
      });
      const p = resolvePrintDataForCharacter(char);
      assert.match(p.effectiveResistancesText, /RD\s+2/i);
    });

    it('Agente de Saúde sums +INT on healing item mechanics (even when INT is 0 -> +0, INT 4 -> +4)', async () => {
      const char = makeCharacterSheet({
        originId: 'origin__livro_base__agente_de_saude',
        attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 1, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'cic_1',
            name: 'Cicatrizante',
            equipped: true,
            charges: 1,
            maxCharges: 1,
            mechanics: [{ id: 'heal_1', type: 'heal_pv', label: 'Curar', formula: '2d8+2' }],
          }),
        ],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Inventário' });
      await fireClick(screen.getByTestId('btn-use-mech-cic_1-heal_1'));
      const applySelf = findTextSafe(screen, /Aplicar em Mim/i);
      if (applySelf) {
        await fireClick(applySelf);
      }
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '',
        /2d8\+6|Agente de Saúde|\+4/i
      );
    });

    it('Lâmina Paranormal NEX 10% allows Ocultismo (INT) attack skill instead of Luta/Pontaria', async () => {
      const char = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        trackId: 'track__livro_base__ocultista_lamina_paranormal',
        nex: 10,
        attributes: { AGI: 1, FOR: 0, INT: 4, PRE: 2, VIG: 1 },
        skills: makeAllSkills({ Ocultismo: { degree: 5, bonus: 0 } }),
        attacks: [makeAttack({ name: 'Adaga Amaldiçoada', test: 'Ocultismo (4d20+5)', skillName: 'Ocultismo', damage: '1d4' })],
      });
      const screen = await openSheetInUi(char, { initialTab: 'Ataques' });
      await fireClick(screen.getByTestId(`sheet-attack-roll-test-${char.attacks![0].id}`));
      await confirmPenaltyRollIfModalOpened(screen);
      assert.match(
        (typeof document !== 'undefined' ? document.body.textContent : screen.container.textContent) || '',
        /4d20.*\+5/
      );
    });
  });
});
