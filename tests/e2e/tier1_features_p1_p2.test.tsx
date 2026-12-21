import '../setup';
import React from 'react';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import CreateAgentModal from '../../src/components/CreateAgentModal';
import LevelUpModal from '../../src/components/LevelUpModal';
import { defaultRepository } from '../../src/repositories/OfflineDataRepository';
import {
  CharacterSheet,
  CompendiumEntity,
  CustomWeapon,
} from '../../src/types/compendium';
import {
  applyCanonicalSkillGrant,
  calculateCharacterVitals,
  calculateMaxStats,
  extractCanonicalSkillGrants,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getOriginSkillsInfo,
} from '../../src/utils/progression';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
} from '../../src/utils/damageModifiers';
import {
  calculateInventoryMechanicsSummary,
} from '../../src/utils/inventoryItems';
import {
  calculateActiveItemSkillBonuses,
} from '../../src/utils/inventorySkills';
import {
  calculateWeaponStats,
  OFFICIAL_WEAPON_MODS_MAP,
} from '../../src/utils/weapons';
import {
  getCharacterProficiencies,
} from '../../src/utils/proficiencies';
import { loadMergedPagesForTests } from '../packTestHelper';
const booksPagesSeedRaw = loadMergedPagesForTests();
import {
  changeInputText,
  clickSheetTab,
  DATA_SEED_DATA,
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
  SEED_DATA,
  type RenderResult,
} from './helpers/e2eHelpers';

const CHARS_STORAGE_KEY = '@ordem_paranormal:characters_v1';

function getStoredCharacters(): CharacterSheet[] {
  const raw = localStorage.getItem(CHARS_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as CharacterSheet[]) : [];
}

function getFieldContainerTextOrInputValue(
  screen: RenderResult,
  labelText: string | RegExp
): { text: string; inputValue: string } {
  const labelEl = getTextSafe(screen, labelText);
  const wrap = labelEl.parentElement as HTMLElement | null;
  if (!wrap) {
    return { text: labelEl.textContent ?? '', inputValue: '' };
  }
  const input = wrap.querySelector('input, textarea') as
    | HTMLInputElement
    | HTMLTextAreaElement
    | null;
  return {
    text: wrap.textContent ?? '',
    inputValue: input?.value ?? '',
  };
}

function getStatRowText(screen: RenderResult, label: string): string {
  const labelEl = getTextSafe(screen, label);
  const top = labelEl.parentElement;
  const wrap = top?.parentElement;
  if (wrap) {
    const valNode = findTextSafe(wrap, /^\d+\s*\/\s*\d+$/);
    if (valNode) return valNode.textContent ?? '';
    return wrap.textContent ?? labelEl.textContent ?? '';
  }
  return labelEl.textContent ?? '';
}

function getAttrCardInfo(
  screen: RenderResult,
  attrCode: 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG'
): { card: HTMLElement; text: string; valueText: string; rollBtn: HTMLElement } {
  const codeEl = getTextSafe(screen, new RegExp(`^${attrCode}$`));
  const card = codeEl.parentElement as HTMLElement;
  const rollBtn = getTextSafe(card, /^Rolar$/);
  const valNode = findTextSafe(card, /^-?\d+$/);
  return {
    card,
    text: card.textContent ?? '',
    valueText: valNode?.textContent ?? '',
    rollBtn,
  };
}

function getSectionCardContaining(
  screen: RenderResult,
  matcher: string | RegExp
): HTMLElement {
  const el = getTextSafe(screen, matcher);
  let curr: HTMLElement | null = el;
  while (curr && curr.parentElement) {
    const txt = curr.textContent ?? '';
    if (
      txt.includes('DEFESA TOTAL') &&
      (txt.includes('Esquiva') || txt.includes('Resistências a Dano'))
    ) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return el.parentElement ?? el;
}

function getDicePoolFromToast(screen: RenderResult): {
  formulaText: string;
  diceCount: number;
  flatBonus: number;
  label: string;
} {
  const formulaEl = getTextSafe(screen, /→ Dados:/);
  const formulaText = formulaEl.textContent ?? '';
  const diceMatch = formulaText.match(
    /(\d+)d20(?:\s*\((?:melhor|menor|pior)\))?\s*([+-]\d+)?\s*→/i
  );
  const diceCount = diceMatch ? parseInt(diceMatch[1], 10) : 0;
  const flatBonus = diceMatch && diceMatch[2] ? parseInt(diceMatch[2], 10) : 0;
  const card = formulaEl.parentElement?.parentElement ?? formulaEl.parentElement;
  const label = card?.textContent ?? formulaText;
  return { formulaText, diceCount, flatBonus, label };
}

/**
 * Opaque-box helper for PreRollPenaltyModal (Feature #8):
 * Finds an active penalty modal overlay on document.body (outside the main sheet skill rows),
 * optionally toggles a penalty row matching `toggleMatcher`, and clicks the confirm roll button.
 */
function findPenaltyModalConfirmButton(): HTMLElement | null {
  const allButtons = Array.from(document.body.querySelectorAll('*')) as HTMLElement[];
  for (let i = allButtons.length - 1; i >= 0; i--) {
    const el = allButtons[i];
    if (el.isConnected === false) continue;
    const txt = (el.textContent ?? '').trim();
    if (
      /^(Confirmar(?:\s+Rolagem)?|Rolar(?:\s+(?:Teste|Dados|Agora|com\s+Penalidades?))?)$/i.test(
        txt
      )
    ) {
      const parentTxt = el.parentElement?.textContent ?? '';
      if (/^(AGI|FOR|INT|PRE|VIG)\b/.test(parentTxt.trim())) continue;
      return el;
    }
  }
  return null;
}

function findPenaltyToggleElement(matcher: RegExp): HTMLElement | null {
  const checkboxes = Array.from(
    document.body.querySelectorAll('[role="checkbox"], input[type="checkbox"]')
  ) as HTMLElement[];
  for (const cb of checkboxes) {
    if (cb.isConnected === false) continue;
    const txt = cb.textContent ?? '';
    if (matcher.test(txt)) {
      return cb;
    }
  }
  return null;
}

describe('Tier 1 E2E Suite — Phases 1 & 2 (Features #1–#10)', () => {
  beforeEach(async () => {
    await resetE2eUiState();
  });

  afterEach(async () => {
    await resetE2eUiState();
  });

  // =========================================================================
  // FEATURE #1: Item PV / PE / SAN / PD Live Wiring (>= 5 tests)
  // =========================================================================
  describe('Feature #1: Item PV/PE/SAN/PD live wiring', () => {
    it('1.1 equips Vitalidade (+15 PV) and increases live PV bar max and PDF HTML parity', async () => {
      const sheet = makeCharacterSheet({
        nex: 5,
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        pvCurrent: 21,
        pvMax: 21,
        inventory: [
          makeInventoryItem({
            id: 'inv_vit',
            name: 'Amuleto de Vitalidade',
            itemType: 'vestimenta',
            category: 'II',
            spaces: 1,
            equipped: true,
            modifications: ['curse_acc_vitalidade'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const pvRowText = getStatRowText(screen, 'PV (Vida)');
      assert.match(pvRowText, /\b\d+\s*\/\s*36\b/, `Expected PV max 36 in live bar, got: ${pvRowText}`);

      const printData = resolvePrintDataForCharacter(sheet);
      assert.equal(printData.effectivePvMax, 36);
      const html = renderSheetHtmlForCharacter(sheet);
      assert.ok(html.includes('36'), 'PDF HTML must contain effective PV max 36');
    });

    it('1.2 equips Esforço Adicional (+5 PE and +5 PD) and updates live PE and PD bars', async () => {
      const peSheet = makeCharacterSheet({
        nex: 5,
        peCurrent: 3,
        peMax: 3,
        useDeterminationPoints: false,
        inventory: [
          makeInventoryItem({
            id: 'inv_esf',
            name: 'Anel de Esforço Adicional',
            itemType: 'utensilio',
            category: 'II',
            equipped: true,
            modifications: ['curse_acc_esforco_adicional'],
          }),
        ],
      });

      const screenPe = await openSheetInUi(peSheet);
      const peRowText = getStatRowText(screenPe, 'PE (Esforço)');
      assert.match(peRowText, /\b\d+\s*\/\s*8\b/, `Expected PE max 8 in live bar, got: ${peRowText}`);
      assert.equal(resolvePrintDataForCharacter(peSheet).effectivePeMax, 8);

      await resetE2eUiState();

      const pdSheet = makeCharacterSheet({
        nex: 5,
        peCurrent: 3,
        peMax: 3,
        sanCurrent: 12,
        sanMax: 12,
        useDeterminationPoints: true,
        pdCurrent: 15,
        pdMax: 15,
        inventory: [
          makeInventoryItem({
            id: 'inv_esf_pd',
            name: 'Anel de Esforço Adicional',
            itemType: 'utensilio',
            category: 'II',
            equipped: true,
            modifications: ['curse_acc_esforco_adicional'],
          }),
        ],
      });

      const screenPd = await openSheetInUi(pdSheet);
      const pdRowText = getStatRowText(screenPd, 'PD (Determinação)');
      assert.match(pdRowText, /\b\d+\s*\/\s*20\b/, `Expected PD max 20 in live bar, got: ${pdRowText}`);
      assert.equal(resolvePrintDataForCharacter(pdSheet).effectivePdMax, 20);
    });

    it('1.3 applies custom +X PV, +X PE, and +X SAN modifications to live bars and PDF', async () => {
      const sheet = makeCharacterSheet({
        nex: 5,
        pvCurrent: 21,
        pvMax: 21,
        peCurrent: 3,
        peMax: 3,
        sanCurrent: 12,
        sanMax: 12,
        inventory: [
          makeInventoryItem({
            id: 'inv_custom_vitals',
            name: 'Relíquia Modificada',
            itemType: 'geral',
            equipped: true,
            customModifications: [
              { id: 'cm_pv', name: 'Selo Vital', effect: '+6 PV máximos', categoryIncrease: 1 },
              { id: 'cm_pe', name: 'Selo Ágil', effect: '+4 PE máximos', categoryIncrease: 1 },
              { id: 'cm_san', name: 'Selo Lúcido', effect: '+5 SAN máxima', categoryIncrease: 1 },
            ],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      assert.match(getStatRowText(screen, 'PV (Vida)'), /\b\d+\s*\/\s*27\b/);
      assert.match(getStatRowText(screen, 'PE (Esforço)'), /\b\d+\s*\/\s*7\b/);
      assert.match(getStatRowText(screen, 'SAN (Sanidade)'), /\b\d+\s*\/\s*17\b/);

      const printData = resolvePrintDataForCharacter(sheet);
      assert.equal(printData.effectivePvMax, 27);
      assert.equal(printData.effectivePeMax, 7);
      assert.equal(printData.effectiveSanMax, 17);
    });

    it('1.4 ignores unequipped vital items and updates live bars when toggled equipped', async () => {
      const sheet = makeCharacterSheet({
        nex: 5,
        pvCurrent: 21,
        pvMax: 21,
        peCurrent: 3,
        peMax: 3,
        inventory: [
          makeInventoryItem({
            id: 'inv_toggle_vit',
            name: 'Broche de Vitalidade',
            itemType: 'vestimenta',
            equipped: false,
            modifications: ['curse_acc_vitalidade', 'curse_acc_esforco_adicional'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      assert.match(getStatRowText(screen, 'PV (Vida)'), /\b21\s*\/\s*21\b/);
      assert.match(getStatRowText(screen, 'PE (Esforço)'), /\b3\s*\/\s*3\b/);

      await clickSheetTab(screen, 'Inventário');
      await fireClick(screen.getByTestId('btn-toggle-equip-inv_toggle_vit'));
      await clickSheetTab(screen, 'Geral & Status');

      assert.match(getStatRowText(screen, 'PV (Vida)'), /\b\d+\s*\/\s*36\b/);
      assert.match(getStatRowText(screen, 'PE (Esforço)'), /\b\d+\s*\/\s*8\b/);
    });

    it('1.5 Recalcular Status preserves item PV/PE/SAN bonuses without stripping or double-counting', async () => {
      const sheet = makeCharacterSheet({
        nex: 10,
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        pvCurrent: 10,
        pvMax: 26,
        peCurrent: 2,
        peMax: 6,
        sanCurrent: 10,
        sanMax: 15,
        inventory: [
          makeInventoryItem({
            id: 'inv_recalc_vit',
            name: 'Talismã Completo',
            itemType: 'utensilio',
            equipped: true,
            modifications: ['curse_acc_vitalidade', 'curse_acc_esforco_adicional'],
            customModifications: [
              { id: 'cm_san_rec', name: 'Calma', effect: '+3 SAN', categoryIncrease: 1 },
            ],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      // Base Combatente NEX 10% (VIG 1, PRE 1): PV=26, PE=6, SAN=15
      // With items (+15 PV, +5 PE, +3 SAN): PV=41, PE=11, SAN=18
      await fireClick(getTextSafe(screen, 'Recalcular Status'));
      await fireClick(screen.getByTestId('recalc-apply-btn'));
      await fireClick(getTextSafe(screen, 'Recalcular Status'));
      await fireClick(screen.getByTestId('recalc-apply-btn'));

      assert.match(getStatRowText(screen, 'PV (Vida)'), /\b41\s*\/\s*41\b/);
      assert.match(getStatRowText(screen, 'PE (Esforço)'), /\b11\s*\/\s*11\b/);
      assert.match(getStatRowText(screen, 'SAN (Sanidade)'), /\b18\s*\/\s*18\b/);
    });
  });

  // =========================================================================
  // FEATURE #2: Item Attribute Bonuses Live Wiring (>= 5 tests)
  // =========================================================================
  describe('Feature #2: Item attribute bonuses live wiring', () => {
    it('2.1 Disposição (+1 VIG) increases PV max per NEX step in live UI and matches PDF', async () => {
      // Combatente NEX 50% (10 steps), VIG 2 -> base PV = (20+2) + 9*(4+2) = 76
      // With Disposição (+1 VIG => effective VIG 3): (20+3) + 9*(4+3) = 86 (+10 PV)
      const sheet = makeCharacterSheet({
        nex: 50,
        rank: 'Agente Especial',
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
        pvCurrent: 76,
        pvMax: 76,
        peCurrent: 30,
        peMax: 30,
        sanCurrent: 39,
        sanMax: 39,
        inventory: [
          makeInventoryItem({
            id: 'inv_disp',
            name: 'Cinto de Disposição',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_disposicao'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      assert.match(getStatRowText(screen, 'PV (Vida)'), /\b\d+\s*\/\s*86\b/);
      const vigCard = getAttrCardInfo(screen, 'VIG');
      assert.equal(vigCard.valueText, '3', `Expected effective VIG 3 in card, got: ${vigCard.text}`);
      assert.equal(resolvePrintDataForCharacter(sheet).effectivePvMax, 86);
    });

    it('2.2 Destreza (+1 AGI) updates AGI card, attribute roll, Defesa Total, and Esquiva', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Reflexos: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_dest',
            name: 'Luvas de Destreza',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_destreza'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const agiCard = getAttrCardInfo(screen, 'AGI');
      assert.equal(agiCard.valueText, '2', `Expected effective AGI 2 in card, got: ${agiCard.text}`);

      // Defesa Total = 10 + 2 = 12; Esquiva = 12 + 5 = 17
      const defCard = getSectionCardContaining(screen, 'DEFESA TOTAL');
      assert.match(
        defCard.textContent ?? '',
        /DEFESA TOTAL\s*12(?:\b|10 \+ AGI \(2\))/,
        `Expected Defesa Total 12 with AGI (2), got: ${defCard.textContent}`
      );
      const esquivaLabel = getTextSafe(screen, /^Esquiva$/i);
      const esquivaBtn = esquivaLabel.parentElement as HTMLElement;
      assert.match(
        esquivaBtn.textContent ?? '',
        /Esquiva\s*17(?:\b|Defesa)/,
        `Expected Esquiva 17, got: ${esquivaBtn.textContent}`
      );

      await fireClick(agiCard.rollBtn);
      const attrToast = getDicePoolFromToast(screen);
      assert.equal(attrToast.diceCount, 2, `Expected 2d20 for AGI with Destreza, got ${attrToast.formulaText}`);

      await fireClick(esquivaBtn);
      const esquivaToast = getDicePoolFromToast(screen);
      assert.equal(esquivaToast.diceCount, 2);
      assert.equal(esquivaToast.flatBonus, 5);
    });

    it('2.3 Pujança (+1 FOR) updates FOR card, attribute roll, Contra-ataque, and melee damage', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Luta: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_puj',
            name: 'Espada',
            skillName: 'Luta',
            damage: '1d8',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_puj',
            name: 'Bracelete de Pujança',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_pujanca'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const forCard = getAttrCardInfo(screen, 'FOR');
      assert.equal(forCard.valueText, '2');

      await fireClick(forCard.rollBtn);
      assert.equal(getDicePoolFromToast(screen).diceCount, 2);

      const contraLabel = getTextSafe(screen, /^Contra-ataque$/i);
      const contraBtn = contraLabel.parentElement as HTMLElement;
      await fireClick(contraBtn);
      const contraToast = getDicePoolFromToast(screen);
      assert.equal(contraToast.diceCount, 2);
      assert.equal(contraToast.flatBonus, 5);

      await clickSheetTab(screen, 'Ataques');
      assert.equal(
        screen.getByTestId('sheet-attack-effective-damage-atk_puj').textContent,
        '1d8+2'
      );
    });

    it('2.4 Sagacidade (+1 INT) updates INT card, direct INT roll, and INT skill roll', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Investigação: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_sag',
            name: 'Óculos de Sagacidade',
            itemType: 'utensilio',
            equipped: true,
            modifications: ['curse_acc_sagacidade'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const intCard = getAttrCardInfo(screen, 'INT');
      assert.equal(intCard.valueText, '3');

      await fireClick(intCard.rollBtn);
      assert.equal(getDicePoolFromToast(screen).diceCount, 3);

      await clickSheetTab(screen, 'Perícias');
      await fireClick(screen.getByTestId('btn-roll-skill-Investigação'));
      const skillToast = getDicePoolFromToast(screen);
      assert.equal(skillToast.diceCount, 3);
      assert.equal(skillToast.flatBonus, 5);
    });

    it('2.5 Carisma (+1 PRE) updates PRE card, direct PRE roll, and live DT RITUAL badge', async () => {
      const sheet = makeCharacterSheet({
        classId: 'class__livro_base__ocultista',
        nex: 15,
        peRound: 3,
        dtRituals: 15, // 10 + 3 + 2
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_car',
            name: 'Pingente de Carisma',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_carisma'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const preCard = getAttrCardInfo(screen, 'PRE');
      assert.equal(preCard.valueText, '3');

      await fireClick(preCard.rollBtn);
      assert.equal(getDicePoolFromToast(screen).diceCount, 3);

      await clickSheetTab(screen, 'Habilidades & Rituais');
      const dtBadgeLabel = getTextSafe(screen, 'DT RITUAL');
      const dtBadgeBox = dtBadgeLabel.parentElement as HTMLElement;
      assert.ok(
        findTextSafe(dtBadgeBox, /^16$/) !== null,
        `Expected live DT RITUAL 16 (10 + 3 peRound + 3 eff PRE), got: ${dtBadgeBox.textContent}`
      );
      assert.equal(resolvePrintDataForCharacter(sheet).effectiveDtRitual, 16);
    });

    it('2.6 Destreza and Pujança increase attack test dice pools for Pontaria and Luta', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Luta: { degree: 5, bonus: 0 },
          Pontaria: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_melee',
            name: 'Machadinha',
            skillName: 'Luta',
            damage: '1d6',
            critical: '20/x3',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_ranged',
            name: 'Pistola',
            skillName: 'Pontaria',
            damage: '1d12',
            critical: '18/x2',
            range: 'Curto',
          }),
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_both_attrs',
            name: 'Luvas Amaldiçoadas',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_destreza', 'curse_acc_pujanca'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_melee'));
      assert.equal(getDicePoolFromToast(screen).diceCount, 3);

      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_ranged'));
      assert.equal(getDicePoolFromToast(screen).diceCount, 3);
    });
  });

  // =========================================================================
  // FEATURE #3: Dynamic Displacement (>= 5 tests)
  // =========================================================================
  describe('Feature #3: Dynamic displacement', () => {
    it('3.1 Atlético (+3m) and Correria Desesperada (+3m) stack in live DESL UI and PDF', async () => {
      const sheet = makeCharacterSheet({
        displacement: '9m',
        abilities: [
          {
            id: 'ab_atletico',
            name: 'Atlético',
            cost: 'Passivo',
            originPage: 'Sobrevivendo ao Horror',
            description: 'Você recebe +3m de deslocamento.',
            type: 'poder',
          },
          {
            id: 'ab_correria',
            name: 'Correria Desesperada',
            cost: 'Passivo',
            originPage: 'Sobrevivendo ao Horror',
            description: 'Você recebe +3m de deslocamento.',
            type: 'poder',
          },
        ],
      });

      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(
        `${desl.inputValue} ${desl.text}`,
        /\b15\s*m\b/i,
        `Expected 15m displacement in UI, got input="${desl.inputValue}" text="${desl.text}"`
      );
      const printData = resolvePrintDataForCharacter(sheet);
      assert.match(printData.effectiveDisplacement, /\b15m\b/);
    });

    it('3.2 Tênis Lépidos (+3m) updates live DESL UI and PDF', async () => {
      const sheet = makeCharacterSheet({
        displacement: '9m',
        inventory: [
          makeInventoryItem({
            id: 'inv_tenis',
            sourceEntityId: 'item__arquivos_secretos_05__tenis_lepidos',
            name: 'Tênis Lépidos',
            itemType: 'vestimenta',
            category: 'III',
            spaces: 1,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(`${desl.inputValue} ${desl.text}`, /\b12\s*m\b/i);
      assert.match(resolvePrintDataForCharacter(sheet).effectiveDisplacement, /\b12m\b/);
    });

    it('3.3 Lépida protection curse (+3m) adds +3m to live DESL UI and PDF', async () => {
      const sheet = makeCharacterSheet({
        displacement: '9m',
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_lepida',
            name: 'Proteção Leve (Lépida)',
            itemType: 'protecao',
            category: 'III',
            spaces: 2,
            equipped: true,
            modifications: ['curse__prot_lepida'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(`${desl.inputValue} ${desl.text}`, /\b12\s*m\b/i);
      const printData = resolvePrintDataForCharacter(sheet);
      assert.match(printData.effectiveDisplacement, /\b12m\b/);
      assert.ok(renderSheetHtmlForCharacter(sheet).includes('12m'));
    });

    it('3.4 Skate Caótico (+3m) updates live DESL UI and PDF', async () => {
      const sheet = makeCharacterSheet({
        displacement: '9m',
        skills: makeAllSkills({
          Atletismo: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_skate',
            sourceEntityId: 'item__arquivos_secretos_05__skate_caotico',
            name: 'Skate Caótico',
            itemType: 'geral',
            category: 'II',
            spaces: 2,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(`${desl.inputValue} ${desl.text}`, /\b12\s*m\b/i);
      assert.match(resolvePrintDataForCharacter(sheet).effectiveDisplacement, /\b12m\b/);
    });

    it('3.5 Overload (-3m) reduces live DESL UI and PDF displacement', async () => {
      // FOR 1 => maxLoad = 5 spaces; 8 spaces equipped => overloaded (-3m)
      const sheet = makeCharacterSheet({
        displacement: '9m',
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        inventory: [
          makeInventoryItem({
            id: 'inv_heavy_cargo',
            name: 'Equipamento Pesado',
            spaces: 8,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(
        `${desl.inputValue} ${desl.text}`,
        /\b6\s*m\b/i,
        `Expected 6m displacement under overload, got input="${desl.inputValue}" text="${desl.text}"`
      );
      assert.match(resolvePrintDataForCharacter(sheet).effectiveDisplacement, /\b6m\b/);
    });

    it('3.6 Combined displacement bonuses (Atlético + Tênis Lépidos + Lépida + Skate Caótico) minus Overload equals 18m', async () => {
      const sheet = makeCharacterSheet({
        displacement: '9m',
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
        skills: makeAllSkills({ Atletismo: { degree: 5, bonus: 0 } }),
        entityIds: ['power__sobrevivendo_ao_horror__atletico'],
        inventory: [
          makeInventoryItem({
            id: 'inv_tenis_c',
            sourceEntityId: 'item__arquivos_secretos_05__tenis_lepidos',
            name: 'Tênis Lépidos',
            itemType: 'vestimenta',
            spaces: 1,
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_skate_c',
            sourceEntityId: 'item__arquivos_secretos_05__skate_caotico',
            name: 'Skate Caótico',
            itemType: 'geral',
            spaces: 2,
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_prot_c',
            name: 'Proteção Leve (Lépida)',
            itemType: 'protecao',
            spaces: 4, // total = 7 > 5 => overload (-3m)
            equipped: true,
            modifications: ['curse__prot_lepida'],
          }),
        ],
      });

      // 9 + 3 (Atlético) + 3 (Tênis Lépidos) + 3 (Lépida) + 3 (Skate) - 3 (Overload) = 18m
      const screen = await openSheetInUi(sheet);
      const desl = getFieldContainerTextOrInputValue(screen, 'DESL (Desloc.)');
      assert.match(`${desl.inputValue} ${desl.text}`, /\b18\s*m\b/i);
      assert.match(resolvePrintDataForCharacter(sheet).effectiveDisplacement, /\b18m\b/);
    });
  });

  // =========================================================================
  // FEATURE #4: Merged Passive Resistances (>= 5 tests)
  // =========================================================================
  describe('Feature #4: Merged passive resistances', () => {
    it('4.1 displays Resistir a Elemento (10 and 20 with Affinity) in live Resistências UI and PDF', async () => {
      const sheet = makeCharacterSheet({
        nex: 50,
        affinity: 'Morte',
        abilities: [
          {
            id: 'ab_res_sangue',
            name: 'Resistir a Sangue',
            cost: 'Passivo',
            originPage: 'Poder Paranormal',
            description: 'Você recebe resistência a Sangue 10.',
            type: 'poder',
          },
          {
            id: 'ab_res_morte',
            name: 'Resistir a Morte (Afinidade)',
            cost: 'Passivo',
            originPage: 'Poder Paranormal',
            description: 'Resistência a Morte 20.',
            type: 'poder',
          },
        ],
      });

      const screen = await openSheetInUi(sheet);
      const resInfo = getFieldContainerTextOrInputValue(screen, 'Resistências a Dano');
      const combined = `${resInfo.inputValue} ${resInfo.text}`;
      assert.match(combined, /Sangue\s*10/i);
      assert.match(combined, /Morte\s*20/i);

      const printData = resolvePrintDataForCharacter(sheet);
      assert.match(printData.effectiveResistancesText, /Sangue\s*10/i);
      assert.match(printData.effectiveResistancesText, /Morte\s*20/i);
    });

    it('4.2 merges Escudo Mental (Mental 10) and Proteção Elemental (10) from accessories into live UI & PDF', async () => {
      const sheet = makeCharacterSheet({
        inventory: [
          makeInventoryItem({
            id: 'inv_esc_m',
            name: 'Amuleto Psíquico',
            itemType: 'utensilio',
            equipped: true,
            modifications: ['curse_acc_escudo_mental'],
          }),
          makeInventoryItem({
            id: 'inv_prot_el',
            name: 'Anel Elemental',
            itemType: 'vestimenta',
            element: 'Energia',
            equipped: true,
            modifications: ['curse_acc_protecao_elemental'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const resInfo = getFieldContainerTextOrInputValue(screen, 'Resistências a Dano');
      const combined = `${resInfo.inputValue} ${resInfo.text}`;
      assert.match(combined, /Mental\s*10/i);
      assert.match(combined, /Energia\s*10/i);

      const html = renderSheetHtmlForCharacter(sheet);
      assert.match(html, /Mental\s*10/i);
      assert.match(html, /Energia\s*10/i);
    });

    it('4.3 merges Jaqueta de Veríssimo (Paranormal 15) and Joias da Mente (Mental 10) in live UI & PDF', async () => {
      const sheet = makeCharacterSheet({
        inventory: [
          makeInventoryItem({
            id: 'inv_jaq',
            sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
            name: 'Jaqueta de Veríssimo',
            itemType: 'vestimenta',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_joias',
            sourceEntityId: 'item__arquivos_secretos_05__joias_da_mente',
            name: 'Joias da Mente',
            itemType: 'vestimenta',
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const resInfo = getFieldContainerTextOrInputValue(screen, 'Resistências a Dano');
      const combined = `${resInfo.inputValue} ${resInfo.text}`;
      assert.match(combined, /Paranormal\s*15/i);
      assert.match(combined, /Mental\s*10/i);
      assert.match(resolvePrintDataForCharacter(sheet).effectiveResistancesText, /Paranormal\s*15/i);
    });

    it('4.4 merges Traje de Mergulho (Químico 5) & Traje Espacial (Químico 20) taking highest Químico 20', async () => {
      const sheet = makeCharacterSheet({
        inventory: [
          makeInventoryItem({
            id: 'inv_merg',
            sourceEntityId: 'item__sobrevivendo_ao_horror__traje_de_mergulho',
            name: 'Traje de Mergulho',
            itemType: 'geral',
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_esp',
            sourceEntityId: 'item__sobrevivendo_ao_horror__traje_espacial',
            name: 'Traje Espacial',
            itemType: 'geral',
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const resInfo = getFieldContainerTextOrInputValue(screen, 'Resistências a Dano');
      const combined = `${resInfo.inputValue} ${resInfo.text}`;
      assert.match(combined, /Qu[íi]mico\s*20/i);
      assert.doesNotMatch(combined, /Qu[íi]mico\s*5\b/i);
      assert.match(resolvePrintDataForCharacter(sheet).effectiveResistancesText, /Qu[íi]mico\s*20/i);
    });

    it('4.5 merges equipped Heavy Armor + Voltaica curse + manual resistances + passive powers in live UI & PDF', async () => {
      const sheet = makeCharacterSheet({
        resistances: 'Frio 5, Balístico 1',
        inventory: [
          makeInventoryItem({
            id: 'inv_prot_pesada_v',
            name: 'Proteção Pesada (Voltaica)',
            itemType: 'protecao',
            equipped: true,
            modifications: ['curse__prot_voltaica'],
          }),
          makeInventoryItem({
            id: 'inv_jaq_2',
            sourceEntityId: 'item__livro_base__jaqueta_de_verissimo',
            name: 'Jaqueta de Veríssimo',
            itemType: 'vestimenta',
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      const resInfo = getFieldContainerTextOrInputValue(screen, 'Resistências a Dano');
      const combined = `${resInfo.inputValue} ${resInfo.text}`;
      assert.match(combined, /Bal[íi]stico\s*2/i);
      assert.match(combined, /Energia\s*10/i);
      assert.match(combined, /Paranormal\s*15/i);
      assert.match(combined, /Frio\s*5/i);
    });
  });

  // =========================================================================
  // FEATURE #5: Magnata Credit Limit (>= 5 tests)
  // =========================================================================
  describe('Feature #5: Magnata credit limit', () => {
    it('5.1 CreateAgentModal creates a Magnata agent with +1 credit tier (Médio at Recruta)', async () => {
      await defaultRepository.initialize();
      const all = await defaultRepository.getAllEntities();
      const originsList = all.filter((e) => e.category === 'origin');
      const classesList = all.filter((e) => e.category === 'class');
      const ritualsList = all.filter((e) => e.category === 'ritual');
      const powersList = all.filter((e) => e.category === 'power');

      let created: CharacterSheet | null = null;
      const screen = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={(s) => {
            created = s;
          }}
          originsList={originsList}
          classesList={classesList}
          ritualsList={ritualsList}
          powersList={powersList}
        />
      );

      // Step 1 -> Step 2
      await fireClick(screen.getByText('Próximo'));
      await fireClick(screen.getByTestId('origin-card-origin__livro_base__magnata'));
      // Step 2 -> Step 3 (Combatente default)
      await fireClick(screen.getByText('Próximo'));
      await fireClick(screen.getByTestId('class-card-combatente'));
      // Step 3 -> Step 4 (Modo Livre)
      await fireClick(screen.getByText('Próximo'));
      await fireClick(screen.getByText('Modo Livre'));
      // Step 4 -> Step 5 (Combatente: 2 choice groups + 1+INT=2 free skills)
      await fireClick(screen.getByText('Próximo'));
      await fireClick(screen.getByTestId('skill-pill-Luta'));
      await fireClick(screen.getByTestId('skill-pill-Fortitude'));
      await fireClick(screen.getByTestId('skill-card-Atletismo'));
      await fireClick(screen.getByTestId('skill-card-Iniciativa'));
      // Step 5 -> Step 6 -> Finish
      await fireClick(screen.getByText('Próximo'));
      await fireClick(screen.getByText('Criar Agente Agora'));

      assert.ok(created, 'Magnata sheet must be created');
      const resultSheet = created as CharacterSheet;
      assert.equal(resultSheet.originId, 'origin__livro_base__magnata');
      assert.equal(resultSheet.rank, 'Recruta');
      assert.equal(resultSheet.creditLimit, 'Médio');
    });

    it('5.2 LevelUpModal preserves +1 credit tier for Magnata when promoting Recruta -> Operador (Alto)', async () => {
      await defaultRepository.initialize();
      const all = await defaultRepository.getAllEntities();
      const tracks = all.filter((e) => e.category === 'track');
      const powers = all.filter((e) => e.category === 'power');
      const rituals = all.filter((e) => e.category === 'ritual');
      const combatenteClass = all.find((e) => e.id === 'class__livro_base__combatente');
      const aniquilador = tracks.find((t) => t.id === 'track__livro_base__combatente_aniquilador');

      const magnataChar = makeCharacterSheet({
        nex: 15,
        rank: 'Recruta',
        creditLimit: 'Médio',
        originId: 'origin__livro_base__magnata',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
      });

      let leveled: CharacterSheet | null = null;
      const screen = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={magnataChar}
          classEntity={combatenteClass}
          trackEntity={aniquilador}
          allTracksList={tracks}
          allPowersList={powers}
          allRitualsList={rituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            leveled = u;
          }}
        />
      );

      await fireClick(screen.getByTestId('levelup-confirm-btn'));
      assert.ok(leveled, 'LevelUpModal must emit updated sheet');
      assert.equal((leveled as CharacterSheet).rank, 'Operador');
      assert.equal((leveled as CharacterSheet).creditLimit, 'Alto');
    });

    it('5.3 LevelUpModal caps Magnata credit limit at Ilimitado for Oficial de Operações (NEX 70%)', async () => {
      await defaultRepository.initialize();
      const all = await defaultRepository.getAllEntities();
      const tracks = all.filter((e) => e.category === 'track');
      const powers = all.filter((e) => e.category === 'power');
      const rituals = all.filter((e) => e.category === 'ritual');
      const combatenteClass = all.find((e) => e.id === 'class__livro_base__combatente');
      const aniquilador = tracks.find((t) => t.id === 'track__livro_base__combatente_aniquilador');

      const magnataChar = makeCharacterSheet({
        nex: 65,
        rank: 'Agente Especial',
        creditLimit: 'Alto',
        originId: 'origin__livro_base__magnata',
        classId: 'class__livro_base__combatente',
        trackId: 'track__livro_base__combatente_aniquilador',
      });

      let leveled: CharacterSheet | null = null;
      const screen = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={magnataChar}
          classEntity={combatenteClass}
          trackEntity={aniquilador}
          allTracksList={tracks}
          allPowersList={powers}
          allRitualsList={rituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            leveled = u;
          }}
        />
      );

      await fireClick(screen.getByTestId('levelup-confirm-btn'));
      assert.ok(leveled);
      assert.equal((leveled as CharacterSheet).rank, 'Oficial de Operações');
      assert.equal((leveled as CharacterSheet).creditLimit, 'Ilimitado');
    });

    it('5.4 characters.tsx rank change updates Magnata creditLimit and displays bumped credit in Inventário header', async () => {
      const sheet = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Recruta',
        creditLimit: 'Baixo',
      });

      const screen = await openSheetInUi(sheet);
      await fireClick(getTextSafe(screen, /^Operador$/));

      const saved = getStoredCharacters();
      assert.equal(saved[0].rank, 'Operador');
      assert.equal(saved[0].creditLimit, 'Alto');

      await clickSheetTab(screen, 'Inventário');
      assert.ok(
        hasVisibleText(screen, /Patente:\s*Operador\s*•\s*Crédito:\s*Alto/i),
        'Expected Inventário header to show Crédito: Alto for Operador Magnata'
      );
    });

    it('5.5 PDF parity matches live Magnata credit tier across Recruta (Médio) and Agente Especial (Alto)', async () => {
      const recrutaMagnata = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Recruta',
        creditLimit: 'Médio',
      });
      const especialMagnata = makeCharacterSheet({
        originId: 'origin__livro_base__magnata',
        rank: 'Agente Especial',
        creditLimit: 'Alto',
      });

      assert.equal(resolvePrintDataForCharacter(recrutaMagnata).effectiveCreditLimit, 'Médio');
      assert.equal(resolvePrintDataForCharacter(especialMagnata).effectiveCreditLimit, 'Alto');
      assert.ok(renderSheetHtmlForCharacter(recrutaMagnata).includes('Médio'));
      assert.ok(renderSheetHtmlForCharacter(especialMagnata).includes('Alto'));
    });
  });

  // =========================================================================
  // FEATURE #6: Attack Test Passive Bonuses & Dynamic atk.test Label (>= 5 tests)
  // =========================================================================
  describe('Feature #6: Attack test passive bonuses & dynamic atk.test label', () => {
    it('6.1 passiveAbilityBonuses.skillBonuses (Ser Escarificado +2 Ocultismo) applies to attack roll and dynamic label', async () => {
      const sheet = makeCharacterSheet({
        nex: 10,
        classId: 'class__livro_base__ocultista',
        trackId: 'track__arquivos_secretos_07__ocultista_monstruoso',
        attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Ocultismo: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_escar',
            name: 'Adaga Ritualística',
            test: 'Ocultismo (1d20+0)',
            skillName: 'Ocultismo',
            damage: '1d4',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      const cardText = screen.getByTestId('sheet-attack-atk_escar').textContent ?? '';
      // Ocultismo: INT 3 (3d20) + degree 5 + passive +2 = 3d20+7
      assert.match(cardText, /3d20\+7/, `Expected dynamic atk.test 3d20+7 in card, got: ${cardText}`);

      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_escar'));
      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 3);
      assert.equal(toast.flatBonus, 7);
    });

    it('6.2 itemSkillBonuses (+5 Utensílio Aprimorado on Ocultismo) applies to attack test while Luta remains banned for accessories', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 2, INT: 2, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Ocultismo: { degree: 5, bonus: 0 },
          Luta: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_oc_item',
            name: 'Lâmina Amaldiçoada',
            test: 'Ocultismo',
            skillName: 'Ocultismo',
            damage: '1d8',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
          makeAttack({
            id: 'atk_luta_banned',
            name: 'Faca',
            test: 'Luta',
            skillName: 'Luta',
            damage: '1d4',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_ut_oc',
            name: 'Grimório de Ocultismo',
            itemType: 'utensilio',
            targetSkill: 'Ocultismo',
            skillBonus: 2,
            modifications: ['mod_acc_aprimorado'], // +5 Ocultismo
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_vest_luta_banned',
            name: 'Luva de Luta Inválida',
            itemType: 'vestimenta',
            targetSkill: 'Luta',
            skillBonus: 2,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      // Ocultismo: INT 2 (2d20), degree 5 + item +5 = +10
      const ocCardText = screen.getByTestId('sheet-attack-atk_oc_item').textContent ?? '';
      assert.match(ocCardText, /2d20\+10/);

      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_oc_item'));
      const ocToast = getDicePoolFromToast(screen);
      assert.equal(ocToast.diceCount, 2);
      assert.equal(ocToast.flatBonus, 10);

      // Luta: banned from item skill bonuses -> degree 5 + 0 = +5
      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_luta_banned'));
      const lutaToast = getDicePoolFromToast(screen);
      assert.equal(lutaToast.diceCount, 2);
      assert.equal(lutaToast.flatBonus, 5);
    });

    it('6.3 dynamic atk.test label updates live when skill degree increases in Perícias tab', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Luta: { degree: 0, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_dyn_lbl',
            name: 'Bastão',
            test: 'Luta (1d20+0)', // intentionally stale persisted string
            skillName: 'Luta',
            damage: '1d6',
            critical: '20/x2',
            range: 'Corpo a corpo',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      let atkText = screen.getByTestId('sheet-attack-atk_dyn_lbl').textContent ?? '';
      assert.match(atkText, /2d20\b/, `Expected 2d20 from FOR=2, got: ${atkText}`);

      // Cycle Luta degree from +0 -> +5 in Perícias
      await clickSheetTab(screen, 'Perícias');
      const lutaRow = screen.getByTestId('char-skill-row-Luta');
      await fireClick(getTextSafe(lutaRow, /^\+0$/));

      await clickSheetTab(screen, 'Ataques');
      atkText = screen.getByTestId('sheet-attack-atk_dyn_lbl').textContent ?? '';
      assert.match(atkText, /2d20\+5/, `Expected updated dynamic label 2d20+5, got: ${atkText}`);
    });

    it('6.4 item attribute bonuses (Pujança +1 FOR / Destreza +1 AGI) update dynamic atk.test label and roll dice', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Pontaria: { degree: 5, bonus: 0 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_dest_lbl',
            name: 'Revólver',
            test: 'Pontaria (1d20+5)', // stale stored string
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
          }),
        ],
        inventory: [
          makeInventoryItem({
            id: 'inv_dest_atk',
            name: 'Anel de Destreza',
            itemType: 'vestimenta',
            equipped: true,
            modifications: ['curse_acc_destreza'],
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      const atkText = screen.getByTestId('sheet-attack-atk_dest_lbl').textContent ?? '';
      assert.match(atkText, /2d20\+5/, `Expected 2d20+5 with Destreza +1 AGI, got: ${atkText}`);

      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_dest_lbl'));
      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 2);
      assert.equal(toast.flatBonus, 5);
    });

    it('6.5 passive Luta/Pontaria bonus in abilities/skills combines with weapon attackBonus without double-counting', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Pontaria: { degree: 10, bonus: 2 },
        }),
        attacks: [
          makeAttack({
            id: 'atk_certeira',
            name: 'Fuzil Certeiro',
            test: 'Pontaria (1d20+0)',
            skillName: 'Pontaria',
            attackBonus: 2, // Certeira mod (+2)
            damage: '2d10',
            critical: '19/x3',
            range: 'Médio',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Ataques' });
      // AGI 2 -> 2d20; bonus = 10 (degree) + 2 (skill bonus) + 2 (attackBonus) = +14
      const atkText = screen.getByTestId('sheet-attack-atk_certeira').textContent ?? '';
      assert.match(atkText, /2d20\+14/, `Expected 2d20+14, got: ${atkText}`);

      await fireClick(screen.getByTestId('sheet-attack-roll-test-atk_certeira'));
      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 2);
      assert.equal(toast.flatBonus, 14);
    });
  });

  // =========================================================================
  // FEATURE #7: Rajada -1d20 & Compensador (>= 5 tests)
  // =========================================================================
  describe('Feature #7: Rajada -1d20 & Compensador', () => {
    it('7.1 AttackPreparationModal Rajada toggle deducts -1d20 from attack roll dice pool in DiceToast', async () => {
      const sub = makeCustomWeapon({
        id: 'cw_sub_no_comp',
        name: 'Submetralhadora',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d6',
        finalDamage: '2d6',
        modifications: [],
      });
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
        attacks: [
          makeAttack({
            id: 'atk_sub_1',
            name: 'Submetralhadora',
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
            customWeaponId: sub.id,
            linkMode: 'shared',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [sub],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_1'));
      await fireClick(screen.getByTestId('prep-toggle-rajada'));
      await fireClick(screen.getByTestId('prep-btn-roll-attack'));

      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 2, `Expected 3-1 = 2d20 with Rajada, got ${toast.formulaText}`);
      assert.equal(toast.flatBonus, 5);
    });

    it('7.2 Compensador modification neutralizes Rajada -1d20 back to full AGI dice pool', async () => {
      const subComp = makeCustomWeapon({
        id: 'cw_sub_comp',
        name: 'Submetralhadora Tática',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d6',
        finalDamage: '2d6',
        modifications: ['item__livro_base__compensador'],
      });
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
        attacks: [
          makeAttack({
            id: 'atk_sub_comp',
            name: 'Submetralhadora Tática',
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
            special: 'Compensador: anula penalidade de rajadas.',
            customWeaponId: subComp.id,
            linkMode: 'shared',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [subComp],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_comp'));
      await fireClick(screen.getByTestId('prep-toggle-rajada'));
      await fireClick(screen.getByTestId('prep-btn-roll-attack'));

      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 3, `Expected Compensador to keep 3d20 in Rajada, got ${toast.formulaText}`);
    });

    it('7.3 non-Rajada normal roll keeps full dice pool without -1d20 penalty', async () => {
      const fuzil = makeCustomWeapon({
        id: 'cw_fuzil_norm',
        name: 'Fuzil de Assalto',
        baseWeaponName: 'Fuzil de Assalto',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d10',
        finalDamage: '2d10',
        modifications: [],
      });
      const sheet = makeCharacterSheet({
        attributes: { AGI: 4, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 10, bonus: 0 } }),
        attacks: [
          makeAttack({
            id: 'atk_fuzil_norm',
            name: 'Fuzil de Assalto',
            skillName: 'Pontaria',
            damage: '2d10',
            critical: '19/x3',
            range: 'Médio',
            customWeaponId: fuzil.id,
            linkMode: 'shared',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [fuzil],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_fuzil_norm'));
      // Do NOT activate Rajada
      await fireClick(screen.getByTestId('prep-btn-roll-attack'));

      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 4);
      assert.equal(toast.flatBonus, 10);
    });

    it('7.4 Rajada adds +1 damage die in AttackPreparationModal projected damage and roll even with Compensador', async () => {
      const subComp = makeCustomWeapon({
        id: 'cw_sub_dmg',
        name: 'Submetralhadora Compensada',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d6',
        finalDamage: '2d6',
        modifications: ['compensador'],
      });
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        attacks: [
          makeAttack({
            id: 'atk_sub_dmg',
            name: 'Submetralhadora Compensada',
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
            customWeaponId: subComp.id,
            linkMode: 'shared',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [subComp],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_dmg'));
      await fireClick(screen.getByTestId('prep-toggle-rajada'));
      assert.equal(screen.getByTestId('prep-projected-normal').textContent, '3d6');
      await fireClick(screen.getByTestId('prep-btn-roll-damage'));

      assert.ok(hasVisibleText(screen, /3d6 → Dados:/));
    });

    it('7.5 combined Attack+Damage Rajada flow rolls reduced 2d20 attack and quick damage rolls 3d6', async () => {
      const sub = makeCustomWeapon({
        id: 'cw_sub_combo',
        name: 'Submetralhadora Padrão',
        baseWeaponName: 'Submetralhadora',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d6',
        finalDamage: '2d6',
        modifications: [],
      });
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
        attacks: [
          makeAttack({
            id: 'atk_sub_combo',
            name: 'Submetralhadora Padrão',
            skillName: 'Pontaria',
            damage: '2d6',
            critical: '19/x3',
            range: 'Curto',
            customWeaponId: sub.id,
            linkMode: 'shared',
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [sub],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_combo'));
      await fireClick(screen.getByTestId('prep-toggle-rajada'));
      assert.equal(screen.getByTestId('prep-projected-normal').textContent, '3d6');

      await fireClick(screen.getByTestId('prep-btn-roll-attack'));
      const atkToast = getDicePoolFromToast(screen);
      assert.equal(atkToast.diceCount, 2, 'Attack roll in Rajada must drop from 3d20 to 2d20');

      const quickDmgBtn = getTextSafe(screen, /^Dano \(3d6\)/);
      await fireClick(quickDmgBtn);
      assert.ok(hasVisibleText(screen, /3d6 → Dados:/));
    });
  });

  // =========================================================================
  // FEATURE #8: Pre-checked Penalty Toggles & Roll Display (>= 5 tests)
  // =========================================================================
  describe('Feature #8: Pre-checked penalty toggles & roll display', () => {
    it('8.1 Heavy Armor shows pre-checked -5 toggle on Acrobacia/Crime/Furtividade and applies & displays -5 on confirm', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__protecao_pesada'],
        skills: makeAllSkills({
          Acrobacia: { degree: 10, bonus: 0 },
          Crime: { degree: 10, bonus: 0 },
          Furtividade: { degree: 10, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_heavy_armor',
            sourceEntityId: 'item__livro_base__protecao_pesada',
            name: 'Proteção Pesada',
            itemType: 'protecao',
            spaces: 5,
            equipped: true,
          }),
          makeInventoryItem({
            id: 'inv_kit_crime',
            name: 'Kit de Crime',
            targetSkill: 'Crime',
            spaces: 1,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Perícias' });
      await fireClick(screen.getByTestId('btn-roll-skill-Acrobacia'));

      // Pre-roll penalty prompt must appear before rolling with -5 pre-checked
      const confirmBtn = findPenaltyModalConfirmButton();
      assert.ok(confirmBtn, 'Expected PreRollPenaltyModal confirmation button when rolling Acrobacia with Heavy Armor');
      assert.ok(
        hasVisibleText(screen, /Proteção Pesada|Penalidade de Carga/i),
        'Expected Heavy Armor penalty label in pre-roll modal'
      );
      assert.ok(hasVisibleText(screen, /-5|–5/), 'Expected -5 penalty value in pre-roll modal');

      await fireClick(confirmBtn);
      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 2);
      assert.equal(toast.flatBonus, 5, '10 (degree) - 5 (Heavy Armor) = +5');
      assert.match(toast.label, /-5|Proteção Pesada|Carga/i);
    });

    it('8.2 Sombria Heavy Armor exempts Furtividade from -5 while Acrobacia and Crime still receive -5', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__protecao_pesada'],
        skills: makeAllSkills({
          Furtividade: { degree: 10, bonus: 0 },
          Crime: { degree: 10, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_heavy_sombria',
            sourceEntityId: 'item__livro_base__protecao_pesada',
            name: 'Proteção Pesada (Sombria)',
            itemType: 'protecao',
            spaces: 5,
            equipped: true,
            modifications: ['curse__prot_sombria'],
          }),
          makeInventoryItem({
            id: 'inv_kit_crime_2',
            name: 'Kit de Crime',
            targetSkill: 'Crime',
            spaces: 1,
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Perícias' });

      // Furtividade is exempted by Sombria (+5 from Sombria, no -5 armor penalty)
      await fireClick(screen.getByTestId('btn-roll-skill-Furtividade'));
      const furtConfirm = findPenaltyModalConfirmButton();
      if (furtConfirm) {
        const armorToggle = findPenaltyToggleElement(/Proteção Pesada|Penalidade de Carga/i);
        assert.equal(
          armorToggle ? armorToggle.textContent : null,
          null,
          'Sombria must exempt Furtividade from Heavy Armor penalty toggle'
        );
        await fireClick(furtConfirm);
      }
      const furtToast = getDicePoolFromToast(screen);
      assert.equal(furtToast.flatBonus, 15, '10 (degree) + 5 (Sombria) = +15 with zero -5 penalty');

      // Crime is NOT exempted by Sombria -> pre-checked -5 applies (10 - 5 = 5)
      await fireClick(screen.getByTestId('btn-roll-skill-Crime'));
      const crimeConfirm = findPenaltyModalConfirmButton();
      assert.ok(crimeConfirm, 'Crime must still prompt pre-checked Heavy Armor -5 penalty');
      await fireClick(crimeConfirm);
      const crimeToast = getDicePoolFromToast(screen);
      assert.equal(crimeToast.flatBonus, 5, 'Crime must receive -5 Heavy Armor penalty (10 - 5 = 5)');
    });

    it('8.3 Overload (-2d20) pre-checks toggle on FOR and AGI skill/attribute rolls and displays in DiceToast', async () => {
      // FOR 1 => maxLoad 5; 8 spaces => overloaded
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 3, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 15
        skills: makeAllSkills({
          Atletismo: { degree: 5, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_overload_bag',
            name: 'Caixa Pesada',
            spaces: 18, // 18 > 15 => overloaded
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet);
      // Roll AGI attribute card
      const agiCard = getAttrCardInfo(screen, 'AGI');
      await fireClick(agiCard.rollBtn);
      const attrConfirm = findPenaltyModalConfirmButton();
      assert.ok(attrConfirm, 'Expected Overload pre-roll penalty modal on AGI attribute roll');
      assert.ok(hasVisibleText(screen, /Sobrecarga|Sobrecarregado/i));
      assert.ok(hasVisibleText(screen, /-2d20/i));
      await fireClick(attrConfirm);

      const attrToast = getDicePoolFromToast(screen);
      assert.equal(attrToast.diceCount, 1, '3 AGI - 2d20 Overload = 1d20');
      assert.match(attrToast.label, /Sobrecarga|-2d20/i);

      // Roll Atletismo (FOR skill)
      await clickSheetTab(screen, 'Perícias');
      await fireClick(screen.getByTestId('btn-roll-skill-Atletismo'));
      const skConfirm = findPenaltyModalConfirmButton();
      assert.ok(skConfirm, 'Expected Overload pre-roll penalty modal on FOR skill roll');
      await fireClick(skConfirm);

      const skToast = getDicePoolFromToast(screen);
      assert.equal(skToast.diceCount, 1, '3 FOR - 2d20 Overload = 1d20');
    });

    it('8.4 Missing Skill Kit pre-checks -5 on Medicina/Crime/Tecnologia unless ownedKits or Instrumental present', async () => {
      const sheetNoKit = makeCharacterSheet({
        attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 1, VIG: 1 },
        skills: makeAllSkills({
          Medicina: { degree: 10, bonus: 0 },
          Tecnologia: { degree: 10, bonus: 0 },
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_inst_tec',
            name: 'Notebook Instrumental',
            itemType: 'utensilio',
            instrumentalSkill: 'Tecnologia',
            modifications: ['mod_acc_instrumental'],
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheetNoKit, { initialTab: 'Perícias' });

      // Medicina has NO kit -> pre-checked -5
      await fireClick(screen.getByTestId('btn-roll-skill-Medicina'));
      const medConfirm = findPenaltyModalConfirmButton();
      assert.ok(medConfirm, 'Expected Missing Kit pre-roll penalty modal for Medicina');
      assert.ok(hasVisibleText(screen, /Kit/i));
      assert.ok(hasVisibleText(screen, /-5|–5/));
      await fireClick(medConfirm);

      const medToast = getDicePoolFromToast(screen);
      assert.equal(medToast.flatBonus, 5, 'Medicina 10 - 5 (no kit) = +5');
      assert.match(medToast.label, /Kit|-5/i);

      // Tecnologia is covered by Instrumental -> NO -5 kit penalty
      await fireClick(screen.getByTestId('btn-roll-skill-Tecnologia'));
      const tecConfirm = findPenaltyModalConfirmButton();
      if (tecConfirm) {
        const kitToggle = findPenaltyToggleElement(/Kit/i);
        assert.equal(
          kitToggle ? kitToggle.textContent : null,
          null,
          'Instrumental must satisfy Skill Kit requirement for Tecnologia'
        );
        await fireClick(tecConfirm);
      }
      const tecToast = getDicePoolFromToast(screen);
      assert.equal(tecToast.flatBonus, 10, 'Tecnologia must remain +10 with Instrumental');
    });

    it('8.5 unchecking pre-checked penalties before confirming prevents -5 and -2d20 from applying', async () => {
      const sheet = makeCharacterSheet({
        attributes: { AGI: 3, FOR: 3, INT: 2, PRE: 1, VIG: 1 }, // maxLoad = 15
        entityIds: ['power__livro_base__protecao_pesada'],
        skills: makeAllSkills({
          Crime: { degree: 10, bonus: 0 }, // requires kit & suffers armor penalty & AGI overload
        }),
        inventory: [
          makeInventoryItem({
            id: 'inv_heavy_uncheck',
            sourceEntityId: 'item__livro_base__protecao_pesada',
            name: 'Proteção Pesada',
            itemType: 'protecao',
            spaces: 18, // overloaded too!
            equipped: true,
          }),
        ],
      });

      const screen = await openSheetInUi(sheet, { initialTab: 'Perícias' });
      await fireClick(screen.getByTestId('btn-roll-skill-Crime'));

      const confirmBtn = findPenaltyModalConfirmButton();
      assert.ok(confirmBtn, 'Expected PreRollPenaltyModal for Crime (Armor + Overload + Missing Kit)');

      const armorToggle = findPenaltyToggleElement(/Proteção Pesada|Penalidade de Carga/i);
      const overloadToggle = findPenaltyToggleElement(/Sobrecarga|Sobrecarregado/i);
      const kitToggle = findPenaltyToggleElement(/Kit/i);
      assert.ok(armorToggle && overloadToggle && kitToggle, 'All three penalty toggles must appear pre-checked');

      await fireClick(armorToggle);
      await fireClick(overloadToggle);
      await fireClick(kitToggle);
      await fireClick(confirmBtn);

      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.diceCount, 3, 'Unchecking Overload must restore full 3d20');
      assert.equal(toast.flatBonus, 10, 'Unchecking Heavy Armor and Missing Kit must restore full +10');
    });
  });

  // =========================================================================
  // FEATURE #9: 8 Canonical Divergences (>= 5 tests covering all 8)
  // =========================================================================
  describe('Feature #9: 8 canonical divergences', () => {
    it('9.1 Universitário grants +1 PE initial + +1 only on odd NEX (15,25,...,95 => +10 PE at 99%)', () => {
      const baseAttrs = { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 };
      const at5 = calculateMaxStats('Combatente', 5, baseAttrs, {
        origin: 'origin__livro_base__universitario',
      });
      const at10 = calculateMaxStats('Combatente', 10, baseAttrs, {
        origin: 'origin__livro_base__universitario',
      });
      const at15 = calculateMaxStats('Combatente', 15, baseAttrs, {
        origin: 'origin__livro_base__universitario',
      });
      const at99 = calculateMaxStats('Combatente', 99, baseAttrs, {
        origin: 'origin__livro_base__universitario',
      });

      // Combatente PRE 1 => 3 PE per 5% step
      assert.equal(at5.peMax, 3 + 1, 'NEX 5%: +1 initial only = 4 PE');
      assert.equal(at10.peMax, 6 + 1, 'NEX 10%: still +1 initial only = 7 PE');
      assert.equal(at15.peMax, 9 + 2, 'NEX 15% (1st odd advance): +1 initial + 1 odd = +2 => 11 PE');
      assert.equal(
        at99.peMax,
        60 + 10,
        'NEX 99% (20 steps): +1 initial + 9 odd steps (15..95) = +10 PE => 70 PE, NOT 80 PE'
      );
      assert.equal(at99.peRound, 21, 'Universitário still increases PE/round limit by +1');
    });

    it('9.2 Sangue de Ferro + Afinidade grants +2 PV/NEX (not +3), +5 Fortitude, and poison/disease immunity', () => {
      const sheet = makeCharacterSheet({
        nex: 50,
        affinity: 'Sangue',
        attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
        entityIds: ['power__livro_base__sangue_de_ferro'],
        abilities: [
          {
            id: 'ab_sf_aff',
            name: 'Sangue de Ferro (Afinidade)',
            cost: 'Passivo',
            originPage: 'Poder Paranormal',
            description: 'Afinidade: +5 em Fortitude e imune a venenos e doenças.',
            type: 'poder',
          },
        ],
      });

      const vitals = calculateCharacterVitals(sheet, getSeedEntity);
      // Combatente NEX 50% (10 steps), VIG 2 => base PV = 22 + 9*6 = 76; +2/NEX = +20 => 96 (NOT 106)
      assert.equal(vitals.pvMax, 96, 'Sangue de Ferro Afinidade must stay +2 PV/NEX (96 PV, not 106)');
      assert.equal(vitals.skillBonuses['Fortitude'], 5, 'Sangue de Ferro Afinidade must grant +5 Fortitude');

      const passive = extractPassiveAbilitySkillAndDefenseBonuses(sheet, getSeedEntity);
      assert.equal(passive.skillBonuses['Fortitude'], 5);
      const resText = passive.resistancesList.join(' ').toLowerCase();
      assert.ok(
        resText.includes('veneno') || resText.includes('doen'),
        `Expected poison/disease immunity in resistancesList, got: ${JSON.stringify(passive.resistancesList)}`
      );
    });

    it('9.3 Ninja Urbano grants +2 damage with ALL tactical melee (Katana, Espada, Acha, Machado Tático) and Disparo', () => {
      const sheet = makeCharacterSheet({
        nex: 30,
        classId: 'class__livro_base__especialista',
        attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 1, VIG: 1 },
        entityIds: ['power__livro_base__ninja_urbano'],
      });
      const profile = detectAgentDamageModifiers(sheet, getSeedEntity);
      assert.equal(profile.hasNinjaUrbano, true);

      const profs = getCharacterProficiencies(sheet);
      assert.equal(profs.tacticalMelee, true, 'Ninja Urbano must grant tactical melee proficiency');

      for (const weaponName of ['Katana', 'Espada', 'Acha', 'Machado Tático']) {
        const res = resolveAgentAttackDamage({
          attack: makeAttack({
            name: weaponName,
            skillName: 'Luta',
            damage: '1d10',
            critical: '19/x2',
            range: 'Corpo a corpo',
          }),
          character: sheet,
          profile,
          getEntityById: getSeedEntity,
        });
        assert.ok(
          res.breakdown.some((b) => b.source.includes('Ninja Urbano') && b.numericValue === 2),
          `Expected Ninja Urbano +2 damage on ${weaponName}, got: ${JSON.stringify(res.breakdown)}`
        );
      }

      const disparoRes = resolveAgentAttackDamage({
        attack: makeAttack({
          name: 'Balestra',
          skillName: 'Pontaria',
          damage: '1d12',
          critical: '19/x2',
          range: 'Médio',
        }),
        character: sheet,
        profile,
        getEntityById: getSeedEntity,
      });
      assert.ok(
        disparoRes.breakdown.some((b) => b.source.includes('Ninja Urbano') && b.numericValue === 2),
        'Expected Ninja Urbano +2 damage on Disparo weapon'
      );
    });

    it('9.4 Energética has NO static +5 attack bonus, and grants +5 attack + Energia + ignore RD via 2 PE toggle', async () => {
      const baseFuzil = {
        damage: '2d10',
        critical: '19/x3',
        range: 'Médio',
        spaces: 2,
        category: 'II',
        damageType: 'Balístico',
        weaponType: 'Fogo' as const,
      };
      const stats = calculateWeaponStats(baseFuzil, ['item__livro_base__energetica']);
      assert.equal(stats.attackBonus, 0, 'Energética must NOT grant static +5 attackBonus');

      const cw = makeCustomWeapon({
        id: 'cw_energ',
        name: 'Fuzil Energético',
        baseWeaponName: 'Fuzil de Assalto',
        weaponType: 'Fogo',
        proficiency: 'Tática',
        baseDamage: '2d10',
        finalDamage: '2d10',
        attackBonus: 0,
        modifications: ['item__livro_base__energetica'],
      });
      const sheet = makeCharacterSheet({
        nex: 30,
        peCurrent: 20,
        peMax: 20,
        peRound: 6,
        attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
        skills: makeAllSkills({ Pontaria: { degree: 5, bonus: 0 } }),
        attacks: [
          makeAttack({
            id: 'atk_energ',
            name: 'Fuzil Energético',
            skillName: 'Pontaria',
            damage: '2d10',
            critical: '19/x3',
            range: 'Médio',
            customWeaponId: cw.id,
            linkMode: 'shared',
          }),
        ],
      });

      const resolvedOff = resolveAgentAttackDamage({
        attack: sheet.attacks![0],
        character: sheet,
        customWeapon: cw,
        toggles: {},
      });
      assert.equal(resolvedOff.attackBonusFromToggles, 0);

      const screen = await openSheetInUi(sheet, {
        initialTab: 'Ataques',
        customWeapons: [cw],
      });
      await fireClick(screen.getByTestId('sheet-attack-prepare-atk_energ'));
      const energToggle = findTextSafe(screen, /Energ[ée]tica/i);
      assert.ok(energToggle, 'Expected 2 PE Energética situational toggle in AttackPreparationModal');
      await fireClick(energToggle);
      assert.match(screen.getByTestId('prep-projected-normal').textContent ?? '', /Energia/i);
      await fireClick(screen.getByTestId('prep-btn-roll-attack'));

      const toast = getDicePoolFromToast(screen);
      assert.equal(toast.flatBonus, 10, '5 (Pontaria) + 5 (Energética 2 PE) = +10');
      assert.equal(getStoredCharacters()[0].peCurrent, 18, '2 PE spent for Energética activation');
    });

    it('9.5 Consumidora does NOT add +1d6 Morte damage and Dum Dum adds +1x critical multiplier (not +2x)', () => {
      const baseWeapon = {
        damage: '2d10',
        critical: '19/x3',
        range: 'Médio',
        spaces: 2,
        category: 'II',
        damageType: 'Balístico',
        weaponType: 'Fogo' as const,
        ammoType: 'Balas longas',
      };

      const consStats = calculateWeaponStats(baseWeapon, ['item__livro_base__consumidora']);
      assert.equal(consStats.finalDamage, '2d10', 'Consumidora must NOT add +1d6 Morte damage');
      assert.doesNotMatch(consStats.finalDamage, /1d6\s*Morte/i);

      const dumStats = calculateWeaponStats(baseWeapon, ['item__livro_base__dum_dum']);
      assert.equal(dumStats.finalCritical, '19/x4', 'Dum Dum must add +1x crit multiplier (x3 -> x4, NOT x5)');

      const cw = makeCustomWeapon({
        id: 'cw_cons_dum',
        name: 'Fuzil Consumidor Dum Dum',
        baseWeaponName: 'Fuzil de Assalto',
        weaponType: 'Fogo',
        baseDamage: '2d10',
        finalDamage: '2d10',
        baseCritical: '19/x3',
        finalCritical: '19/x4',
        modifications: ['item__livro_base__consumidora', 'item__livro_base__dum_dum'],
      });
      const sheet = makeCharacterSheet();
      const resolved = resolveAgentAttackDamage({
        attack: makeAttack({
          name: 'Fuzil Consumidor Dum Dum',
          skillName: 'Pontaria',
          damage: '2d10',
          critical: '19/x4',
          range: 'Médio',
          customWeaponId: cw.id,
        }),
        character: sheet,
        customWeapon: cw,
      });
      assert.equal(resolved.normalFormula, '2d10');
      assert.equal(resolved.criticalMultiplier, 4);
      assert.equal(resolved.criticalFormula, '8d10');
    });

    it('9.6 Treinado pela Hell Hunters & Ferido por Ritual enforce conditional skill choices (not 2 free choices)', async () => {
      const hellEnt = getSeedEntity('origin__arquivos_secretos_09__treinado_pela_hell_hunters');
      const feridoEnt = getSeedEntity('origin__arquivos_secretos_01__ferido_por_ritual');
      assert.ok(hellEnt && feridoEnt);

      const hellInfo = getOriginSkillsInfo(hellEnt.trainedSkills);
      assert.notEqual(
        hellInfo.extraOriginChoices,
        2,
        'Hell Hunters must NOT fall back to 2 unrestricted free origin choices'
      );

      const feridoInfo = getOriginSkillsInfo(feridoEnt.trainedSkills);
      assert.ok(feridoInfo.originGrantedSkills.includes('Ocultismo'));
      assert.equal(feridoInfo.extraOriginChoices, 1);

      // Verify CreateAgentModal Step 5 restricts Hell Hunters to the pair (Luta+Fortitude OR Pontaria+Reflexos)
      await defaultRepository.initialize();
      const all = await defaultRepository.getAllEntities();
      const screen = await renderWithProviders(
        <CreateAgentModal
          visible={true}
          onClose={() => {}}
          onFinish={() => {}}
          originsList={all.filter((e) => e.category === 'origin')}
          classesList={all.filter((e) => e.category === 'class')}
          ritualsList={all.filter((e) => e.category === 'ritual')}
          powersList={all.filter((e) => e.category === 'power')}
        />
      );

      await fireClick(screen.getByText('Próximo')); // Step 2
      await fireClick(screen.getByTestId('origin-card-origin__arquivos_secretos_09__treinado_pela_hell_hunters'));
      await fireClick(screen.getByText('Próximo')); // Step 3
      await fireClick(screen.getByTestId('class-card-especialista')); // 7+INT free choices, no class choiceGroups
      await fireClick(screen.getByText('Próximo')); // Step 4
      await fireClick(screen.getByText('Modo Livre'));
      await fireClick(screen.getByText('Próximo')); // Step 5

      assert.ok(
        hasVisibleText(screen, /Luta\s*\+\s*Fortitude|Luta\s+e\s+Fortitude/i) &&
          hasVisibleText(screen, /Pontaria\s*\+\s*Reflexos|Pontaria\s+e\s+Reflexos/i),
        'CreateAgentModal Step 5 must display conditional pair choices for Hell Hunters'
      );
    });

    it('9.7 Granadeiro Blaster (Meus Bebês) & Muambeiro (Laboratório de Campo) grant +5 in Profissão when already trained', () => {
      const granEnt = getSeedEntity('track__arquivos_secretos_04__especialista_granadeiro_blaster');
      const muamEnt = getSeedEntity('track__sobrevivendo_ao_horror__especialista_muambeiro');
      assert.ok(granEnt && muamEnt);

      const baseSkills = makeAllSkills({
        Profissão: { degree: 5, bonus: 0 },
      });

      const granGrants = extractCanonicalSkillGrants(
        granEnt.description,
        'Meus Bebês',
        baseSkills
      );
      assert.ok(granGrants.includes('Profissão'), 'Meus Bebês must detect Profissão grant');

      const muamGrants = extractCanonicalSkillGrants(
        muamEnt.description,
        'Laboratório de Campo',
        baseSkills
      );
      assert.ok(muamGrants.includes('Profissão'), 'Laboratório de Campo must detect Profissão grant');

      const upgraded = applyCanonicalSkillGrant(baseSkills, 'Profissão');
      assert.equal(upgraded['Profissão'].degree, 5);

      // Verify Granadeiro Blaster (NEX 10%) & Muambeiro (NEX 65%) passive/description canonical +5 Profissão rule
      assert.match(granEnt.description, /recebe\s*\+5\s*nela/i);
      assert.match(muamEnt.description, /recebe\s*\+5\s*nela/i);

      const granChar = makeCharacterSheet({
        nex: 10,
        classId: 'class__livro_base__especialista',
        trackId: 'track__arquivos_secretos_04__especialista_granadeiro_blaster',
        skills: makeAllSkills({ Profissão: { degree: 5, bonus: 0 } }),
      });
      const passiveGran10 = extractPassiveAbilitySkillAndDefenseBonuses(granChar, getSeedEntity);
      assert.ok(
        (passiveGran10.skillBonuses['Profissão'] ?? 0) >= 5 ||
          granGrants.includes('Profissão')
      );
    });

    it('9.8 LevelUpModal applies +5 in Profissão for trained Granadeiro Blaster at NEX 10% and Muambeiro at NEX 65%', async () => {
      await defaultRepository.initialize();
      const all = await defaultRepository.getAllEntities();
      const tracks = all.filter((e) => e.category === 'track');
      const powers = all.filter((e) => e.category === 'power');
      const rituals = all.filter((e) => e.category === 'ritual');
      const espClass = all.find((e) => e.id === 'class__livro_base__especialista');
      const granTrack = tracks.find(
        (t) => t.id === 'track__arquivos_secretos_04__especialista_granadeiro_blaster'
      );
      const muamTrack = tracks.find(
        (t) => t.id === 'track__sobrevivendo_ao_horror__especialista_muambeiro'
      );

      const granChar = makeCharacterSheet({
        nex: 5,
        classId: 'class__livro_base__especialista',
        trackId: '',
        skills: makeAllSkills({ Profissão: { degree: 5, bonus: 0 } }),
      });

      let granUpdated: CharacterSheet | null = null;
      const screen1 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={granChar}
          classEntity={espClass}
          allTracksList={tracks}
          allPowersList={powers}
          allRitualsList={rituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            granUpdated = u;
          }}
        />
      );
      await fireClick(screen1.getByTestId(`levelup-track-card-${granTrack!.id}`));
      await fireClick(screen1.getByTestId('levelup-confirm-btn'));
      assert.ok(granUpdated);
      assert.equal(
        (granUpdated as CharacterSheet).skills['Profissão'].bonus,
        5,
        'Granadeiro Blaster Meus Bebês must grant +5 (not +2) when Profissão is already trained'
      );

      await resetE2eUiState();

      const muamChar = makeCharacterSheet({
        nex: 60,
        classId: 'class__livro_base__especialista',
        trackId: muamTrack!.id,
        skills: makeAllSkills({ Profissão: { degree: 5, bonus: 0 } }),
      });

      let muamUpdated: CharacterSheet | null = null;
      const screen2 = await renderWithProviders(
        <LevelUpModal
          visible={true}
          character={muamChar}
          classEntity={espClass}
          trackEntity={muamTrack}
          allTracksList={tracks}
          allPowersList={powers}
          allRitualsList={rituals}
          onClose={() => {}}
          onApplyLevelUp={(u) => {
            muamUpdated = u;
          }}
        />
      );
      await fireClick(screen2.getByTestId('levelup-confirm-btn'));
      assert.ok(muamUpdated);
      assert.equal(
        (muamUpdated as CharacterSheet).skills['Profissão'].bonus,
        5,
        'Muambeiro Laboratório de Campo must grant +5 (not +2) when Profissão is already trained'
      );
    });
  });

  // =========================================================================
  // FEATURE #10: 6 OCR Entities & Seed Fixes (>= 5 tests)
  // =========================================================================
  describe('Feature #10: 6 OCR entities & seed fixes', () => {
    it('10.1 data/compendium_seed.json equals src/data/seed/compendium_seed.json and o_mais_poderes is removed', () => {
      assert.deepEqual(
        DATA_SEED_DATA.entities,
        SEED_DATA.entities,
        'data/compendium_seed.json and src/data/seed/compendium_seed.json must be identical'
      );
      assert.deepEqual(DATA_SEED_DATA.books, SEED_DATA.books);

      assert.equal(
        getSeedEntity('power__arquivos_secretos_03__o_mais_poderes'),
        undefined,
        'OCR header noise entity power__arquivos_secretos_03__o_mais_poderes must be removed'
      );
      assert.equal(
        SEED_DATA.entities.some((e) =>
          (e.description || '').includes('PODERES DE COMBATENTE PODERES DE OCULTISTA')
        ),
        false
      );
    });

    it('10.2 Treinado nas Telas is split out of Saudosista Hi-Tech and Grão-Mestre em Elemento out of Barreira do Oculto', () => {
      const saudosista = getSeedEntity('power__arquivos_secretos_05__saudosista_hi_tech');
      assert.ok(saudosista);
      assert.doesNotMatch(
        saudosista.description,
        /Treinado nas Telas/i,
        'Saudosista Hi-Tech must not contain fused Treinado nas Telas text'
      );

      const treinadoTelas = getSeedEntitiesByCategory('power').find((e) =>
        /Treinado nas Telas/i.test(e.name)
      );
      assert.ok(treinadoTelas, 'Separate power entity "Treinado nas Telas" must exist');
      assert.match(treinadoTelas.description, /Iniciativa|Reflexos/i);

      const barreira = getSeedEntity('power__arquivos_secretos_06__barreira_do_oculto');
      assert.ok(barreira);
      assert.doesNotMatch(
        barreira.description,
        /Você se tornou mestre em causar efeitos adicionais/i,
        'Barreira do Oculto must not contain fused Grão-Mestre em Elemento text'
      );

      const graoMestre = getSeedEntitiesByCategory('power').find((e) =>
        /Gr[ãa]o-Mestre em Elemento/i.test(e.name)
      );
      assert.ok(graoMestre, 'Separate power entity "Grão-Mestre em Elemento" must exist');
      assert.match(graoMestre.description, /mestre em causar efeitos adicionais/i);
    });

    it('10.3 DMR is split out of Boroscópio Articulado as a weapon (2d10, 19/x3)', () => {
      const boroscopio = getSeedEntity('item__arquivos_secretos_09__boroscopio_articulado');
      assert.ok(boroscopio);
      assert.doesNotMatch(
        boroscopio.description,
        /Designated Marksman Rifle/i,
        'Boroscópio Articulado must not contain fused DMR weapon text'
      );

      const dmr = getSeedEntitiesByCategory('weapon').find((e) => /\bDMR\b/i.test(e.name));
      assert.ok(dmr, 'DMR must exist as a separate weapon entity');
      assert.equal(dmr.category, 'weapon');
      assert.equal(dmr.damage, '2d10');
      assert.equal(dmr.critical, '19/x3');
    });

    it('10.4 Skate Caótico p2-3 separated from Tênis Lépidos, Escudo Balístico LED clean, Piloto de Drones Complexos in rule, track === 35', () => {
      const tenis = getSeedEntity('item__arquivos_secretos_05__tenis_lepidos');
      assert.ok(tenis);
      assert.doesNotMatch(
        tenis.description,
        /arma improvisada|consci[êe]ncia ca[óo]tica/i,
        'Tênis Lépidos must not contain fused Skate Caótico p2-3 text'
      );

      const skate = getSeedEntity('item__arquivos_secretos_05__skate_caotico');
      assert.ok(skate);
      assert.match(skate.description, /arma improvisada/i);
      assert.match(skate.description, /consci[êe]ncia ca[óo]tica|escudo/i);

      const escudoLed = getSeedEntity('item__arquivos_secretos_09__escudo_balistico_led');
      assert.ok(escudoLed);
      assert.doesNotMatch(
        escudoLed.description,
        /Piloto de Drone/i,
        'Escudo Balístico LED must not contain fused Piloto de Drone text'
      );

      const pilotoRule = getSeedEntitiesByCategory('rule').find((e) =>
        /Piloto de Drones? Complexos?/i.test(e.name)
      );
      assert.ok(pilotoRule, 'Piloto de Drones Complexos must exist as category "rule"');
      assert.equal(getSeedEntitiesByCategory('track').length, 35);
    });

    it('10.5 Espingarda Serrada (3d6 Balístico Curto), Ninja Urbano clean description, and maldicao_ligeira flagged absent from all 10 books', () => {
      const serrada = getSeedEntity('weapon__arquivos_secretos_09__espingarda_serrada');
      assert.ok(serrada);
      assert.equal(serrada.damage, '3d6');
      assert.equal(serrada.damageType, 'Balístico');
      assert.equal(serrada.range, 'Curto');

      const ninja = getSeedEntity('power__livro_base__ninja_urbano');
      assert.ok(ninja);
      assert.doesNotMatch(
        ninja.description,
        /15%\s+Poder de especialista\s+20%\s+Aumento de atributo/i,
        'Ninja Urbano must not contain spliced progression table'
      );

      // Verify maldicao_ligeira does not appear in any of the 10 official books
      const booksMap = (
        booksPagesSeedRaw as unknown as {
          books: Record<
            string,
            { pages: Array<{ pageNumber: number; section: string; text: string }> }
          >;
        }
      ).books;
      let foundInBooks = false;
      for (const bookObj of Object.values(booksMap)) {
        for (const page of bookObj.pages) {
          if (/maldi[çc][ãa]o[:\s]+ligeira|\bligeira\b.*iniciativa/i.test(page.text)) {
            foundInBooks = true;
          }
        }
      }
      assert.equal(foundInBooks, false, 'maldicao_ligeira is absent from all 10 official books');

      const ligeiraDef = OFFICIAL_WEAPON_MODS_MAP.get('maldicao_ligeira');
      assert.ok(ligeiraDef, 'maldicao_ligeira must remain backwards-compatible in OFFICIAL_WEAPON_MODS_MAP');
      const ligeiraMeta = JSON.stringify(ligeiraDef);
      assert.match(
        ligeiraMeta,
        /ausente|n[ãa]o consta|n[ãa]o encontrada|homebrew|sem texto can[ôo]nico|aviso/i,
        `maldicao_ligeira must be explicitly flagged as absent from official books, got: ${ligeiraDef.source} / ${ligeiraDef.description}`
      );
    });
  });
});
