import './setup';
import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import LevelUpModal from '../src/components/LevelUpModal';
import {
  renderWithProviders,
  cleanup,
  fireClick,
} from './frontendTestUtils';
import { defaultRepository } from '../src/repositories/OfflineDataRepository';
import {
  CharacterSheet,
  CompendiumEntity,
} from '../src/types/compendium';

describe('LevelUpModal - Exibição Completa de Habilidades Desbloqueadas e Aprimoramentos', () => {
  let allTracks: CompendiumEntity[] = [];
  let allPowers: CompendiumEntity[] = [];
  let allRituals: CompendiumEntity[] = [];
  let combatenteClass: CompendiumEntity | undefined;
  let especialistaClass: CompendiumEntity | undefined;
  let aniquiladorTrack: CompendiumEntity | undefined;

  beforeEach(async () => {
    await cleanup();
    await defaultRepository.initialize();
    const all = await defaultRepository.getAllEntities();
    allTracks = all.filter((e) => e.category === 'track');
    allPowers = all.filter((e) => e.category === 'power');
    allRituals = all.filter((e) => e.category === 'ritual');
    combatenteClass = all.find((e) => e.category === 'class' && e.name === 'Combatente');
    especialistaClass = all.find((e) => e.category === 'class' && e.name === 'Especialista');
    aniquiladorTrack = allTracks.find((t) => t.name.includes('Aniquilador'));
  });

  afterEach(async () => {
    await cleanup();
  });

  test('no NEX 40%, deve exibir card com título e descrição da Habilidade de Trilha (ex: Técnica Secreta)', async () => {
    assert.ok(aniquiladorTrack, 'Trilha Aniquilador deve existir no compêndio');

    const sampleChar: CharacterSheet = {
      id: 'char_40',
      name: 'Arthur Guerreiro',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack.id,
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 35, // Subindo para 40%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      sanCurrent: 20,
      sanMax: 20,
      peCurrent: 15,
      peMax: 15,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Deve exibir o cabeçalho do marco
    assert.ok(getByText(/NEX 40%: Habilidade de Trilha/i));

    // Deve exibir a seção de habilidade de trilha desbloqueada com título e descrição
    assert.ok(getByText(/Habilidade de Trilha Desbloqueada \(NEX 40%\)/i));
    assert.ok(getByText('Técnica Secreta'));
    assert.ok(queryByText(/A categoria da arma favorita passa a ser reduzida em II/i));
  });

  test('no NEX 40% para Especialista, deve exibir a Habilidade de Trilha E o Aprimoramento de Classe (Engenhosidade)', async () => {
    const atiradorTrack = allTracks.find((t) => t.name.includes('Atirador de Elite'));
    assert.ok(atiradorTrack, 'Trilha Atirador de Elite deve existir');

    const sampleEsp: CharacterSheet = {
      id: 'char_esp_40',
      name: 'Kaiser Especialista',
      player: 'Pedro',
      originId: 'origin__livro_base__teorico_da_conspiracao',
      classId: especialistaClass?.id || 'class__livro_base__especialista',
      trackId: atiradorTrack.id,
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 35, // Subindo para 40%
      attributes: { AGI: 3, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
      pvCurrent: 28,
      pvMax: 28,
      sanCurrent: 30,
      sanMax: 30,
      peCurrent: 25,
      peMax: 25,
      defenseBonus: 13,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleEsp}
        classEntity={especialistaClass}
        trackEntity={atiradorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Deve exibir Habilidade de Trilha
    assert.ok(getByText(/Habilidade de Trilha Desbloqueada \(NEX 40%\)/i));
    assert.ok(getByText('Disparo Letal'));

    // Deve exibir Aprimoramento de Classe com Engenhosidade (Veterano)
    assert.ok(getByText(/Aprimoramento de Classe \(NEX 40%\)/i));
    assert.ok(getByText('Engenhosidade (Veterano)'));
  });

  test('no NEX 25% para Combatente, deve exibir Aprimoramento de Classe com Ataque Especial (3 PE / +10)', async () => {
    const sampleChar25: CharacterSheet = {
      id: 'char_25',
      name: 'Joui Combatente',
      player: 'Pedro',
      originId: 'origin__livro_base__atleta',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Recruta',
      affinity: 'Nenhum',
      nex: 20, // Subindo para 25%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 30,
      pvMax: 30,
      sanCurrent: 18,
      sanMax: 18,
      peCurrent: 12,
      peMax: 12,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar25}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    assert.ok(getByText(/Aprimoramento de Classe \(NEX 25%\)/i));
    assert.ok(getByText('Ataque Especial (3 PE / +10)'));
    assert.ok(queryByText(/pode gastar 3 PE para receber \+10 no teste ou dano/i));
  });

  test('no NEX 65%, deve exibir a terceira Habilidade de Trilha (ex: Técnica Sublime)', async () => {
    const sampleChar65: CharacterSheet = {
      id: 'char_65',
      name: 'Arthur Guerreiro',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Agente Especial',
      affinity: 'Nenhum',
      nex: 60, // Subindo para 65%
      attributes: { AGI: 2, FOR: 4, INT: 1, PRE: 1, VIG: 3 },
      pvCurrent: 60,
      pvMax: 60,
      sanCurrent: 30,
      sanMax: 30,
      peCurrent: 25,
      peMax: 25,
      defenseBonus: 13,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar65}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    assert.ok(getByText(/Habilidade de Trilha Desbloqueada \(NEX 65%\)/i));
    assert.ok(getByText('Técnica Sublime'));
    assert.ok(queryByText(/Técnica Secreta/i) || queryByText(/Letal/i));
  });

  test('no NEX 45%, deve exibir abas de filtro separando Poderes de Classe e Poderes Paranormais', async () => {
    const sampleChar45: CharacterSheet = {
      id: 'char_45',
      name: 'Agente Balu',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 40, // Subindo para 45%
      attributes: { AGI: 2, FOR: 4, INT: 1, PRE: 1, VIG: 3 },
      pvCurrent: 45,
      pvMax: 45,
      sanCurrent: 24,
      sanMax: 24,
      peCurrent: 18,
      peMax: 18,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar45}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Deve exibir o título de escolha de poder
    assert.ok(getByText(/Escolha 1 Poder de Classe ou Paranormal/i));

    // Deve exibir as abas de categoria separadas
    assert.ok(getByText(/Poderes de Classe/i));
    assert.ok(getByText(/Poderes Paranormais/i));

    // Deve exibir o checkbox para não aumentar NEX
    assert.ok(getByText(/Não aumentar NEX/i));
  });

  test('com transcendEvery5Nex ativado no perfil do usuário, deve permitir escolher poder no NEX 40%', async () => {
    const sampleChar40: CharacterSheet = {
      id: 'char_40_transcend',
      name: 'Agente K',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 35, // Subindo para 40%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      sanCurrent: 20,
      sanMax: 20,
      peCurrent: 15,
      peMax: 15,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar40}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        userProfile={{
          id: 'test_u',
          playerName: 'Pedro',
          cloudSyncEnabled: false,
          updatedAt: new Date().toISOString(),
          transcendEvery5Nex: true,
        }}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Mesmo em NEX 40%, deve exibir a seção de Transcender
    assert.ok(getByText(/Transcender: Escolha 1 Poder Paranormal \(Opcional\)/i));
    assert.ok(getByText(/Regra de Transcender: apenas Poderes Paranormais disponíveis/i));

    // Exigência: NÃO PODE ser poder de classe nessa situação
    assert.strictEqual(queryByText(/^Poderes de Classe \(/), null, 'Não deve exibir aba nem opção de Poderes de Classe no marco opcional de 40%');
  });

  test('no NEX 45% com transcendEvery5Nex ATIVADO, deve exibir Poder de Classe E Transcender SEPARADAMENTE', async () => {
    const sampleChar45: CharacterSheet = {
      id: 'char_45_both',
      name: 'Arthur Guerreiro',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 40, // Subindo para 45%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 40,
      pvMax: 40,
      sanCurrent: 25,
      sanMax: 25,
      peCurrent: 20,
      peMax: 20,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar45}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        userProfile={{
          id: 'test_u',
          playerName: 'Pedro',
          cloudSyncEnabled: false,
          updatedAt: new Date().toISOString(),
          transcendEvery5Nex: true,
        }}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Deve exibir o card de Poder de Classe oficial
    assert.ok(getByText(/Escolha 1 Poder de Classe \(NEX 45%\)/i));

    // Deve exibir também o card SEPARADO de Transcender
    assert.ok(getByText(/Transcender: Escolha 1 Poder Paranormal \(Opcional\)/i));
    assert.ok(getByText(/Regra de Transcender: Escolha separada de Poder Paranormal/i));
  });

  test('Regra Canônica: no NEX 40% sem a regra caseira, NÃO deve exibir opção de Transcender e concede ganho normal de SAN', async () => {
    const sampleChar40Canon: CharacterSheet = {
      id: 'char_40_canon',
      name: 'Arthur Guerreiro',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 35, // Subindo para 40%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      sanCurrent: 20,
      sanMax: 20,
      peCurrent: 15,
      peMax: 15,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      transcendEvery5Nex: false,
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar40Canon}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        userProfile={{
          id: 'test_u_canon',
          playerName: 'Pedro',
          cloudSyncEnabled: false,
          updatedAt: new Date().toISOString(),
          transcendEvery5Nex: false,
        }}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Não deve exibir opção de Transcender em patamar não-oficial de poder
    assert.strictEqual(queryByText(/Transcender: Escolha 1 Poder Paranormal/i), null);

    // Deve exibir ganho normal de Sanidade (+3 SAN para Combatente)
    assert.ok(getByText(/\+3 SAN/i));
    assert.ok(getByText(/\+3 base/i));
  });

  test('Regra Caseira: no NEX 40% com a regra ativa, ganha SAN normal se não marcar Transcender; zera SAN (+0) ao selecionar poder', async () => {
    const sampleChar40Homebrew: CharacterSheet = {
      id: 'char_40_homebrew',
      name: 'Arthur Guerreiro',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 35, // Subindo para 40%
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      sanCurrent: 20,
      sanMax: 20,
      peCurrent: 15,
      peMax: 15,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      transcendEvery5Nex: true,
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText, getByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar40Homebrew}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        userProfile={{
          id: 'test_u_hb',
          playerName: 'Pedro',
          cloudSyncEnabled: false,
          updatedAt: new Date().toISOString(),
          transcendEvery5Nex: true,
        }}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    // Deve exibir o card de Transcender opcional
    assert.ok(getByText(/Transcender: Escolha 1 Poder Paranormal \(Opcional\)/i));
    assert.ok(getByText(/Desejo Transcender neste avanço/i));

    // Inicialmente, sem marcar Transcender: lista fica oculta e ganho normal de Sanidade mantido (+3 SAN)
    assert.ok(getByText(/\+3 SAN/i));

    // Marca o checkbox de Transcender para expandir os poderes paranormais
    await fireClick(getByTestId('levelup-transcend-checkbox'));

    // Encontra o primeiro poder paranormal e clica nele
    const firstParaPower = allPowers.find((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      return sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
    });
    assert.ok(firstParaPower, 'Deve encontrar ao menos um poder paranormal');

    const cardPara = getByTestId(`levelup-para-power-${firstParaPower.id}`);
    assert.ok(cardPara, 'Card do poder paranormal deve estar renderizado');
    await fireClick(cardPara);

    // Após selecionar poder paranormal: Sanidade fica +0 SAN
    assert.ok(getByText(/\+0 SAN/i));
    assert.ok(getByText(/Transcendeu \(sem ganho SAN\)/i));
  });

  test('Ocultista em NEX comum (15%): exibe seção obrigatória de 1 novo ritual e marca rituais já conhecidos', async () => {
    const all = await defaultRepository.getAllEntities();
    const ocultistaClass = all.find((e) => e.category === 'class' && e.name === 'Ocultista');
    assert.ok(ocultistaClass, 'Classe Ocultista deve existir');

    const circle1Rituals = allRituals.filter((r) => (r.circle || 1) === 1);
    assert.ok(circle1Rituals.length >= 2, 'Deve haver ao menos 2 rituais de 1º círculo');
    const knownRitual = circle1Rituals[0];
    const newRitual = circle1Rituals[1];

    let appliedSheet: CharacterSheet | null = null;
    const sampleOcultista10: CharacterSheet = {
      id: 'char_oc_15',
      name: 'Dante Ocultista',
      player: 'Pedro',
      originId: 'origin__livro_base__ocultista_arrependido',
      classId: ocultistaClass.id,
      trackId: '',
      rank: 'Recruta',
      affinity: 'Nenhum',
      nex: 10, // Subindo para 15%
      attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 3, VIG: 1 },
      pvCurrent: 15,
      pvMax: 15,
      peCurrent: 14,
      peMax: 14,
      sanCurrent: 25,
      sanMax: 25,
      defenseBonus: 11,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [knownRitual.id],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, getByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleOcultista10}
        classEntity={ocultistaClass}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={(updated) => {
          appliedSheet = updated;
        }}
      />
    );

    assert.ok(getByText(/Aprender Novo Ritual \(Até 1º Círculo\) • 0\/1/i));
    assert.ok(getByTestId(`levelup-ritual-known-${knownRitual.id}`));
    assert.ok(getByText('Já conhecido'));

    // Tentar clicar no ritual já conhecido não deve selecioná-lo
    await fireClick(getByTestId(`levelup-ritual-${knownRitual.id}`));
    assert.ok(getByText(/Aprender Novo Ritual \(Até 1º Círculo\) • 0\/1/i));

    // Selecionar o novo ritual e confirmar
    await fireClick(getByTestId(`levelup-ritual-${newRitual.id}`));
    assert.ok(getByText(/Aprender Novo Ritual \(Até 1º Círculo\) • 1\/1/i));

    await fireClick(getByTestId('levelup-confirm-btn'));
    assert.ok(appliedSheet, 'Deve chamar onApplyLevelUp');
    const saved = appliedSheet as CharacterSheet;
    assert.strictEqual(saved.nex, 15);
    assert.ok(saved.entityIds.includes(knownRitual.id));
    assert.ok(saved.entityIds.includes(newRitual.id));
  });

  test('Ocultista Graduado em NEX 25%: exige/permite aprender 2 novos rituais (Escolhido pelo Outro Lado + Saber Ampliado)', async () => {
    const all = await defaultRepository.getAllEntities();
    const ocultistaClass = all.find((e) => e.category === 'class' && e.name === 'Ocultista');
    const graduadoTrack = allTracks.find((t) => t.name.toLowerCase().includes('graduado'));
    assert.ok(ocultistaClass && graduadoTrack, 'Classe Ocultista e trilha Graduado devem existir');

    const eligibleRituals = allRituals.filter((r) => (r.circle || 1) <= 2);
    assert.ok(eligibleRituals.length >= 2, 'Deve haver ao menos 2 rituais até 2º círculo');
    const rit1 = eligibleRituals[0];
    const rit2 = eligibleRituals[1];

    let appliedSheet: CharacterSheet | null = null;
    const sampleGraduado20: CharacterSheet = {
      id: 'char_grad_25',
      name: 'Erin Graduada',
      player: 'Pedro',
      originId: 'origin__livro_base__academico',
      classId: ocultistaClass.id,
      trackId: graduadoTrack.id,
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 20, // Subindo para 25%
      attributes: { AGI: 1, FOR: 1, INT: 4, PRE: 3, VIG: 1 },
      pvCurrent: 22,
      pvMax: 22,
      peCurrent: 28,
      peMax: 28,
      sanCurrent: 35,
      sanMax: 35,
      defenseBonus: 11,
      skills: {},
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, getByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleGraduado20}
        classEntity={ocultistaClass}
        trackEntity={graduadoTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={(updated) => {
          appliedSheet = updated;
        }}
      />
    );

    assert.ok(
      getByText(/Aprender 2 Novos Rituais — Escolhido pelo Outro Lado \+ Saber Ampliado \(Até 2º Círculo\) • 0\/2/i)
    );

    await fireClick(getByTestId(`levelup-ritual-${rit1.id}`));
    await fireClick(getByTestId(`levelup-ritual-${rit2.id}`));
    assert.ok(
      getByText(/Aprender 2 Novos Rituais — Escolhido pelo Outro Lado \+ Saber Ampliado \(Até 2º Círculo\) • 2\/2/i)
    );

    await fireClick(getByTestId('levelup-confirm-btn'));
    assert.ok(appliedSheet);
    const saved = appliedSheet as CharacterSheet;
    assert.strictEqual(saved.nex, 25);
    assert.ok(saved.entityIds.includes(rit1.id));
    assert.ok(saved.entityIds.includes(rit2.id));
  });

  test('Sobrevivente Estágio 1 -> 2: exibe apenas trilhas de Sobrevivente, soma +2 PV/+1 PE/+2 SAN (+4 PV Durão) e mantém NEX 0%', async () => {
    const all = await defaultRepository.getAllEntities();
    const sobreviventeClass = all.find(
      (e) => e.category === 'class' && e.name === 'Sobrevivente'
    );
    const duraoTrack = allTracks.find((t) => t.id.includes('durao'));
    assert.ok(sobreviventeClass && duraoTrack, 'Classe Sobrevivente e trilha Durão devem existir');

    let appliedSheet: CharacterSheet | null = null;
    const sampleSurvivor: CharacterSheet = {
      id: 'char_surv_1',
      name: 'Lucas Sobrevivente',
      player: 'Pedro',
      originId: 'origin__livro_base__trabalhador_rural',
      classId: sobreviventeClass.id,
      trackId: '',
      rank: 'Civil',
      affinity: 'Nenhum',
      nex: 0,
      survivorStage: 1,
      attributes: { AGI: 1, FOR: 2, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 10,
      pvMax: 10,
      peCurrent: 3,
      peMax: 3,
      sanCurrent: 8,
      sanMax: 8,
      peRound: 1,
      dtRituals: 12,
      defenseBonus: 11,
      skills: {},
      attacks: [],
      abilities: [
        {
          id: 'ab_empenho',
          name: 'Empenho (1º Estágio)',
          cost: '1 PE',
          originPage: 'Sobrevivendo ao Horror p. 31',
          description: 'Gaste 1 PE para receber +2 em um teste de perícia.',
          type: 'habilidade',
        },
      ],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, queryByText, getByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleSurvivor}
        classEntity={sobreviventeClass}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={(updated) => {
          appliedSheet = updated;
        }}
      />
    );

    assert.ok(getByText(/Estágio 1 ➔ Estágio 2/i));
    assert.ok(getByText(/NEX 0% Mantido/i));

    // Deve exibir as 3 trilhas de Sobrevivente e NÃO exibir trilhas de outras classes
    assert.ok(getByText(/Durão \(Sobrevivente\)/i));
    assert.ok(getByText(/Esperto \(Sobrevivente\)/i));
    assert.ok(getByText(/Esotérico \(Sobrevivente\)/i));
    assert.strictEqual(queryByText(/Aniquilador/i), null);

    // Seleciona Durão -> +2 base + 4 Durão = +6 PV, +1 PE, +2 SAN
    await fireClick(getByTestId(`levelup-track-card-${duraoTrack.id}`));
    assert.ok(getByText(/\+6 PV/i));
    assert.ok(getByText(/\+1 PE/i));
    assert.ok(getByText(/\+2 SAN/i));

    await fireClick(getByTestId('levelup-confirm-btn'));
    assert.ok(appliedSheet);
    const saved = appliedSheet as CharacterSheet;
    assert.strictEqual(saved.nex, 0);
    assert.strictEqual(saved.survivorStage, 2);
    assert.strictEqual(saved.trackId, duraoTrack.id);
    assert.strictEqual(saved.pvMax, 16);
    assert.strictEqual(saved.peMax, 4);
    assert.strictEqual(saved.sanMax, 10);
    assert.ok(saved.abilities?.some((ab) => ab.name.includes('Durão')));
  });

  test('Sobrevivente Treinamento Especial -> Ocultista (NEX 5%): promove para Recruta, soma +2 PE/+8 SAN, aplica Ocultismo+Vontade+2 perícias, 3 rituais e preserva Empenho', async () => {
    const all = await defaultRepository.getAllEntities();
    const sobreviventeClass = all.find(
      (e) => e.category === 'class' && e.name === 'Sobrevivente'
    );
    assert.ok(sobreviventeClass, 'Classe Sobrevivente deve existir');

    const circle1Rituals = allRituals.filter((r) => (r.circle || 1) === 1);
    assert.ok(circle1Rituals.length >= 3, 'Deve haver ao menos 3 rituais de 1º círculo');
    const [r1, r2, r3] = circle1Rituals;

    let appliedSheet: CharacterSheet | null = null;
    const sampleSurvivorStage4: CharacterSheet = {
      id: 'char_surv_special',
      name: 'Clara Sobrevivente',
      player: 'Pedro',
      originId: 'origin__livro_base__academico',
      classId: sobreviventeClass.id,
      trackId: '',
      rank: 'Civil',
      affinity: 'Nenhum',
      nex: 0,
      survivorStage: 4,
      attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
      pvCurrent: 15,
      pvMax: 15,
      peCurrent: 7,
      peMax: 7,
      sanCurrent: 14,
      sanMax: 14,
      peRound: 1,
      dtRituals: 13,
      defenseBonus: 11,
      skills: {
        Investigação: { degree: 5, bonus: 0 },
      },
      attacks: [],
      abilities: [
        {
          id: 'ab_empenho',
          name: 'Empenho (1º Estágio)',
          cost: '1 PE',
          originPage: 'Sobrevivendo ao Horror p. 31',
          description: 'Gaste 1 PE para receber +2 em um teste de perícia.',
          type: 'habilidade',
        },
      ],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, getByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleSurvivorStage4}
        classEntity={sobreviventeClass}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={(updated) => {
          appliedSheet = updated;
        }}
      />
    );

    // Alterna para aba Treinamento Especial (NEX 5%)
    await fireClick(getByTestId('levelup-survivor-tab-special'));
    // Escolhe Ocultista
    await fireClick(getByTestId('levelup-special-class-ocultista'));

    assert.ok(getByText(/\+0 PV/i));
    assert.ok(getByText(/\+2 PE/i));
    assert.ok(getByText(/\+8 SAN/i));

    // Escolhe 2 perícias livres
    await fireClick(getByTestId('levelup-special-free-skill-Percepção'));
    await fireClick(getByTestId('levelup-special-free-skill-Diplomacia'));

    // Escolhe 3 rituais de 1º círculo
    await fireClick(getByTestId(`levelup-ritual-${r1.id}`));
    await fireClick(getByTestId(`levelup-ritual-${r2.id}`));
    await fireClick(getByTestId(`levelup-ritual-${r3.id}`));

    await fireClick(getByTestId('levelup-confirm-btn'));
    assert.ok(appliedSheet);
    const saved = appliedSheet as CharacterSheet;
    assert.strictEqual(saved.classId, 'class__livro_base__ocultista');
    assert.strictEqual(saved.nex, 5);
    assert.strictEqual(saved.survivorStage, undefined);
    assert.strictEqual(saved.rank, 'Recruta');
    assert.strictEqual(saved.pvMax, 15);
    assert.strictEqual(saved.peMax, 9);
    assert.strictEqual(saved.sanMax, 22);
    assert.strictEqual(saved.skills?.Ocultismo?.degree, 5);
    assert.strictEqual(saved.skills?.Vontade?.degree, 5);
    assert.strictEqual(saved.skills?.Percepção?.degree, 5);
    assert.strictEqual(saved.skills?.Diplomacia?.degree, 5);
    assert.ok(saved.entityIds.includes(r1.id));
    assert.ok(saved.entityIds.includes(r2.id));
    assert.ok(saved.entityIds.includes(r3.id));
    assert.ok(saved.abilities?.some((ab) => ab.name.includes('Empenho')));
    assert.ok(saved.abilities?.some((ab) => ab.name.includes('Escolhido pelo Outro Lado')));
  });

  test('SOL-ERR-005: Combatente NEX 30%->35% mantém regra canônica (apenas treinadas), exibe explicação/alerta de cota e tolera skills undefined', async () => {
    const sampleCombatente30: CharacterSheet = {
      id: 'char_30_training',
      name: 'Agente Thiago',
      player: 'Sperotto',
      originId: 'origin__livro_base__atleta',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 30, // Subindo para 35% (Grau de Treinamento: cota 2 + INT 1 = 3)
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 35,
      pvMax: 35,
      sanCurrent: 20,
      sanMax: 20,
      peCurrent: 15,
      peMax: 15,
      defenseBonus: 12,
      skills: {
        Atletismo: { degree: 5, bonus: 0 },
        Luta: { degree: 0, bonus: 0 },
      },
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByText, getByTestId, queryByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleCombatente30}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    assert.ok(getByText(/Grau de Treinamento: Veterano \(\+10\)/i));
    assert.ok(getByText(/Regra canônica \(Livro Base\): Grau de Treinamento promove apenas perícias em que o agente já é Treinado/i));
    assert.ok(getByTestId('levelup-training-shortfall-notice'));
    assert.ok(getByText(/Apenas 1 de 3 perícias elegíveis encontradas na ficha/i));
    assert.ok(getByText(/Confira a aba Perícias da ficha/i));

    // Apenas Atletismo (+5) é elegível; perícias destreinadas (+0) como Luta/Fortitude NÃO podem aparecer
    assert.ok(getByTestId('levelup-training-skill-Atletismo'));
    assert.strictEqual(queryByTestId('levelup-training-skill-Luta'), null);
    assert.strictEqual(queryByTestId('levelup-training-skill-Fortitude'), null);

    // Tolerância defensiva caso character.skills venha undefined
    await cleanup();
    const uiUndefinedSkills = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={{ ...sampleCombatente30, id: 'char_30_undef', skills: undefined as any }}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );
    assert.ok(uiUndefinedSkills.getByTestId('levelup-training-shortfall-notice'));
    assert.ok(uiUndefinedSkills.getByText(/Apenas 0 de 3 perícias elegíveis encontradas na ficha/i));
  });

  test('SOL-ERR-005: aumentar INT em NEX 20% exibe seletor de +1 perícia treinada, aplica na ficha e limpa ao trocar atributo', async () => {
    let appliedSheet: CharacterSheet | null = null;
    const sampleChar15: CharacterSheet = {
      id: 'char_15_int',
      name: 'Agente Liz',
      player: 'Pedro',
      originId: 'origin__livro_base__academico',
      classId: especialistaClass?.id || 'class__livro_base__especialista',
      trackId: '',
      rank: 'Recruta',
      affinity: 'Nenhum',
      nex: 15, // Subindo para 20% (marco de Aumento de Atributo)
      attributes: { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 1 },
      pvCurrent: 22,
      pvMax: 22,
      sanCurrent: 24,
      sanMax: 24,
      peCurrent: 16,
      peMax: 16,
      defenseBonus: 12,
      skills: {
        Pontaria: { degree: 5, bonus: 0 },
      },
      attacks: [],
      abilities: [],
      inventory: [],
      entityIds: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    const { getByTestId, queryByTestId } = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar15}
        classEntity={especialistaClass}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={(updated) => {
          appliedSheet = updated;
        }}
      />
    );

    assert.strictEqual(queryByTestId('levelup-int-extra-skill-section'), null);

    // Seleciona INT -> exibe seção e escolhe Investigação
    await fireClick(getByTestId('levelup-attr-INT'));
    assert.ok(getByTestId('levelup-int-extra-skill-section'));
    await fireClick(getByTestId('levelup-int-extra-skill-Investigação'));

    // Troca para FOR -> oculta seção e limpa seleção extra
    await fireClick(getByTestId('levelup-attr-FOR'));
    assert.strictEqual(queryByTestId('levelup-int-extra-skill-section'), null);

    // Volta para INT -> seção reaparece e seleciona Investigação novamente antes de confirmar
    await fireClick(getByTestId('levelup-attr-INT'));
    assert.ok(getByTestId('levelup-int-extra-skill-section'));
    await fireClick(getByTestId('levelup-int-extra-skill-Investigação'));

    await fireClick(getByTestId('levelup-confirm-btn'));
    assert.ok(appliedSheet, 'Deve chamar onApplyLevelUp');
    const saved = appliedSheet as CharacterSheet;
    assert.strictEqual(saved.nex, 20);
    assert.strictEqual(saved.attributes.INT, 3);
    assert.strictEqual(saved.skills?.Investigação?.degree, 5);
    assert.strictEqual(saved.skills?.Pontaria?.degree, 5);
  });

  test('deve ocultar poderes de classe, gerais e paranormais já presentes no agente (entityIds e abilities), mantendo repetíveis', async () => {
    const classPower = allPowers.find(
      (p) => (p.subCategory || '').toLowerCase().includes('combatente') && !p.name.toLowerCase().includes('transcender') && !p.name.toLowerCase().includes('treinamento em per')
    );
    const generalPower = allPowers.find(
      (p) =>
        (p.subCategory || '').toLowerCase().includes('geral') &&
        !p.name.toLowerCase().includes('foco em per') &&
        !(p.description || '').toLowerCase().includes('outras vezes') &&
        !(p.description || '').toLowerCase().includes('várias vezes')
    );
    const paraPower = allPowers.find(
      (p) => (p.subCategory || '').toLowerCase().includes('paranormal') && p.id === 'power__livro_base__sangue_de_ferro'
    );
    const transcender = allPowers.find((p) => p.id === 'power__livro_base__transcender');
    const treinoPericia = allPowers.find((p) => p.id === 'power__livro_base__treinamento_em_pericia');
    const focoPericia = allPowers.find((p) => p.id === 'power__sobrevivendo_ao_horror__foco_em_pericia');
    assert.ok(classPower && generalPower && paraPower && transcender && treinoPericia && focoPericia);

    const sampleChar: CharacterSheet = {
      id: 'char_hide_owned',
      name: 'Agente Veterano',
      player: 'Pedro',
      originId: 'origin__livro_base__militar',
      classId: combatenteClass?.id || 'class__livro_base__combatente',
      trackId: aniquiladorTrack?.id || '',
      rank: 'Operador',
      affinity: 'Nenhum',
      nex: 40, // Subindo para 45% (marco de poder)
      attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
      pvCurrent: 45,
      pvMax: 45,
      sanCurrent: 24,
      sanMax: 24,
      peCurrent: 18,
      peMax: 18,
      defenseBonus: 12,
      skills: {},
      attacks: [],
      abilities: [
        {
          id: 'ab_manual_general',
          name: `${generalPower.name} (NEX 15%)`,
          cost: 'Passiva',
          originPage: 'Poder Geral',
          description: generalPower.summary || '',
          type: 'poder',
        },
      ],
      inventory: [],
      entityIds: [classPower.id, paraPower.id, transcender.id, treinoPericia.id, focoPericia.id],
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    // Caso 1: regra caseira DESATIVADA (lista combinada 3C)
    const uiOff = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={sampleChar}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    assert.ok(uiOff.getByTestId('levelup-hidden-owned-powers-note'));
    assert.strictEqual(uiOff.queryByTestId(`levelup-power-${classPower.id}`), null);
    assert.strictEqual(uiOff.queryByTestId(`levelup-power-${generalPower.id}`), null);
    assert.strictEqual(uiOff.queryByTestId(`levelup-power-${paraPower.id}`), null);
    // Repetíveis permanecem visíveis
    assert.ok(uiOff.queryByTestId(`levelup-power-${transcender.id}`));
    assert.ok(uiOff.queryByTestId(`levelup-power-${treinoPericia.id}`));

    // Caso 2: regra caseira ATIVADA (listas separadas 3A e 3B)
    await cleanup();
    const uiOn = await renderWithProviders(
      <LevelUpModal
        visible={true}
        character={{ ...sampleChar, transcendEvery5Nex: true }}
        classEntity={combatenteClass}
        trackEntity={aniquiladorTrack}
        allTracksList={allTracks}
        allPowersList={allPowers}
        allRitualsList={allRituals}
        userProfile={{
          id: 'u_hb',
          playerName: 'Pedro',
          cloudSyncEnabled: false,
          updatedAt: new Date().toISOString(),
          transcendEvery5Nex: true,
        }}
        onClose={() => {}}
        onApplyLevelUp={() => {}}
      />
    );

    assert.strictEqual(uiOn.queryByTestId(`levelup-class-power-${classPower.id}`), null);
    assert.strictEqual(uiOn.queryByTestId(`levelup-class-power-${generalPower.id}`), null);
    assert.ok(uiOn.queryByTestId(`levelup-class-power-${transcender.id}`));

    await fireClick(uiOn.getByTestId('levelup-transcend-checkbox'));
    assert.strictEqual(uiOn.queryByTestId(`levelup-para-power-${paraPower.id}`), null);
  });
});