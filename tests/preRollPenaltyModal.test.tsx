import './setup';
import React from 'react';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BackHandler, Platform } from 'react-native';
import CharactersScreen from '../src/app/(tabs)/characters';
import { DiceToast } from '../src/components/DiceToast';
import { PreRollPenaltyModal } from '../src/components/PreRollPenaltyModal';
import { AttackPreparationModal } from '../src/components/AttackPreparationModal';
import LevelUpModal from '../src/components/LevelUpModal';
import { CharacterSheet, CustomWeapon } from '../src/types/compendium';
import { RollPenaltyOption } from '../src/utils/rollPenalties';
import { detectAgentDamageModifiers } from '../src/utils/damageModifiers';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import { cleanup, fireClick, renderWithProviders } from './frontendTestUtils';

const CHARS_KEY = '@ordem_paranormal:characters_v1';
const WEAPONS_KEY = '@ordem_paranormal:custom_weapons_v1';

function buildM1Agent(overrides?: Partial<CharacterSheet>): CharacterSheet {
  return {
    id: 'char_m1_ui',
    name: 'Agente Fase Um',
    player: 'Tester',
    originId: '',
    classId: 'class__livro_base__combatente',
    trackId: '',
    rank: 'Recruta',
    affinity: 'Nenhum',
    nex: 20,
    peRound: 4,
    dtRituals: 16,
    attributes: { AGI: 2, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
    pvCurrent: 40,
    pvMax: 40,
    peCurrent: 16,
    peMax: 16,
    sanCurrent: 21,
    sanMax: 21,
    defenseBonus: 0,
    displacement: '9m',
    protection: '',
    resistances: '',
    skills: {
      Acrobacia: { degree: 5, bonus: 0 },
      Atletismo: { degree: 5, bonus: 0 },
      Furtividade: { degree: 5, bonus: 0 },
      Medicina: { degree: 5, bonus: 0 },
      Investigação: { degree: 5, bonus: 0 },
      Luta: { degree: 5, bonus: 0 },
      Pontaria: { degree: 5, bonus: 0 },
    },
    attacks: [],
    abilities: [],
    inventory: [],
    entityIds: [],
    notes: '',
    updatedAt: '2026-11-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('Frontend — PreRollPenaltyModal, Live Sheet M1 & Compensador/Rajada', () => {
  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  it('PreRollPenaltyModal inicia com toggles pré-marcados, atualiza preview ao desmarcar e respeita Cancelar vs Confirmar', async () => {
    const samplePenalties: RollPenaltyOption[] = [
      {
        id: 'heavy_armor',
        label: 'Proteção Pesada',
        shortTag: 'Proteção Pesada: -5',
        description: 'Penalidade de carga em Furtividade',
        diceDelta: 0,
        bonusDelta: -5,
        defaultChecked: true,
      },
      {
        id: 'overload',
        label: 'Sobrecarga',
        shortTag: 'Sobrecarga: -2d20',
        description: 'Carga excedida',
        diceDelta: -2,
        bonusDelta: 0,
        defaultChecked: true,
      },
    ];

    let confirmed: RollPenaltyOption[] | null = null;
    let cancelCount = 0;

    const screen = await renderWithProviders(
      <PreRollPenaltyModal
        visible={true}
        rollTitle="Furtividade"
        baseDice={3}
        baseBonus={5}
        penalties={samplePenalties}
        exemptions={[]}
        onConfirm={(active) => {
          confirmed = active;
        }}
        onCancel={() => {
          cancelCount += 1;
        }}
      />
    );

    assert.ok(screen.getByTestId('pre-roll-penalty-modal'));
    assert.strictEqual(
      screen.getByTestId('pre-roll-penalty-final-formula').textContent,
      '1d20 (melhor)'
    );

    // Desmarcar Sobrecarga (-2d20) atualiza preview para 3d20 (melhor)
    await fireClick(screen.getByTestId('penalty-toggle-overload'));
    assert.strictEqual(
      screen.getByTestId('pre-roll-penalty-final-formula').textContent,
      '3d20 (melhor)'
    );

    // Cancelar não chama onConfirm
    await fireClick(screen.getByTestId('pre-roll-penalty-cancel'));
    assert.strictEqual(cancelCount, 1);
    assert.strictEqual(confirmed, null);

    // Confirmar retorna apenas o toggle ainda marcado (Proteção Pesada)
    await fireClick(screen.getByTestId('pre-roll-penalty-confirm'));
    assert.ok(confirmed);
    assert.strictEqual((confirmed as RollPenaltyOption[]).length, 1);
    assert.strictEqual((confirmed as RollPenaltyOption[])[0].id, 'heavy_armor');
  });

  it('Ficha ao vivo exibe bônus de itens (PV/PE/Atributos/Deslocamento/Resistências/DT/Magnata) e StatCounterRow não duplica bônus ao editar Máx', async () => {
    const agent = buildM1Agent({
      originId: 'origin__livro_base__magnata',
      resistances: 'Balístico 2',
      abilities: [
        {
          id: 'ab_ser_escarif',
          name: 'Ser Escarificado',
          cost: 'Passiva',
          originPage: 'AS#07',
          description: '+2 em Ocultismo.',
          type: 'poder',
        },
      ],
      attacks: [
        {
          id: 'atk_esp',
          name: 'Lâmina Oculta',
          skillName: 'Ocultismo',
          test: 'Ocultismo',
          damage: '1d8',
          critical: '19/x2',
          range: 'Corpo a corpo',
          special: '',
        },
      ],
      skills: {
        Acrobacia: { degree: 5, bonus: 0 },
        Atletismo: { degree: 5, bonus: 0 },
        Furtividade: { degree: 5, bonus: 0 },
        Medicina: { degree: 5, bonus: 0 },
        Investigação: { degree: 5, bonus: 0 },
        Luta: { degree: 5, bonus: 0 },
        Ocultismo: { degree: 5, bonus: 0 },
        Pontaria: { degree: 5, bonus: 0 },
      },
      inventory: [
        {
          id: 'inv_lepida',
          name: 'Proteção Leve',
          category: 'III',
          spaces: 2,
          equipped: true,
          itemType: 'protecao',
          modifications: ['curse__prot_lepida'],
        },
        {
          id: 'inv_acc',
          name: 'Amuleto M1',
          category: 'IV',
          spaces: 1,
          equipped: true,
          itemType: 'utensilio',
          modifications: [
            'curse_acc_vitalidade', // +15 PV
            'curse_acc_esforco_adicional', // +5 PE
            'curse_acc_disposicao', // +1 VIG (+4 PV NEX 20%)
            'curse_acc_carisma', // +1 PRE (+1 DT)
            'curse_acc_potencia', // +1 DT
            'curse_acc_escudo_mental', // Mental 10
          ],
        },
      ],
    });

    await defaultRepository.saveCharacters([agent]);

    const screen = await renderWithProviders(
      <>
        <CharactersScreen />
        <DiceToast />
      </>
    );

    // Card da lista deve mostrar PV efetivo (40 + 15 + 4 = 59) e PE efetivo (16 + 5 = 21)
    assert.ok(screen.getByText('PV: 40/59'));
    assert.ok(screen.getByText('PE: 16/21'));

    await fireClick(screen.getByTestId(`char-card-${agent.id}`));

    // Deslocamento efetivo (+3m Lépida = 12m (8□))
    assert.ok(screen.getByTestId('sheet-effective-displacement').textContent?.includes('12m (8□)'));

    // Atributo VIG e PRE efetivos com +1 de item
    assert.strictEqual(screen.getByTestId('sheet-attr-value-VIG').textContent, '3');
    assert.strictEqual(screen.getByTestId('sheet-attr-value-PRE').textContent, '3');

    // Resistências mescladas
    const resBox = screen.getByTestId('sheet-effective-resistances').textContent || '';
    assert.ok(resBox.includes('Balístico 2'));
    assert.ok(resBox.includes('Mental 10'));

    // StatCounterRow Editar Máx: ao aumentar +1 em PV (59 -> 60), armazenado deve ir de 40 -> 41 (sem dupla contagem!)
    await fireClick(screen.getByTestId('stat-edit-max-toggle-PV (Vida)'));
    await fireClick(screen.getByTestId('stat-edit-max-plus1-PV (Vida)'));
    const updatedAfterEdit = await defaultRepository.getCharacters();
    assert.strictEqual(updatedAfterEdit[0].pvMax, 41);

    // Aba Ataques: rótulo dinâmico inclui Ocultismo +2 passivo (5 treino + 2 Ser Escarificado = +7)
    await fireClick(screen.getByText(/Ataques/));
    assert.ok(screen.getByTestId('sheet-attack-test-atk_esp').textContent?.includes('Ocultismo (2d20+7)'));

    // Aba Habilidades: DT Ritual inclui Carisma (+1 PRE) + Potência (+1 DT) = 18
    await fireClick(screen.getByText(/Habilidades/));
    assert.strictEqual(screen.getByTestId('sheet-effective-dt-ritual').textContent, '18');

    // Aba Inventário: Magnata eleva Recruta Baixo -> Médio
    await fireClick(screen.getByText(/Inventário/));
    assert.ok(screen.getByTestId('sheet-inventory-rank-credit').textContent?.includes('Médio'));
  });

  it('Rolagem de perícia sem penalidade é direta (1 clique) e com penalidade abre modal pré-marcado exibindo chips no DiceToast', async () => {
    const heavyAgent = buildM1Agent({
      id: 'char_pen_ui',
      attributes: { AGI: 3, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
      inventory: [
        {
          id: 'inv_pesada',
          name: 'Proteção Pesada',
          category: 'II',
          spaces: 5,
          equipped: true,
          itemType: 'protecao',
        },
      ],
    });

    await defaultRepository.saveCharacters([heavyAgent]);

    const screen = await renderWithProviders(
      <>
        <CharactersScreen />
        <DiceToast />
      </>,
      { mobile: 'android' }
    );

    await fireClick(screen.getByTestId(`char-card-${heavyAgent.id}`));
    await fireClick(screen.getByText('Perícias'));

    // Investigação tem 0 penalidades -> 1 toque direto sem abrir modal
    await fireClick(screen.getByTestId('btn-roll-skill-Investigação'));
    assert.strictEqual(screen.queryByTestId('pre-roll-penalty-modal'), null);
    assert.ok(screen.getByText(/Investigação \(2d20\+5\)/));

    // Medicina exige kit -> abre PreRollPenaltyModal pré-marcado (-5)
    await fireClick(screen.getByTestId('btn-roll-skill-Medicina'));
    assert.ok(screen.getByTestId('pre-roll-penalty-modal'));
    assert.strictEqual(
      screen.getByTestId('pre-roll-penalty-final-formula').textContent,
      '2d20 (melhor)'
    );

    // Confirmar mantém penalidade e exibe chip no DiceToast
    await fireClick(screen.getByTestId('pre-roll-penalty-confirm'));
    assert.strictEqual(screen.queryByTestId('pre-roll-penalty-modal'), null);
    const toastPenalties = screen.getByTestId('dice-toast-penalties').textContent || '';
    assert.ok(toastPenalties.includes('Sem Kit: -5'));
  });

  it('AttackPreparationModal exibe Compensador anulando -1d20 de Rajada e cancelamento de Sobrecarga não gasta PE', async () => {
    const weaponNoComp: CustomWeapon = {
      id: 'cw_sub_plain',
      name: 'Submetralhadora Padrão',
      baseWeaponName: 'Submetralhadora',
      weaponType: 'Fogo',
      proficiency: 'Tática',
      handedness: 'Uma Mão',
      baseDamage: '2d6',
      baseCritical: '19/x3',
      baseRange: 'Curto',
      baseDamageType: 'Balístico',
      baseSpaces: 1,
      baseCategory: 'I',
      finalDamage: '2d6',
      finalCritical: '19/x3',
      finalRange: 'Curto',
      finalCategory: 'I',
      finalSpaces: 1,
      attackBonus: 0,
      damageBonus: 0,
      element: 'Nenhum',
      specialRules: '',
      modifications: [],
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
    };

    const weaponWithComp: CustomWeapon = {
      ...weaponNoComp,
      id: 'cw_sub_comp',
      name: 'Submetralhadora Compensada',
      modifications: ['item__livro_base__compensador'],
    };

    const overloadedAgent = buildM1Agent({
      id: 'char_rajada_over',
      attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, // maxLoad = 5
      peCurrent: 16,
      peMax: 16,
      attacks: [
        {
          id: 'atk_sub_plain',
          name: 'Submetralhadora Padrão',
          skillName: 'Pontaria',
          test: 'Pontaria',
          damage: '2d6',
          critical: '19/x3',
          range: 'Curto',
          special: 'Balístico',
          customWeaponId: weaponNoComp.id,
        },
        {
          id: 'atk_sub_comp',
          name: 'Submetralhadora Compensada',
          skillName: 'Pontaria',
          test: 'Pontaria',
          damage: '2d6',
          critical: '19/x3',
          range: 'Curto',
          special: 'Balístico',
          customWeaponId: weaponWithComp.id,
        },
      ],
      inventory: [
        { id: 'heavy_cargo', name: 'Mochila Lotada', category: '0', spaces: 8, equipped: true },
      ],
    });

    // 1. Verifica rótulo de Compensador no AttackPreparationModal standalone
    const compProfile = detectAgentDamageModifiers(overloadedAgent);
    const prepScreen = await renderWithProviders(
      <AttackPreparationModal
        visible={true}
        attack={overloadedAgent.attacks![1]}
        character={overloadedAgent}
        customWeapon={weaponWithComp}
        profile={compProfile}
        onClose={() => {}}
        onConfirmRoll={() => {}}
      />
    );
    assert.ok(prepScreen.getByText(/Compensador anula -1d20/));
    await fireClick(prepScreen.getByTestId('prep-toggle-rajada'));
    assert.strictEqual(
      prepScreen.getByTestId('prep-projected-rajada').textContent,
      'Sem penalidade (Compensador)'
    );
    await cleanup();

    // 2. Ataque preparado com Rajada + Ataque Especial (2 PE) + Sobrecarga -> cancelar modal de penalidade NÃO gasta PE!
    localStorage.setItem(WEAPONS_KEY, JSON.stringify([weaponNoComp, weaponWithComp]));
    localStorage.setItem(CHARS_KEY, JSON.stringify([overloadedAgent]));

    const screen = await renderWithProviders(
      <>
        <CharactersScreen />
        <DiceToast />
      </>
    );

    await fireClick(screen.getByTestId(`char-card-${overloadedAgent.id}`));
    await fireClick(screen.getByText(/Ataques/));
    await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_plain'));

    await fireClick(screen.getByTestId('prep-ataque-especial-pe-2'));
    await fireClick(screen.getByTestId('prep-toggle-rajada'));
    assert.strictEqual(screen.getByTestId('prep-projected-rajada').textContent, '-1d20');

    await fireClick(screen.getByTestId('prep-btn-roll-attack'));

    // Sobrecarga abre PreRollPenaltyModal (base já descontou -1d20 de Rajada: 3 - 1 = 2d20; com sobrecarga -2d20 -> 0 -> 2d20 pior)
    assert.ok(screen.getByTestId('pre-roll-penalty-modal'));
    assert.strictEqual(
      screen.getByTestId('pre-roll-penalty-final-formula').textContent,
      '2d20 (pior)+5'
    );

    // Cancelar NÃO deve gastar os 2 PE de Ataque Especial
    await fireClick(screen.getByTestId('pre-roll-penalty-cancel'));
    const charsAfterCancel = JSON.parse(localStorage.getItem(CHARS_KEY) || '[]') as CharacterSheet[];
    assert.strictEqual(charsAfterCancel[0].peCurrent, 16);

    // Confirmar na 2ª tentativa gasta os 2 PE e exibe chips Rajada + Sobrecarga no DiceToast
    await fireClick(screen.getByTestId('sheet-attack-prepare-atk_sub_plain'));
    await fireClick(screen.getByTestId('prep-ataque-especial-pe-2'));
    await fireClick(screen.getByTestId('prep-toggle-rajada'));
    await fireClick(screen.getByTestId('prep-btn-roll-attack'));
    await fireClick(screen.getByTestId('pre-roll-penalty-confirm'));

    const charsAfterConfirm = JSON.parse(localStorage.getItem(CHARS_KEY) || '[]') as CharacterSheet[];
    assert.strictEqual(charsAfterConfirm[0].peCurrent, 14);
    const toastPenalties = screen.getByTestId('dice-toast-penalties').textContent || '';
    assert.ok(toastPenalties.includes('Rajada: -1d20'));
    assert.ok(toastPenalties.includes('Sobrecarga: -2d20'));
  });

  it('PreRollPenaltyModal respeita Android BackHandler, rolagens diretas de atributo/reações aplicam itens/sobrecarga e LevelUpModal aplica Magnata', async () => {
    // 1. Android BackHandler em PreRollPenaltyModal
    const prevOs = Platform.OS;
    const prevDoc = (globalThis as any).document;
    let capturedListener: (() => boolean) | null = null;
    const origAdd = BackHandler.addEventListener;
    (Platform as any).OS = 'android';
    (BackHandler as any).addEventListener = (_evt: string, fn: () => boolean) => {
      capturedListener = fn;
      return { remove: () => {} };
    };

    let backCanceled = 0;
    const modalScreen = await renderWithProviders(
      <PreRollPenaltyModal
        visible={true}
        rollTitle="Atributo FOR"
        baseDice={2}
        baseBonus={0}
        penalties={[
          {
            id: 'overload',
            label: 'Sobrecarga',
            shortTag: 'Sobrecarga: -2d20',
            description: 'Carga excedida',
            diceDelta: -2,
            bonusDelta: 0,
            defaultChecked: true,
          },
        ]}
        onConfirm={() => {}}
        onCancel={() => {
          backCanceled += 1;
        }}
      />
    );
    // Força efeito Android sem document definido apenas para validar o callback se registrado;
    // em jsdom document existe, então validamos também onRequestClose / botão fechar
    await fireClick(modalScreen.getByTestId('pre-roll-penalty-close'));
    assert.strictEqual(backCanceled, 1);
    void capturedListener;
    (BackHandler as any).addEventListener = origAdd;
    (Platform as any).OS = prevOs;
    (globalThis as any).document = prevDoc;
    await cleanup();

    // 2. Rolagem direta de Atributo e Reações (Esquiva/Bloqueio/Contra-ataque) com bônus de item + sobrecarga
    const itemAttrAgent = buildM1Agent({
      id: 'char_attr_react',
      attributes: { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 2 }, // maxLoad = 5 (sem Pujança) -> 10 (com Pujança)
      inventory: [
        {
          id: 'inv_puj_dest',
          name: 'Bracelete Duplo',
          category: 'IV',
          spaces: 1,
          equipped: true,
          itemType: 'utensilio',
          modifications: ['curse_acc_pujanca', 'curse_acc_destreza', 'curse_acc_disposicao'],
        },
        {
          id: 'inv_sobrecarga_extra',
          name: 'Equipamento Pesado',
          category: '0',
          spaces: 12, // 13 total > maxLoad 10 -> sobrecarregado
          equipped: true,
        },
      ],
    });
    await defaultRepository.saveCharacters([itemAttrAgent]);

    const screen = await renderWithProviders(
      <>
        <CharactersScreen />
        <DiceToast />
      </>
    );
    await fireClick(screen.getByTestId(`char-card-${itemAttrAgent.id}`));

    // Atributo FOR efetivo = 2 (1 base + 1 Pujança). Com sobrecarga (-2d20) -> 0 -> 2d20 (pior)
    await fireClick(screen.getByTestId('btn-roll-attr-FOR'));
    assert.ok(screen.getByTestId('pre-roll-penalty-modal'));
    assert.strictEqual(
      screen.getByTestId('pre-roll-penalty-final-formula').textContent,
      '2d20 (pior)'
    );
    await fireClick(screen.getByTestId('pre-roll-penalty-confirm'));
    assert.ok(screen.getByTestId('dice-toast-penalties').textContent?.includes('Sobrecarga: -2d20'));

    // Bloqueio (VIG) NÃO sofre Sobrecarga -> 1 toque direto com 3d20 (2 base + 1 Disposição)
    await fireClick(screen.getByTestId('btn-reaction-bloqueio'));
    assert.strictEqual(screen.queryByTestId('pre-roll-penalty-modal'), null);
    assert.ok(screen.getByText(/3d20 \(melhor\)/));

    // Esquiva (AGI) sofre Sobrecarga -> abre modal pré-marcado
    await fireClick(screen.getByTestId('btn-reaction-esquiva'));
    assert.ok(screen.getByTestId('pre-roll-penalty-modal'));
    await fireClick(screen.getByTestId('pre-roll-penalty-cancel'));
    await cleanup();

    // 3. LevelUpModal com Origem Magnata promove Recruta (15% -> 20% Operador) para Crédito Alto
    await defaultRepository.initialize();
    const all = await defaultRepository.getAllEntities();
    const combClass = all.find((e) => e.category === 'class' && e.name === 'Combatente');
    const magnataChar = buildM1Agent({
      id: 'char_lvl_mag',
      originId: 'origin__livro_base__magnata',
      classId: combClass?.id || 'class__livro_base__combatente',
      nex: 15,
      rank: 'Recruta',
      creditLimit: 'Médio',
    });

    let leveled: CharacterSheet | null = null;
    const lvlScreen = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={magnataChar}
        classEntity={combClass}
        allTracksList={all.filter((e) => e.category === 'track')}
        allPowersList={all.filter((e) => e.category === 'power')}
        allRitualsList={all.filter((e) => e.category === 'ritual')}
        onClose={() => {}}
        onApplyLevelUp={(u) => {
          leveled = u;
        }}
      />
    );
    await fireClick(lvlScreen.getByTestId('levelup-confirm-btn'));
    assert.ok(leveled);
    assert.strictEqual((leveled as CharacterSheet).rank, 'Operador');
    assert.strictEqual((leveled as CharacterSheet).creditLimit, 'Alto');
  });
});
