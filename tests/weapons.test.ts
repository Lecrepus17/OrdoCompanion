import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCritical,
  formatCritical,
  stepUpDamage,
  stepUpRange,
  categoryToNumber,
  numberToCategory,
  calculateWeaponStats,
  getWeaponModsWithCompendium,
  OFFICIAL_WEAPON_MODS,
  checkModificationCompatibility,
  sanitizeWeaponModifications,
  buildCustomWeaponFromCompendiumEntity,
  cloneCustomWeaponForAgent,
  buildAttackFromCustomWeapon,
  buildInventoryItemsFromCustomWeapon,
  syncCharacterWithCustomWeapon,
  migrateCharacterLegacyAttacksToArmory,
} from '../src/utils/weapons';
import { CharacterSheet, CompendiumEntity, CustomWeapon } from '../src/types/compendium';

describe('Sistema de Armas e Modificações (weapons.ts)', () => {
  describe('parseCritical e formatCritical', () => {
    it('deve parsear strings de crítico padrão com margem e multiplicador', () => {
      assert.deepStrictEqual(parseCritical('19/x3'), { threat: 19, mult: 3 });
      assert.deepStrictEqual(parseCritical('18/x2'), { threat: 18, mult: 2 });
      assert.deepStrictEqual(parseCritical('20/x4'), { threat: 20, mult: 4 });
    });

    it('deve parsear formato apenas com multiplicador (ex.: x3)', () => {
      assert.deepStrictEqual(parseCritical('x3'), { threat: 20, mult: 3 });
      assert.deepStrictEqual(parseCritical('x4'), { threat: 20, mult: 4 });
    });

    it('deve parsear formato apenas com margem (ex.: 19 ou 18)', () => {
      assert.deepStrictEqual(parseCritical('19'), { threat: 19, mult: 2 });
      assert.deepStrictEqual(parseCritical('18'), { threat: 18, mult: 2 });
    });

    it('deve retornar { threat: 20, mult: 2 } para entradas vazias ou inválidas', () => {
      assert.deepStrictEqual(parseCritical(''), { threat: 20, mult: 2 });
      assert.deepStrictEqual(parseCritical('—'), { threat: 20, mult: 2 });
    });

    it('deve formatar valores de crítico canonicamente', () => {
      assert.strictEqual(formatCritical(20, 2), '20/x2');
      assert.strictEqual(formatCritical(20, 3), 'x3');
      assert.strictEqual(formatCritical(19, 2), '19/x2');
      assert.strictEqual(formatCritical(17, 3), '17/x3');
      assert.strictEqual(formatCritical(18, 4), '18/x4');
    });
  });

  describe('stepUpDamage - Passos de Dano', () => {
    it('deve avançar o dano na escala oficial de Ordem Paranormal', () => {
      assert.strictEqual(stepUpDamage('1d6', 1), '1d8');
      assert.strictEqual(stepUpDamage('1d8', 1), '1d10');
      assert.strictEqual(stepUpDamage('1d10', 1), '1d12');
      assert.strictEqual(stepUpDamage('1d12', 1), '2d8');
      assert.strictEqual(stepUpDamage('2d8', 1), '2d10');
      assert.strictEqual(stepUpDamage('2d10', 1), '2d12');
    });

    it('deve suportar avanço de múltiplos passos', () => {
      assert.strictEqual(stepUpDamage('1d6', 2), '1d10');
      assert.strictEqual(stepUpDamage('1d8', 3), '2d8');
      assert.strictEqual(stepUpDamage('2d8', 2), '2d12');
    });

    it('deve preservar modificadores existentes ao subir o passo', () => {
      assert.strictEqual(stepUpDamage('1d8+3', 1), '1d10+3');
      assert.strictEqual(stepUpDamage('2d10+5', 1), '2d12+5');
    });

    it('não deve ultrapassar o limite máximo da escala (4d12)', () => {
      assert.strictEqual(stepUpDamage('4d12', 1), '4d12');
    });

    it('deve retornar inalterado quando steps for <= 0 ou string vazia', () => {
      assert.strictEqual(stepUpDamage('1d8', 0), '1d8');
      assert.strictEqual(stepUpDamage('', 2), '');
    });
  });

  describe('stepUpRange - Passos de Alcance', () => {
    it('deve avançar alcance na ordem correta', () => {
      assert.strictEqual(stepUpRange('Curto', 1), 'Médio');
      assert.strictEqual(stepUpRange('Médio', 1), 'Longo');
      assert.strictEqual(stepUpRange('Longo', 1), 'Extremo');
    });

    it('deve respeitar o limite máximo em Extremo', () => {
      assert.strictEqual(stepUpRange('Extremo', 2), 'Extremo');
    });

    it('deve ignorar diferenças de maiúsculas/minúsculas', () => {
      assert.strictEqual(stepUpRange('curto', 1), 'Médio');
      assert.strictEqual(stepUpRange('médio', 2), 'Extremo');
    });
  });

  describe('Conversão de Categorias (categoryToNumber / numberToCategory)', () => {
    it('deve converter categorias romanas e textuais para números', () => {
      assert.strictEqual(categoryToNumber('0'), 0);
      assert.strictEqual(categoryToNumber('—'), 0);
      assert.strictEqual(categoryToNumber('-'), 0);
      assert.strictEqual(categoryToNumber('I'), 1);
      assert.strictEqual(categoryToNumber('1'), 1);
      assert.strictEqual(categoryToNumber('II'), 2);
      assert.strictEqual(categoryToNumber('III'), 3);
      assert.strictEqual(categoryToNumber('IV'), 4);
    });

    it('deve converter números para categorias romanas', () => {
      assert.strictEqual(numberToCategory(0), '0');
      assert.strictEqual(numberToCategory(1), 'I');
      assert.strictEqual(numberToCategory(2), 'II');
      assert.strictEqual(numberToCategory(3), 'III');
      assert.strictEqual(numberToCategory(4), 'IV');
      assert.strictEqual(numberToCategory(5), 'IV (+1)');
      assert.strictEqual(numberToCategory(7), 'IV (+3)');
    });
  });

  describe('calculateWeaponStats - Cálculo Completo de Estatísticas', () => {
    const baseRifle = {
      damage: '2d10',
      critical: '19/x3',
      range: 'Médio',
      spaces: 2,
      category: 'II',
      damageType: 'Balístico',
    };

    it('deve manter atributos base quando nenhuma modificação for selecionada', () => {
      const stats = calculateWeaponStats(baseRifle, []);
      assert.strictEqual(stats.finalDamage, '2d10');
      assert.strictEqual(stats.finalCritical, '19/x3');
      assert.strictEqual(stats.finalRange, 'Médio');
      assert.strictEqual(stats.finalCategory, 'II');
      assert.strictEqual(stats.finalSpaces, 2);
      assert.strictEqual(stats.attackBonus, 0);
      assert.strictEqual(stats.element, 'Nenhum');
    });

    it('deve aplicar mira laser: aumenta margem em +2 (reduz dado em 2) e +1 categoria', () => {
      const stats = calculateWeaponStats(baseRifle, ['mira_laser']);
      // 19 vira 17
      assert.strictEqual(stats.finalCritical, '17/x3');
      assert.strictEqual(stats.attackBonus, 0);
      assert.strictEqual(stats.finalCategory, 'III');
    });

    it('deve aplicar calibre grosso e cruel: soma +1 dado do mesmo tipo e adiciona dano flat', () => {
      const stats = calculateWeaponStats(baseRifle, ['calibre_grosso', 'cruel']);
      // Regra canônica LB p. 58: 2d10 + 1 dado do mesmo tipo -> 3d10, mais cruel (+2)
      assert.strictEqual(stats.finalDamage, '3d10+2');
      assert.strictEqual(stats.finalCategory, 'IV');
    });

    it('deve aplicar maldição carniceira e energética: crítico x4, ataque base 0 (toggle de 2 PE), elemento Energia e regra de categoria (+II na 1ª, +I na 2ª)', () => {
      const stats = calculateWeaponStats(baseRifle, ['maldicao_carniceira', 'maldicao_energetica']);
      // x3 vira x4
      assert.strictEqual(stats.finalCritical, '19/x4');
      assert.strictEqual(stats.attackBonus, 0);
      assert.strictEqual(stats.element, 'Energia');
      // II + 2 (1ª maldição) + 1 (2ª maldição) = V => IV (+1) (Livro Base p. 154)
      assert.strictEqual(stats.finalCategory, 'IV (+1)');
    });

    it('deve aplicar regra canônica de maldições em armas (1ª +2, subsequentes +1, Livro Base p. 154)', () => {
      const cat0Weapon = {
        damage: '1d6',
        critical: '19/x2',
        range: 'Curto',
        spaces: 1,
        category: '0',
        damageType: 'Perfuração',
      };
      const cat1Weapon = { ...cat0Weapon, category: 'I' };

      // 1 maldição em Cat 0 -> II (+2)
      assert.strictEqual(
        calculateWeaponStats(cat0Weapon, ['maldicao_lancinante']).finalCategory,
        'II'
      );
      // 1 maldição em Cat I -> III (+2)
      assert.strictEqual(
        calculateWeaponStats(cat1Weapon, ['maldicao_lancinante']).finalCategory,
        'III'
      );
      // 2 maldições em Cat I -> IV (+2 + 1 = +3)
      assert.strictEqual(
        calculateWeaponStats(cat1Weapon, ['maldicao_lancinante', 'maldicao_predadora'])
          .finalCategory,
        'IV'
      );
      // 1 modificação comum (+1) + 1 maldição (+2) em Cat I -> IV (+3)
      assert.strictEqual(
        calculateWeaponStats(cat1Weapon, ['alongada', 'maldicao_lancinante']).finalCategory,
        'IV'
      );
    });

    it('deve acumular dados extras de maldições elementais como Hemofágica', () => {
      const stats = calculateWeaponStats(baseRifle, ['maldicao_hemofagica']);
      assert.ok(stats.finalDamage.includes('+ 1d6 Sangue'));
      assert.strictEqual(stats.element, 'Sangue');
    });

    it('não deve permitir que espaços ocupados sejam menores que 1', () => {
      const lightKnife = {
        damage: '1d4',
        critical: '19/x2',
        range: 'Curto',
        spaces: 1,
        category: '0',
        damageType: 'Perfuração',
      };
      // Leve e Discreta subtraem 1 espaço cada (total -2)
      const stats = calculateWeaponStats(lightKnife, ['leve', 'discreta']);
      assert.strictEqual(stats.finalSpaces, 1);
    });

    it('deve incorporar modificações caseiras (customMods)', () => {
      const customMods = [
        { name: 'Cano Rajada', effect: 'Permite rajada com -1 dado', categoryIncrease: 1 },
      ];
      const stats = calculateWeaponStats(baseRifle, [], customMods);
      assert.strictEqual(stats.finalCategory, 'III');
      assert.ok(stats.specialRules.includes('Cano Rajada'));
    });

    it('deve aplicar modificação alongada: concede +2 em ataque e +1 categoria', () => {
      const stats = calculateWeaponStats(baseRifle, ['alongada']);
      assert.strictEqual(stats.attackBonus, 2);
      assert.strictEqual(stats.finalCategory, 'III');
    });

    it('deve diferenciar categoria da arma e categoria das balas ao aplicar munição dum-dum', () => {
      // Base rifle é 19/x3, Categoria II, com Balas longas (base Cat I)
      const stats = calculateWeaponStats(
        { ...baseRifle, ammoType: 'Balas longas', baseAmmoCategory: 'I' },
        ['municao_dumdum']
      );
      assert.strictEqual(stats.finalCritical, '19/x4');
      // A arma continua com sua própria categoria (Cat II)
      assert.strictEqual(stats.finalCategory, 'II');
      assert.strictEqual(stats.weaponCategory, 'II');
      // Apenas a munição sobe de categoria (Cat I + 1 = Cat II)
      assert.strictEqual(stats.ammoCategory, 'II');
      assert.ok(stats.ammoName.includes('Dum Dum'));
    });

    it('deve diferenciar modificações na arma e nas balas simultaneamente', () => {
      // Fuzil Cat II com Alongada (+1 na arma) e Explosiva (+1 na munição Balas longas)
      const stats = calculateWeaponStats(
        { ...baseRifle, ammoType: 'Balas longas', baseAmmoCategory: 'I' },
        ['alongada', 'municao_explosiva']
      );
      // Categoria da arma sobe de II para III (devido a Alongada)
      assert.strictEqual(stats.finalCategory, 'III');
      assert.strictEqual(stats.weaponCategory, 'III');
      // Categoria das balas sobe de I para II (devido a Explosiva)
      assert.strictEqual(stats.ammoCategory, 'II');
      // Bônus e dano extra aplicados
      assert.strictEqual(stats.attackBonus, 2);
      assert.ok(stats.finalDamage.includes('+ 2d6'));
    });

    it('deve definir categoria de munição como — para armas corpo a corpo', () => {
      const sword = {
        damage: '1d8',
        critical: '19/x2',
        range: 'Corpo a corpo',
        spaces: 1,
        category: 'I',
        damageType: 'Corte',
        weaponType: 'Corpo a corpo' as const,
      };
      const stats = calculateWeaponStats(sword, ['certeira']);
      assert.strictEqual(stats.finalCategory, 'II');
      assert.strictEqual(stats.ammoCategory, '—');
    });

    it('deve aplicar maldição lancinante oficial (+1d8 Sangue) e predadora (duplica margem)', () => {
      // Base rifle é 19/x3 (margem 2). Predadora duplica para margem 4 -> 17/x3
      const stats = calculateWeaponStats(baseRifle, ['maldicao_lancinante', 'maldicao_predadora']);
      assert.strictEqual(stats.finalCritical, '17/x3');
      assert.ok(stats.finalDamage.includes('+ 1d8 Sangue'));
      assert.strictEqual(stats.element, 'Sangue');
      // Alcance Médio sobe para Longo
      assert.strictEqual(stats.finalRange, 'Longo');
    });

    it('deve aceitar tanto ID principal do compêndio quanto ID curto para cálculo de estatísticas', () => {
      // Usando ID canônico da base: 'item__livro_base__mira_laser'
      const statsCanonical = calculateWeaponStats(baseRifle, ['item__livro_base__mira_laser']);
      // Usando ID curto legado: 'mira_laser'
      const statsShort = calculateWeaponStats(baseRifle, ['mira_laser']);

      assert.strictEqual(statsCanonical.finalCritical, '17/x3');
      assert.strictEqual(statsShort.finalCritical, '17/x3');
      assert.strictEqual(statsCanonical.finalCategory, statsShort.finalCategory);
    });

    it('getWeaponModsWithCompendium deve enriquecer modificações com dados dinâmicos da base sem perder mecânica', () => {
      const mockEntities: any[] = [
        {
          id: 'item__livro_base__mira_laser',
          name: 'Mira Laser Customizada',
          description: 'Descrição editada pelo usuário no compêndio',
          bookTitle: 'Livro Base',
          element: 'Nenhum',
        },
      ];

      const enriched = getWeaponModsWithCompendium(mockEntities);
      const laserMod = enriched.find((m) => m.id === 'item__livro_base__mira_laser');

      assert.ok(laserMod);
      assert.strictEqual(laserMod.name, 'Mira Laser Customizada');
      assert.strictEqual(laserMod.description, 'Descrição editada pelo usuário no compêndio');
      // Garante que a lógica mecânica permanece intacta
      assert.strictEqual(laserMod.criticalRangeReduction, 2);
      assert.strictEqual(laserMod.categoryIncrease, 1);
    });

    it('deve listar todas as modificações oficiais disponíveis no compêndio', () => {
      assert.ok(OFFICIAL_WEAPON_MODS.length >= 20);
      const modIds = OFFICIAL_WEAPON_MODS.map((m) => (m as any).shortId || m.id);
      assert.ok(modIds.includes('mira_laser'));
      assert.ok(modIds.includes('alongada'));
      assert.ok(modIds.includes('perigosa'));
      assert.ok(modIds.includes('ferrolho_automatico'));
      assert.ok(modIds.includes('visao_de_calor'));
      assert.ok(modIds.includes('maldicao_lancinante'));
      assert.ok(modIds.includes('maldicao_predadora'));
      assert.ok(modIds.includes('maldicao_energetica'));
      assert.ok(modIds.includes('maldicao_vibrante'));
    });
  });

  describe('Compatibilidade de Modificações e Tipos de Armas (checkModificationCompatibility)', () => {
    it('Pistola (Arma de Fogo) deve aceitar modificações de fogo e rejeitar corpo a corpo', () => {
      const pistolContext = {
        weaponType: 'Fogo' as const,
        baseWeaponName: 'Pistola',
        range: 'Curto',
        ammoType: 'Balas curtas',
      };

      // Aceita modificações de fogo
      assert.strictEqual(checkModificationCompatibility('alongada', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('mira_laser', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('calibre_grosso', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('silenciador', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('municao_dumdum', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('municao_explosiva', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('tatica', pistolContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('discreta', pistolContext).compatible, true);

      // Rejeita modificações de corpo a corpo / disparo
      const certeiraCheck = checkModificationCompatibility('certeira', pistolContext);
      assert.strictEqual(certeiraCheck.compatible, false);
      assert.ok(certeiraCheck.reason?.includes('Corpo a Corpo'));

      const perigosaCheck = checkModificationCompatibility('perigosa', pistolContext);
      assert.strictEqual(perigosaCheck.compatible, false);

      const cruelCheck = checkModificationCompatibility('cruel', pistolContext);
      assert.strictEqual(cruelCheck.compatible, false);

      const empuxoCheck = checkModificationCompatibility('item__livro_base__empuxo', pistolContext);
      assert.strictEqual(empuxoCheck.compatible, false);

      const equilibradaCheck = checkModificationCompatibility('equilibrada', pistolContext);
      assert.strictEqual(equilibradaCheck.compatible, false);
    });

    it('Faca (Arma Corpo a Corpo) deve aceitar melhorias corpo a corpo e rejeitar fogo e munição', () => {
      const knifeContext = {
        weaponType: 'Corpo a corpo' as const,
        baseWeaponName: 'Faca',
        range: 'Curto',
        ammoType: 'Nenhuma',
      };

      // Aceita modificações corpo a corpo
      assert.strictEqual(checkModificationCompatibility('certeira', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('perigosa', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('cruel', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('equilibrada', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('item__livro_base__empuxo', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('tatica', knifeContext).compatible, true);
      assert.strictEqual(checkModificationCompatibility('discreta', knifeContext).compatible, true);

      // Rejeita modificações exclusivas de armas de fogo
      const alongadaCheck = checkModificationCompatibility('alongada', knifeContext);
      assert.strictEqual(alongadaCheck.compatible, false);

      const miraLaserCheck = checkModificationCompatibility('mira_laser', knifeContext);
      assert.strictEqual(miraLaserCheck.compatible, false);

      const silenciadorCheck = checkModificationCompatibility('silenciador', knifeContext);
      assert.strictEqual(silenciadorCheck.compatible, false);

      // Rejeita modificações de munição
      const dumDumCheck = checkModificationCompatibility('municao_dumdum', knifeContext);
      assert.strictEqual(dumDumCheck.compatible, false);
      assert.ok(dumDumCheck.reason?.includes('munição'));
    });

    it('Compensador requer arma automática (inerente ou via Ferrolho Automático)', () => {
      const revolverContext = {
        weaponType: 'Fogo' as const,
        baseWeaponName: 'Revólver',
        range: 'Curto',
        ammoType: 'Balas curtas',
        selectedModIds: [],
      };
      // Revólver comum não é automático -> rejeita Compensador
      assert.strictEqual(checkModificationCompatibility('compensador', revolverContext).compatible, false);

      // Revólver com Ferrolho Automático selecionado -> aceita Compensador
      const revolverWithAutoBolt = {
        ...revolverContext,
        selectedModIds: ['ferrolho_automatico'],
      };
      assert.strictEqual(checkModificationCompatibility('compensador', revolverWithAutoBolt).compatible, true);

      // Fuzil de Assalto é inerentemente automático -> aceita Compensador diretamente
      const assaultRifleContext = {
        weaponType: 'Fogo' as const,
        baseWeaponName: 'Fuzil de assalto',
        range: 'Médio',
        ammoType: 'Balas longas',
        selectedModIds: [],
      };
      assert.strictEqual(checkModificationCompatibility('compensador', assaultRifleContext).compatible, true);

      // Fuzil de Assalto já é automático -> rejeita Ferrolho Automático
      const ferrolhoCheck = checkModificationCompatibility('ferrolho_automatico', assaultRifleContext);
      assert.strictEqual(ferrolhoCheck.compatible, false);
      assert.ok(ferrolhoCheck.reason?.includes('já é inerentemente automática'));
    });

    it('Munições Dum Dum e Explosiva aceitam apenas Balas Curtas e Longas', () => {
      const shotgunContext = {
        weaponType: 'Fogo' as const,
        baseWeaponName: 'Espingarda',
        range: 'Curto',
        ammoType: 'Cartuchos',
      };
      // Espingarda usa Cartuchos -> rejeita Dum Dum e Explosiva
      const dumDumCheck = checkModificationCompatibility('municao_dumdum', shotgunContext);
      assert.strictEqual(dumDumCheck.compatible, false);
      assert.ok(dumDumCheck.reason?.includes('Cartuchos'));

      // Espingarda aceita Munição Perfurante (aceita cartuchos)
      assert.strictEqual(checkModificationCompatibility('municao_perfurante', shotgunContext).compatible, true);

      // Arco usa Flechas -> rejeita Dum Dum
      const bowContext = {
        weaponType: 'Disparo' as const,
        baseWeaponName: 'Arco',
        range: 'Médio',
        ammoType: 'Flechas',
      };
      assert.strictEqual(checkModificationCompatibility('municao_dumdum', bowContext).compatible, false);
    });

    it('Besta/Balestra aceita Carregador Rápido', () => {
      const crossbowContext = {
        weaponType: 'Disparo' as const,
        baseWeaponName: 'Balestra',
        range: 'Médio',
        ammoType: 'Flechas',
      };
      assert.strictEqual(checkModificationCompatibility('carregador_rapido', crossbowContext).compatible, true);

      const swordContext = {
        weaponType: 'Corpo a corpo' as const,
        baseWeaponName: 'Espada',
        range: 'Corpo a corpo',
        ammoType: 'Nenhuma',
      };
      assert.strictEqual(checkModificationCompatibility('carregador_rapido', swordContext).compatible, false);
    });

    it('sanitizeWeaponModifications deve remover modificações incompatíveis ao mudar de arma', () => {
      // Modificações de um Fuzil: Alongada, Mira Laser, Dum Dum, Tática
      const previousMods = ['alongada', 'mira_laser', 'municao_dumdum', 'tatica'];

      // Mudou para Faca (Corpo a corpo)
      const knifeContext = {
        weaponType: 'Corpo a corpo' as const,
        baseWeaponName: 'Faca',
        range: 'Curto',
        ammoType: 'Nenhuma',
      };

      const { sanitizedModIds, removedMods } = sanitizeWeaponModifications(previousMods, knifeContext);

      // Tática é universal e permanece; Alongada, Mira Laser e Dum Dum são removidas
      assert.deepStrictEqual(sanitizedModIds, ['tatica']);
      assert.strictEqual(removedMods.length, 3);
      const removedNames = removedMods.map((m) => m.shortId || m.id);
      assert.ok(removedNames.includes('alongada'));
      assert.ok(removedNames.includes('mira_laser'));
      assert.ok(removedNames.includes('municao_dumdum'));
    });
  });

  describe('Unificação Armaria <-> Agentes', () => {
    const baseEntity: CompendiumEntity = {
      id: 'weapon__livro_base__fuzil_assalto',
      name: 'Fuzil de assalto',
      category: 'weapon',
      subCategory: 'Armas de Fogo • Duas Mãos • Tática',
      bookId: 'livro_base',
      bookTitle: 'Livro Base',
      pageNumber: 59,
      element: 'Nenhum',
      tags: ['arma', 'fogo'],
      summary: 'Fuzil automático de médio alcance.',
      description: 'Arma tática padrão.',
      damage: '2d10',
      critical: '19/x3',
      range: 'Médio',
      spaces: '2',
      itemCategory: 'II',
      damageType: 'Balístico',
      proficiency: 'Tática',
      handedness: 'Duas Mãos',
    };

    const dummyChar: CharacterSheet = {
      id: 'char_arthur',
      name: 'Arthur Cervero',
      player: 'Guaxinim',
      rank: 'Operador',
      affinity: 'Nenhum',
      trackId: '',
      classId: 'Especialista',
      originId: 'Policial',
      nex: 25,
      pvCurrent: 30,
      pvMax: 30,
      peCurrent: 12,
      peMax: 12,
      sanCurrent: 20,
      sanMax: 20,
      defenseBonus: 0,
      attributes: { AGI: 3, FOR: 1, INT: 2, PRE: 2, VIG: 2 },
      skills: {},
      attacks: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: '2026-10-25T01:00:00.000Z',
    };

    it('deve converter entidade do compêndio em CustomWeapon completa', () => {
      const cw = buildCustomWeaponFromCompendiumEntity(baseEntity);
      assert.strictEqual(cw.name, 'Fuzil de assalto');
      assert.strictEqual(cw.baseWeaponId, baseEntity.id);
      assert.strictEqual(cw.weaponType, 'Fogo');
      assert.strictEqual(cw.proficiency, 'Tática');
      assert.strictEqual(cw.finalDamage, '2d10');
      assert.strictEqual(cw.finalCritical, '19/x3');
    });

    it('deve clonar arma usando o nome do agente naquele momento como sufixo', () => {
      const original = buildCustomWeaponFromCompendiumEntity(baseEntity);
      const clone = cloneCustomWeaponForAgent(original, 'Arthur Cervero');
      assert.notStrictEqual(clone.id, original.id);
      assert.strictEqual(clone.name, 'Fuzil de assalto (Arthur Cervero)');
      assert.strictEqual(clone.baseDamage, original.baseDamage);
    });

    it('deve sincronizar edições na arma da Armaria para ataques e inventário vinculados no agente', () => {
      const weapon = buildCustomWeaponFromCompendiumEntity(baseEntity);
      const atk = buildAttackFromCustomWeapon(weapon, { linkMode: 'shared' });
      const { weaponItem, ammoItem } = buildInventoryItemsFromCustomWeapon(weapon, {
        attackId: atk.id,
        includeAmmo: true,
      });

      const charWithWeapon: CharacterSheet = {
        ...dummyChar,
        attacks: [atk],
        inventory: ammoItem ? [weaponItem, ammoItem] : [weaponItem],
      };

      const editedWeapon: CustomWeapon = {
        ...weapon,
        name: 'Fuzil de Assalto Silenciado',
        finalDamage: '2d10+2',
        finalCritical: '18/x3',
        finalCategory: 'III',
        attackBonus: 2,
      };

      const { updated, changed } = syncCharacterWithCustomWeapon(charWithWeapon, editedWeapon);
      assert.strictEqual(changed, true);
      assert.strictEqual(updated.attacks?.[0].name, 'Fuzil de Assalto Silenciado');
      assert.strictEqual(updated.attacks?.[0].damage, '2d10+2');
      assert.strictEqual(updated.attacks?.[0].critical, '18/x3');
      assert.strictEqual(updated.attacks?.[0].test, 'Pontaria +2');
      assert.strictEqual(updated.inventory?.[0].name, 'Fuzil de Assalto Silenciado');
      assert.strictEqual(updated.inventory?.[0].category, 'III');
    });

    it('deve migrar ataques legados sem customWeaponId para a Armaria preservando tombstones deletados', () => {
      const legacyChar: CharacterSheet = {
        ...dummyChar,
        attacks: [
          {
            id: 'atk_legacy_1',
            name: 'Fuzil de assalto',
            test: 'Pontaria',
            damage: '2d10',
            critical: '19/x3',
            range: 'Médio',
            special: 'Balístico',
          },
          {
            id: 'atk_deleted_ref',
            name: 'Pistola Removida',
            test: 'Pontaria',
            damage: '1d12',
            critical: '18/x2',
            range: 'Curto',
            special: 'Balístico',
            customWeaponId: 'wpn_deleted_tombstone',
          },
        ],
      };

      const res = migrateCharacterLegacyAttacksToArmory(
        [legacyChar],
        [],
        [baseEntity],
        ['wpn_deleted_tombstone']
      );

      assert.strictEqual(res.changed, true);
      assert.strictEqual(res.customWeapons.length, 1);
      assert.strictEqual(res.customWeapons[0].name, 'Fuzil de assalto');
      assert.strictEqual(
        res.customWeapons.some((w) => w.id === 'wpn_deleted_tombstone'),
        false
      );
      assert.strictEqual(res.characters[0].attacks?.[0].customWeaponId, res.customWeapons[0].id);
      assert.strictEqual(res.characters[0].attacks?.length, 2);
    });

    it('Soqueira do compêndio deve suportar modificações e maldições corpo a corpo na Armaria e bloquear fogo/munição', () => {
      const { loadMergedCompendiumForTests } = require('./packTestHelper');
      const seedRaw = loadMergedCompendiumForTests();
      const soqueiraEnt = (seedRaw.entities as CompendiumEntity[]).find(
        (e) => e.id === 'item__livro_base__soqueira'
      );
      assert.ok(soqueiraEnt, 'Soqueira deve existir no seed');
      assert.strictEqual(soqueiraEnt.damage, '1d3+1');
      assert.strictEqual(soqueiraEnt.range, 'Corpo a corpo');

      const cw = buildCustomWeaponFromCompendiumEntity(soqueiraEnt, {
        modifications: ['cruel', 'perigosa', 'maldicao_lancinante'],
      });
      assert.strictEqual(cw.weaponType, 'Corpo a corpo');
      assert.strictEqual(cw.proficiency, 'Simples');
      assert.strictEqual(cw.handedness, 'Leve');
      assert.ok(cw.finalDamage.startsWith('1d3+3'));
      assert.ok(cw.finalDamage.includes('1d8 Sangue'));
      assert.strictEqual(cw.finalCritical, '18/x2');
      assert.ok(cw.specialRules.includes('ataques desarmados'));

      const ctx = {
        weaponType: cw.weaponType,
        baseWeaponName: cw.baseWeaponName,
        range: cw.baseRange,
        ammoType: cw.ammoType || 'Nenhuma',
      };
      assert.strictEqual(checkModificationCompatibility('certeira', ctx).compatible, true);
      assert.strictEqual(checkModificationCompatibility('mira_laser', ctx).compatible, false);
      assert.strictEqual(checkModificationCompatibility('municao_dumdum', ctx).compatible, false);
    });

    it('deve preservar tags de redução de categoria, isenção de patente, quantidade e linkedParanormalPowerId ao sincronizar arma no inventário', () => {
      const cw: CustomWeapon = {
        id: 'cw_preserve_1',
        name: 'Katana Favorita',
        baseWeaponName: 'Katana',
        weaponType: 'Corpo a corpo',
        proficiency: 'Tática',
        handedness: 'Uma Mão',
        baseDamage: '1d10',
        baseCritical: '19/x2',
        baseRange: 'Corpo a corpo',
        baseDamageType: 'C',
        baseSpaces: 1,
        baseCategory: 'I',
        modifications: ['certeira'],
        finalDamage: '1d10',
        finalCritical: '19/x2',
        finalRange: 'Corpo a corpo',
        finalSpaces: 1,
        finalCategory: 'II',
        attackBonus: 2,
        damageBonus: 0,
        element: 'Nenhum',
        specialRules: '',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const existingWeaponItem = {
        id: 'inv_wpn_preserve',
        name: 'Katana Favorita',
        category: 'I' as const,
        spaces: 1,
        quantity: 2,
        categoryReductionTag: 'aniquilador_favorita' as const,
        isPatentExempt: true,
        linkedParanormalPowerId: 'power_test_link',
      };

      const res = buildInventoryItemsFromCustomWeapon(cw, {
        existingWeaponItem,
      });
      assert.strictEqual(res.weaponItem.quantity, 2);
      assert.strictEqual(res.weaponItem.categoryReductionTag, 'aniquilador_favorita');
      assert.strictEqual(res.weaponItem.isPatentExempt, true);
      assert.strictEqual(res.weaponItem.linkedParanormalPowerId, 'power_test_link');
    });

    it('deve permitir margem de ameaça mínima até 1 sem limitar artificialmente em 10 ou 12', () => {
      assert.deepStrictEqual(parseCritical('5/x2'), { threat: 5, mult: 2 });
      assert.deepStrictEqual(parseCritical('1/x3'), { threat: 1, mult: 3 });

      const stats = calculateWeaponStats(
        {
          damage: '1d8',
          critical: '11/x2',
          range: 'Corpo a corpo',
          spaces: 1,
          category: 'I',
          damageType: 'C',
          weaponType: 'Corpo a corpo',
        },
        ['perigosa']
      );
      assert.strictEqual(stats.finalCritical, '9/x2');
    });

    it('syncCharacterWithCustomWeapon deve sincronizar item de inventário legado via linkedAttackId e ataque shared com sourceWeaponId', () => {
      const weapon: CustomWeapon = {
        id: 'cw_sync_lote11',
        name: 'Fuzil Modificado',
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
        ammoName: 'Balas longas',
        ammoCategory: 'I',
        modifications: ['alongada', 'maldicao_lancinante'],
        finalDamage: '2d10 + 1d8 Sangue',
        finalCritical: '19/x3',
        finalRange: 'Médio',
        finalSpaces: 2,
        finalCategory: 'IV (+1)',
        attackBonus: 2,
        damageBonus: 0,
        element: 'Sangue',
        specialRules: '',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const charSheet = {
        id: 'agent_sync_1',
        name: 'Veríssimo',
        player: 'Mestre',
        nex: 50,
        rank: 'Agente Especial' as const,
        originId: '',
        classId: 'Combatente',
        trackId: '',
        affinity: 'Nenhum' as const,
        attributes: { AGI: 3, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
        pvCurrent: 50,
        pvMax: 50,
        peCurrent: 20,
        peMax: 20,
        sanCurrent: 30,
        sanMax: 30,
        defenseBonus: 0,
        skills: {},
        entityIds: [],
        notes: '',
        updatedAt: '2026-01-01T00:00:00.000Z',
        attacks: [
          {
            id: 'atk_legacy_shared',
            name: 'Fuzil Antigo',
            test: 'Pontaria',
            damage: '2d10',
            critical: '19/x3',
            range: 'Médio',
            special: 'Balístico',
            sourceWeaponId: 'cw_sync_lote11',
            linkMode: 'shared' as const,
          },
        ],
        inventory: [
          {
            id: 'inv_legacy_no_cwid',
            name: 'Fuzil Antigo',
            category: 'II' as const,
            spaces: 2,
            itemType: 'geral' as const,
            linkedAttackId: 'atk_legacy_shared',
          },
        ],
      };

      const synced = syncCharacterWithCustomWeapon(charSheet as CharacterSheet, weapon);
      assert.strictEqual(synced.changed, true);
      assert.strictEqual(synced.updated.attacks?.[0].name, 'Fuzil Modificado');
      assert.strictEqual(synced.updated.attacks?.[0].customWeaponId, 'cw_sync_lote11');
      assert.strictEqual(synced.updated.inventory?.[0].name, 'Fuzil Modificado');
      assert.strictEqual(synced.updated.inventory?.[0].customWeaponId, 'cw_sync_lote11');
      assert.strictEqual(synced.updated.inventory?.[0].category, 'IV');
    });
  });
});
