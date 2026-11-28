import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import {
  CharacterAbility,
  CharacterAttributes,
  CharacterSheet,
  CharacterSkillEntry,
  CompendiumEntity,
  ParanormalElement,
  TrainingDegree,
  UserProfile,
} from '../types/compendium';
import {
  applyCanonicalSkillGrant,
  calculateCharacterVitals,
  calculateStatIncreases,
  checkPrerequisite,
  checkRitualPrerequisites,
  extractCanonicalSkillGrants,
  getNexMilestone,
  getPeRoundLimit,
  getRitualDt,
  getTrackDescription,
  OFFICIAL_SKILLS_LIST,
  parseTrackAbilities,
} from '../utils/progression';
import { useApp } from '../context/AppContext';
import { DEFAULT_LONG_PRESS_DELAY } from '../types/recordPreview';
import { summarizeAbility } from '../utils/abilitySummarizer';
import { inferAbilityCostFromText } from '../utils/abilityCost';
import { confirmAction } from '../utils/alert';
import PrerequisiteAlertModal from './PrerequisiteAlertModal';

const RANK_ITEM_LIMITS = {
  Recruta: { cat1: 2, cat2: 0, cat3: 0, cat4: 0, credit: 'Baixo' as const },
  Operador: { cat1: 3, cat2: 1, cat3: 0, cat4: 0, credit: 'Médio' as const },
  'Agente Especial': { cat1: 3, cat2: 2, cat3: 1, cat4: 0, credit: 'Médio' as const },
  'Oficial de Operações': { cat1: 3, cat2: 3, cat3: 2, cat4: 1, credit: 'Alto' as const },
  'Agente de Elite': { cat1: 3, cat2: 3, cat3: 3, cat4: 2, credit: 'Ilimitado' as const },
};

interface LevelUpModalProps {
  visible: boolean;
  character: CharacterSheet | null;
  classEntity?: CompendiumEntity;
  trackEntity?: CompendiumEntity;
  allTracksList: CompendiumEntity[];
  allPowersList: CompendiumEntity[];
  allRitualsList: CompendiumEntity[];
  userProfile?: UserProfile | null;
  onClose: () => void;
  onApplyLevelUp: (updated: CharacterSheet) => Promise<void> | void;
}

export default function LevelUpModal({
  visible,
  character,
  classEntity,
  trackEntity,
  allTracksList,
  allPowersList,
  allRitualsList,
  userProfile,
  onClose,
  onApplyLevelUp,
}: LevelUpModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const { openEntityPreview, openSkillPreview, getEntityById } = useApp();

  const currentNex = character?.nex ?? 5;
  const targetNex = Math.min(99, currentNex + 5);
  const isAttributeMilestone = [20, 50, 80, 95].includes(targetNex);

  // Escolha de Atributo (+1)
  const [selectedAttrToBoost, setSelectedAttrToBoost] = useState<keyof CharacterAttributes | null>(
    null
  );

  // Estados de escolhas do usuário
  const [applyToCurrent, setApplyToCurrent] = useState(true);

  // Escolha de Trilha (se aplicável)
  const [selectedTrackId, setSelectedTrackId] = useState<string>(character?.trackId || '');

  // Regra Caseira de Transcender a cada 5% de NEX (configuração do agente ou do perfil geral, editável no modal)
  const [isTranscendEvery5Enabled, setIsTranscendEvery5Enabled] = useState(
    Boolean(character?.transcendEvery5Nex ?? userProfile?.transcendEvery5Nex)
  );

  // Ativação explícita do item opcional Transcender neste avanço
  const [wantToTranscendExtra, setWantToTranscendExtra] = useState(false);

  // Opção para não subir NEX (adquirir poder mantendo NEX atual)
  const [doNotIncreaseNex, setDoNotIncreaseNex] = useState(false);

  // Tab de categoria de poder no modal
  const [powerCategoryTab, setPowerCategoryTab] = useState<'all' | 'class' | 'paranormal' | 'general'>('all');

  // Atributos efetivos considerando o aumento de atributo selecionado (apenas em patamares oficiais de atributo)
  const effectiveAttrs = useMemo(() => {
    const a: CharacterAttributes = {
      ...(character?.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }),
    };
    if (isAttributeMilestone && !doNotIncreaseNex && selectedAttrToBoost) {
      a[selectedAttrToBoost] = Math.min(5, a[selectedAttrToBoost] + 1);
    }
    return a;
  }, [character?.attributes, isAttributeMilestone, doNotIncreaseNex, selectedAttrToBoost]);

  // Ganhos vitais calculados com base nos atributos do avanço
  const statIncreases = useMemo(() => {
    return calculateStatIncreases(classEntity?.name || 'Especialista', effectiveAttrs);
  }, [classEntity, effectiveAttrs]);

  // Ganhos retroativos de Vigor e Presença (Regra Oficial: +1 PV/PE por patamar de NEX anterior)
  const priorAdvances = Math.max(0, Math.floor(currentNex / 5));
  const retroactivePv =
    isAttributeMilestone && !doNotIncreaseNex && selectedAttrToBoost === 'VIG' ? priorAdvances : 0;
  const retroactivePe =
    isAttributeMilestone && !doNotIncreaseNex && selectedAttrToBoost === 'PRE' ? priorAdvances : 0;

  // Trilha efetiva (seja a que o personagem já tinha ou a que selecionou neste modal)
  const effectiveTrack = useMemo(() => {
    const tid = selectedTrackId || character?.trackId;
    if (tid) {
      const match = allTracksList.find((t) => t.id === tid);
      if (match) return match;
    }
    return trackEntity;
  }, [selectedTrackId, character?.trackId, allTracksList, trackEntity]);

  // Regras e marcos do NEX alvo
  const milestone = useMemo(() => {
    return getNexMilestone(
      classEntity?.name || 'Especialista',
      targetNex,
      effectiveTrack,
      effectiveAttrs,
      { transcendEvery5Nex: isTranscendEvery5Enabled }
    );
  }, [classEntity, targetNex, effectiveTrack, effectiveAttrs, isTranscendEvery5Enabled]);

  // Escolha de Poder quando regra 5% desativada (Poder de Classe OU Paranormal)
  const [selectedPowerId, setSelectedPowerId] = useState<string | null>(null);
  const [powerSearch, setPowerSearch] = useState('');

  // Escolha de Poder de Classe separado (quando regra 5% ativada em marcos de classe)
  const [selectedClassPowerId, setSelectedClassPowerId] = useState<string | null>(null);
  const [classPowerSearch, setClassPowerSearch] = useState('');

  // Escolha de Poder Paranormal separado (quando regra 5% ativada)
  const [selectedParanormalPowerId, setSelectedParanormalPowerId] = useState<string | null>(null);
  const [paranormalPowerSearch, setParanormalPowerSearch] = useState('');
  const [selectedSkillPromotions, setSelectedSkillPromotions] = useState<string[]>([]);

  // Escolha de Afinidade Elemental
  const [selectedAffinity, setSelectedAffinity] = useState<ParanormalElement>(
    character?.affinity || 'Nenhum'
  );

  // Escolha de Novo Ritual (se ocultista)
  const [selectedRitualId, setSelectedRitualId] = useState<string | null>(null);
  const [ritualSearch, setRitualSearch] = useState('');

  // Alerta permissivo de pré-requisitos não atendidos
  const [prereqAlertData, setPrereqAlertData] = useState<{
    entityName: string;
    unmetDetails: string[];
    category: 'power' | 'ritual';
    onConfirm: () => void;
  } | null>(null);

  const requestPrereqConfirm = (
    entityName: string,
    unmetDetails: string[] | string,
    category: 'power' | 'ritual',
    apply: () => void
  ) => {
    setPrereqAlertData({
      entityName,
      unmetDetails: Array.isArray(unmetDetails) ? unmetDetails : [unmetDetails],
      category,
      onConfirm: () => {
        apply();
        setPrereqAlertData(null);
      },
    });
  };

  // Sugestão de Patente
  const [promoteRank, setPromoteRank] = useState(
    Boolean(milestone.recommendedRank && character && milestone.recommendedRank !== character.rank)
  );

  // Resetar escolhas sempre que o modal abrir ou o personagem/NEX mudar
  useEffect(() => {
    if (!visible) return;
    setSelectedAttrToBoost(null);
    setSelectedPowerId(null);
    setSelectedClassPowerId(null);
    setSelectedParanormalPowerId(null);
    setSelectedSkillPromotions([]);
    setSelectedRitualId(null);
    setWantToTranscendExtra(false);
    setDoNotIncreaseNex(false);
    setPowerCategoryTab('all');
    setPowerSearch('');
    setClassPowerSearch('');
    setParanormalPowerSearch('');
    setRitualSearch('');
    setPrereqAlertData(null);
    setApplyToCurrent(true);
    setSelectedTrackId(character?.trackId || '');
    setSelectedAffinity(character?.affinity || 'Nenhum');
    setIsTranscendEvery5Enabled(
      Boolean(character?.transcendEvery5Nex ?? userProfile?.transcendEvery5Nex)
    );
    setPromoteRank(
      Boolean(milestone.recommendedRank && character && milestone.recommendedRank !== character.rank)
    );
  }, [visible, character?.id, character?.nex, character?.rank, userProfile?.transcendEvery5Nex]);

  const handleModalClose = () => {
    if (prereqAlertData) {
      setPrereqAlertData(null);
      return;
    }

    const hasSelections =
      selectedAttrToBoost !== null ||
      selectedPowerId !== null ||
      selectedClassPowerId !== null ||
      selectedParanormalPowerId !== null ||
      selectedSkillPromotions.length > 0 ||
      selectedRitualId !== null;

    if (hasSelections) {
      confirmAction({
        title: 'Descartar Avanço?',
        message: 'Tem certeza de que deseja sair? As escolhas deste avanço de NEX não serão salvas.',
        confirmText: 'Sair e Descartar',
        cancelText: 'Continuar no Avanço',
        destructive: true,
        onConfirm: onClose,
      });
    } else {
      onClose();
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return;
    const onBackPress = () => {
      handleModalClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [
    visible,
    prereqAlertData,
    selectedAttrToBoost,
    selectedPowerId,
    selectedClassPowerId,
    selectedParanormalPowerId,
    selectedSkillPromotions,
    selectedRitualId,
    onClose,
  ]);

  // Trilhas compatíveis com a classe
  const compatibleTracks = useMemo(() => {
    const clsName = (classEntity?.name || '').toLowerCase();
    return allTracksList.filter((t) => {
      const tClass = (t.className || '').toLowerCase();
      const tSub = (t.subCategory || '').toLowerCase();
      const tName = t.name.toLowerCase();
      if (clsName.includes('combatente')) {
        return tClass.includes('combatente') || tSub.includes('combatente') || tName.includes('combatente');
      }
      if (clsName.includes('especialista')) {
        return tClass.includes('especialista') || tSub.includes('especialista') || tName.includes('especialista');
      }
      if (clsName.includes('ocultista')) {
        return tClass.includes('ocultista') || tSub.includes('ocultista') || tName.includes('ocultista');
      }
      return true;
    });
  }, [allTracksList, classEntity]);

  // Poderes de classe e gerais compatíveis
  const classPowers = useMemo(() => {
    const clsName = (classEntity?.name || '').toLowerCase();
    return allPowersList.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      if (!isClass) {
        // Inclui poderes gerais que não sejam paranormais
        return !sub.includes('paranormal') && (!p.element || p.element === 'Nenhum');
      }
      return (
        (clsName.includes('combatente') && sub.includes('combatente')) ||
        (clsName.includes('especialista') && sub.includes('especialista')) ||
        (clsName.includes('ocultista') && sub.includes('ocultista'))
      );
    });
  }, [allPowersList, classEntity]);

  // Poderes paranormais (Transcender)
  const paranormalPowers = useMemo(() => {
    return allPowersList.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      return sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
    });
  }, [allPowersList]);

  // Separação combinada para a regra oficial desativada (Poder de Classe OU Paranormal)
  const { compatiblePowers, classPowersCount, paranormalPowersCount, generalPowersCount } = useMemo(() => {
    const clsName = (classEntity?.name || '').toLowerCase();
    let classCount = 0;
    let paranormalCount = 0;
    let generalCount = 0;

    const list = allPowersList.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      const isParanormal = sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');

      if (isClass) {
        const matchesClass =
          (clsName.includes('combatente') && sub.includes('combatente')) ||
          (clsName.includes('especialista') && sub.includes('especialista')) ||
          (clsName.includes('ocultista') && sub.includes('ocultista'));
        if (matchesClass) {
          classCount++;
          return true;
        }
        return false;
      }

      if (isParanormal) {
        paranormalCount++;
        return true;
      }

      generalCount++;
      return true;
    });

    return {
      compatiblePowers: list,
      classPowersCount: classCount,
      paranormalPowersCount: paranormalCount,
      generalPowersCount: generalCount,
    };
  }, [allPowersList, classEntity]);

  // Listas filtradas para renderização
  const displayedClassPowers = useMemo(() => {
    if (!classPowerSearch.trim()) return classPowers;
    const q = classPowerSearch.toLowerCase();
    return classPowers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q)
    );
  }, [classPowers, classPowerSearch]);

  const displayedParanormalPowers = useMemo(() => {
    if (!paranormalPowerSearch.trim()) return paranormalPowers;
    const q = paranormalPowerSearch.toLowerCase();
    return paranormalPowers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q) ||
        (p.element || '').toLowerCase().includes(q)
    );
  }, [paranormalPowers, paranormalPowerSearch]);

  const displayedPowers = useMemo(() => {
    return compatiblePowers.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      const isParanormal = sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
      const isGeneral = !isClass && !isParanormal;

      if (powerCategoryTab === 'class' && !isClass) return false;
      if (powerCategoryTab === 'paranormal' && !isParanormal) return false;
      if (powerCategoryTab === 'general' && !isGeneral) return false;

      if (powerSearch.trim()) {
        const q = powerSearch.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.summary || '').toLowerCase().includes(q) ||
          (p.subCategory || '').toLowerCase().includes(q) ||
          (p.element || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [compatiblePowers, powerCategoryTab, powerSearch]);

  // Verificação se houve escolha paranormal (Transcender)
  const isSelectedPowerParanormal = useMemo(() => {
    if (isTranscendEvery5Enabled) {
      // Regra caseira ativada:
      // 1. O usuário escolheu um poder paranormal no card opcional de Transcender?
      const extraActive = Boolean(wantToTranscendExtra && selectedParanormalPowerId);
      // 2. Ou no slot de poder de classe oficial escolheu um poder paranormal?
      let classSlotIsParanormal = false;
      if (selectedClassPowerId) {
        const p = allPowersList.find((item) => item.id === selectedClassPowerId);
        if (p) {
          const sub = (p.subCategory || '').toLowerCase();
          const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
          const isTranscender = p.name.toLowerCase().includes('transcender');
          classSlotIsParanormal = Boolean(
            sub.includes('paranormal') ||
              isTranscender ||
              (!isClass && p.element && p.element !== 'Nenhum')
          );
        }
      }
      return extraActive || classSlotIsParanormal;
    }

    // Regra oficial desativada: apenas se o poder escolhido no slot oficial for paranormal (ou Transcender)
    if (!selectedPowerId) return false;
    const p = allPowersList.find((item) => item.id === selectedPowerId);
    if (!p) return false;
    const sub = (p.subCategory || '').toLowerCase();
    const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
    const isTranscender = p.name.toLowerCase().includes('transcender');
    return Boolean(
      sub.includes('paranormal') ||
        isTranscender ||
        (!isClass && p.element && p.element !== 'Nenhum')
    );
  }, [isTranscendEvery5Enabled, wantToTranscendExtra, selectedParanormalPowerId, selectedClassPowerId, selectedPowerId, allPowersList]);

  // Rituais: todos os círculos ficam acessíveis (validação permissiva); o círculo máximo canônico é checado ao selecionar
  const availableRituals = useMemo(() => {
    return [...allRitualsList].sort((a, b) => (a.circle || 1) - (b.circle || 1));
  }, [allRitualsList]);

  const handleSelectRitual = (rit: CompendiumEntity) => {
    if (!character) return;
    if (selectedRitualId === rit.id) {
      setSelectedRitualId(null);
      return;
    }
    const res = checkRitualPrerequisites(
      rit,
      character,
      milestone.maxRitualCircle || 1,
      getEntityById,
      { targetNex, targetAttributes: effectiveAttrs }
    );
    if (!res.met) {
      requestPrereqConfirm(rit.name, res.unmetDetails, 'ritual', () => setSelectedRitualId(rit.id));
      return;
    }
    setSelectedRitualId(rit.id);
  };

  // Alternar perícia para promoção de grau
  const toggleSkillPromotion = (skillName: string) => {
    const maxQuota = milestone.skillTrainingQuota || 2;
    setSelectedSkillPromotions((prev) => {
      if (prev.includes(skillName)) return prev.filter((s) => s !== skillName);
      if (prev.length >= maxQuota) {
        return [...prev.slice(1), skillName];
      }
      return [...prev, skillName];
    });
  };

  // Passos e vitais atuais e projetados para o avanço
  const currentVitals = useMemo(() => {
    if (!character) {
      return calculateCharacterVitals(
        {
          id: 'fallback',
          name: 'Agente',
          player: '',
          nex: 5,
          rank: 'Recruta',
          originId: '',
          classId: classEntity?.id || '',
          trackId: '',
          affinity: 'Nenhum',
          attributes: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
          pvCurrent: 10,
          pvMax: 10,
          peCurrent: 2,
          peMax: 2,
          sanCurrent: 12,
          sanMax: 12,
          defenseBonus: 0,
          skills: {},
          entityIds: [],
          notes: '',
          updatedAt: '',
        },
        getEntityById
      );
    }
    return calculateCharacterVitals(character, getEntityById);
  }, [character, classEntity?.id, getEntityById]);

  // IDs dos poderes escolhidos neste avanço
  const chosenPowerIds = useMemo(() => {
    const ids: string[] = [];
    if (isTranscendEvery5Enabled) {
      if (selectedClassPowerId) ids.push(selectedClassPowerId);
      if (wantToTranscendExtra && selectedParanormalPowerId) ids.push(selectedParanormalPowerId);
    } else {
      if (selectedPowerId) ids.push(selectedPowerId);
    }
    return ids;
  }, [isTranscendEvery5Enabled, selectedClassPowerId, wantToTranscendExtra, selectedParanormalPowerId, selectedPowerId]);

  const targetVitals = useMemo(() => {
    if (!character || doNotIncreaseNex) {
      return currentVitals;
    }
    const hypotheticalChar: CharacterSheet = {
      ...character,
      nex: targetNex,
      attributes: effectiveAttrs,
      affinity: selectedAffinity,
      entityIds: [
        ...(character.entityIds || []),
        ...chosenPowerIds.filter((pid) => !(character.entityIds || []).includes(pid)),
      ],
    };
    return calculateCharacterVitals(hypotheticalChar, getEntityById);
  }, [character, targetNex, effectiveAttrs, selectedAffinity, chosenPowerIds, doNotIncreaseNex, currentVitals, getEntityById]);

  const isPdMode = Boolean(character?.useDeterminationPoints);
  const pvDelta = doNotIncreaseNex ? 0 : Math.max(0, targetVitals.pvMax - currentVitals.pvMax);
  const peDelta = doNotIncreaseNex ? 0 : Math.max(0, targetVitals.peMax - currentVitals.peMax);
  const pdDelta = doNotIncreaseNex ? 0 : Math.max(0, targetVitals.pdMax - currentVitals.pdMax);
  const sanDelta = doNotIncreaseNex || isSelectedPowerParanormal
    ? 0
    : Math.max(0, targetVitals.sanMax - currentVitals.sanMax);

  // Confirmar e aplicar a evolução
  const handleConfirmLevelUp = async () => {
    if (!character) return;
    const updatedAttrs = { ...character.attributes };
    if (milestone.needsAttributeIncrease && !doNotIncreaseNex && selectedAttrToBoost) {
      updatedAttrs[selectedAttrToBoost] = Math.min(5, updatedAttrs[selectedAttrToBoost] + 1);
    }

    const effectiveNex = doNotIncreaseNex ? currentNex : targetNex;
    const newPeRound = doNotIncreaseNex ? (character.peRound || 1) : targetVitals.peRound;
    const newDt = doNotIncreaseNex ? (character.dtRituals || 13) : targetVitals.dtRituals;

    const nextPvMax = character.pvMax + pvDelta;
    const nextPeMax = character.peMax + peDelta;
    const nextSanMax = character.sanMax + sanDelta;
    const basePdMax = character.pdMax ?? currentVitals.pdMax;
    const basePdCurrent = character.pdCurrent ?? basePdMax;
    const nextPdMax = basePdMax + pdDelta;

    const nextPvCurrent = applyToCurrent
      ? Math.min(nextPvMax, character.pvCurrent + pvDelta)
      : character.pvCurrent;
    const nextPeCurrent = applyToCurrent
      ? Math.min(nextPeMax, character.peCurrent + peDelta)
      : character.peCurrent;
    const nextSanCurrent = applyToCurrent
      ? Math.min(nextSanMax, character.sanCurrent + sanDelta)
      : character.sanCurrent;
    const nextPdCurrent = applyToCurrent
      ? Math.min(nextPdMax, basePdCurrent + pdDelta)
      : basePdCurrent;

    // Perícias atualizadas (apenas quando o patamar concede grau de treinamento e o NEX avança)
    const updatedSkills = { ...character.skills };
    if (milestone.needsSkillTrainingIncrease && !doNotIncreaseNex) {
      selectedSkillPromotions.forEach((skName) => {
        const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
        const nextDegree = Math.min(15, (existing.degree || 0) + 5);
        updatedSkills[skName] = {
          ...existing,
          degree: nextDegree as TrainingDegree,
        };
      });
    }

    // Atualiza bônus de perícias concedidos por vitais (Fortitude, Vontade) somente se NEX avançar
    if (!doNotIncreaseNex && targetVitals.skillBonuses) {
      for (const [skName, bVal] of Object.entries(targetVitals.skillBonuses)) {
        if (bVal !== undefined) {
          const curBonus = currentVitals.skillBonuses[skName] || 0;
          const diff = bVal - curBonus;
          if (diff !== 0) {
            const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
            updatedSkills[skName] = {
              ...existing,
              bonus: (existing.bonus || 0) + diff,
            };
          }
        }
      }
    }

    // Concessão canônica de perícias por poderes escolhidos / habilidade de trilha:
    // perícia nova -> Treinado; já treinado -> +2 fixo
    const grantSources: Array<{ name?: string; desc?: string }> = [];
    chosenPowerIds.forEach((pid) => {
      const pow = allPowersList.find((p) => p.id === pid) || getEntityById(pid);
      if (pow && !(character.entityIds || []).includes(pid)) {
        grantSources.push({ name: pow.name, desc: pow.description || pow.summary });
      }
    });
    if (!doNotIncreaseNex && milestone.trackAbility) {
      grantSources.push({
        name: milestone.trackAbility.title,
        desc: milestone.trackAbility.description,
      });
    }
    let grantedSkills: Record<string, CharacterSkillEntry> = updatedSkills;
    grantSources.forEach((src) => {
      extractCanonicalSkillGrants(src.desc, src.name, grantedSkills).forEach((sk) => {
        grantedSkills = applyCanonicalSkillGrant(grantedSkills, sk);
      });
    });
    Object.assign(updatedSkills, grantedSkills);

    // Entidades vinculadas do compêndio
    const nextEntityIds = [...character.entityIds];
    if (isTranscendEvery5Enabled) {
      if (selectedClassPowerId && !nextEntityIds.includes(selectedClassPowerId)) {
        nextEntityIds.push(selectedClassPowerId);
      }
      if (wantToTranscendExtra && selectedParanormalPowerId && !nextEntityIds.includes(selectedParanormalPowerId)) {
        nextEntityIds.push(selectedParanormalPowerId);
      }
    } else {
      if (selectedPowerId && !nextEntityIds.includes(selectedPowerId)) {
        nextEntityIds.push(selectedPowerId);
      }
    }
    if (!doNotIncreaseNex && selectedRitualId && !nextEntityIds.includes(selectedRitualId)) {
      nextEntityIds.push(selectedRitualId);
    }

    // Habilidades
    const nextAbilities: CharacterAbility[] = [...(character.abilities || [])];

    // Habilidade de trilha automática
    if (!doNotIncreaseNex && milestone.trackAbility) {
      nextAbilities.push({
        id: `ab_track_${targetNex}_${Date.now()}`,
        name: `${milestone.trackAbility.title} (NEX ${targetNex}%)`,
        cost: inferAbilityCostFromText(milestone.trackAbility.description),
        originPage: effectiveTrack?.name || trackEntity?.name || 'Trilha',
        description: summarizeAbility(milestone.trackAbility.title, milestone.trackAbility.description),
        type: 'habilidade',
      });
    }

    // Melhoria de habilidade de classe
    if (!doNotIncreaseNex && milestone.classAbilityUpgrade) {
      nextAbilities.push({
        id: `ab_upgrade_${targetNex}_${Date.now()}`,
        name: `${milestone.classAbilityUpgrade} (NEX ${targetNex}%)`,
        cost: inferAbilityCostFromText(milestone.description),
        originPage: classEntity?.name || 'Classe',
        description: summarizeAbility(milestone.classAbilityUpgrade, milestone.description),
        type: 'habilidade',
      });
    }

    // Patente
    let nextRank = character.rank;
    let nextItemLimits = character.itemLimits;
    let nextCreditLimit = character.creditLimit;

    if (!doNotIncreaseNex && promoteRank && milestone.recommendedRank) {
      nextRank = milestone.recommendedRank;
      const limits = RANK_ITEM_LIMITS[milestone.recommendedRank];
      nextCreditLimit = limits.credit;
      nextItemLimits = {
        cat1: limits.cat1,
        cat2: limits.cat2,
        cat3: limits.cat3,
        cat4: limits.cat4,
      };
    }

    const updatedSheet: CharacterSheet = {
      ...character,
      transcendEvery5Nex: isTranscendEvery5Enabled,
      nex: effectiveNex,
      peRound: newPeRound,
      dtRituals: newDt,
      attributes: updatedAttrs,
      pvMax: nextPvMax,
      pvCurrent: nextPvCurrent,
      peMax: nextPeMax,
      peCurrent: nextPeCurrent,
      sanMax: nextSanMax,
      sanCurrent: nextSanCurrent,
      ...(isPdMode ? { pdMax: nextPdMax, pdCurrent: nextPdCurrent } : {}),
      skills: updatedSkills,
      entityIds: nextEntityIds,
      abilities: nextAbilities,
      trackId: !doNotIncreaseNex ? selectedTrackId || character.trackId : character.trackId,
      affinity: !doNotIncreaseNex ? selectedAffinity : character.affinity,
      rank: nextRank,
      creditLimit: nextCreditLimit,
      itemLimits: nextItemLimits,
      updatedAt: new Date().toISOString(),
    };

    await onApplyLevelUp(updatedSheet);
    onClose();
  };

  if (!visible || !character) return null;

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        onRequestClose={handleModalClose}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Header */}
            <View
              style={[
                styles.header,
                { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 12) },
              ]}
            >
              <TouchableOpacity style={styles.closeBtn} onPress={handleModalClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityLabel="Fechar">
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>Avanço de NEX Assistido</Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {character.name} • NEX {currentNex}% {doNotIncreaseNex ? '(Mantido)' : `➔ ${targetNex}%`}
                </Text>
              </View>
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
          {/* BANNER DE TRANSIÇÃO DE NÍVEL */}
          <View style={styles.levelBanner}>
            <View style={styles.levelBadge}>
              <Text style={styles.levelBadgeText}>{currentNex}%</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={colors.primary} />
            <View style={[styles.levelBadge, { backgroundColor: doNotIncreaseNex ? colors.surfaceElevated : colors.primary }]}>
              <Text style={[styles.levelBadgeText, { color: doNotIncreaseNex ? colors.text : '#FFF' }]}>
                {doNotIncreaseNex ? currentNex : targetNex}%
              </Text>
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={styles.milestoneHeading}>
                  {doNotIncreaseNex ? `Aquisição de Poder (NEX ${currentNex}% Mantido)` : milestone.title}
                </Text>
                {isTranscendEvery5Enabled && (
                  <View style={styles.transcendRuleBadge}>
                    <Ionicons name="bonfire" size={10} color="#8B5CF6" />
                    <Text style={styles.transcendRuleBadgeText}>Transcender 5%</Text>
                  </View>
                )}
              </View>
              <Text style={styles.milestoneDesc}>
                {doNotIncreaseNex
                  ? 'O poder escolhido será adicionado mantendo o patamar de NEX e pontos vitais inalterados.'
                  : milestone.description}
              </Text>
            </View>
          </View>

          {/* REGRA CASEIRA: TRANSCENDER A CADA 5% DE NEX */}
          <View style={styles.homebrewCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="bonfire" size={16} color="#8B5CF6" />
                  <Text style={styles.homebrewTitle}>Regra Caseira: Transcender a cada 5% de NEX</Text>
                </View>
                <Text style={styles.homebrewDesc}>
                  Regra opcional de mesa: em qualquer avanço (+5%), além dos benefícios normais, permite ao agente optar por Transcender (ganhar 1 poder paranormal adicional) ao custo de não receber Sanidade (+0 SAN).
                </Text>
              </View>
              <Switch
                value={isTranscendEvery5Enabled}
                onValueChange={(val) => {
                  setIsTranscendEvery5Enabled(val);
                  if (!val) {
                    setSelectedParanormalPowerId(null);
                    setWantToTranscendExtra(false);
                  }
                }}
                trackColor={{ false: colors.border, true: '#8B5CF6' }}
                thumbColor={isTranscendEvery5Enabled ? '#FFF' : colors.textSecondary}
              />
            </View>
          </View>

          {/* 1. STATUS VITAIS CALCULADOS */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="heart-outline" size={20} color="#EF4444" />
              <Text style={styles.sectionTitle}>1. Ganhos de Status Vitais</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Incrementos calculados automaticamente com base na classe ({classEntity?.name || 'Especialista'}) e seus atributos.
            </Text>

            <View style={styles.statGainsGrid}>
              <View style={[styles.statGainCard, { borderColor: '#EF4444' }]}>
                <Text style={[styles.statGainLabel, { color: '#EF4444' }]}>Pontos de Vida</Text>
                <Text style={styles.statGainVal}>+{pvDelta} PV</Text>
                <Text style={styles.statGainFormula}>
                  +{statIncreases.basePv} base + {effectiveAttrs.VIG} Vigor{retroactivePv > 0 ? ` (+${retroactivePv} retroativo)` : ''}{targetVitals.breakdown.pvBonuses.length > 0 ? ` (+${targetVitals.breakdown.pvBonuses.map(b => b.name).join(', ')})` : ''}
                </Text>
              </View>

              {isPdMode ? (
                <View style={[styles.statGainCard, { borderColor: '#A855F7' }]}>
                  <Text style={[styles.statGainLabel, { color: '#A855F7' }]}>Pontos de Determinação</Text>
                  <Text style={styles.statGainVal}>+{pdDelta} PD</Text>
                  <Text style={styles.statGainFormula}>
                    {(classEntity?.name || '').toLowerCase().includes('sobrevivente')
                      ? `+${statIncreases.basePd} fixo por estágio`
                      : `+${statIncreases.basePd} base + ${effectiveAttrs.PRE} Presença`}
                    {retroactivePe > 0 ? ` (+${retroactivePe} retroativo)` : ''}
                    {targetVitals.breakdown.pdBonuses.length > 0
                      ? ` (+${targetVitals.breakdown.pdBonuses.map((b) => b.name).join(', ')})`
                      : ''}
                  </Text>
                </View>
              ) : (
                <>
                  <View style={[styles.statGainCard, { borderColor: '#F59E0B' }]}>
                    <Text style={[styles.statGainLabel, { color: '#F59E0B' }]}>Pontos de Esforço</Text>
                    <Text style={styles.statGainVal}>+{peDelta} PE</Text>
                    <Text style={styles.statGainFormula}>
                      +{statIncreases.basePe} base + {effectiveAttrs.PRE} Presença{retroactivePe > 0 ? ` (+${retroactivePe} retroativo)` : ''}{targetVitals.breakdown.peBonuses.length > 0 ? ` (+${targetVitals.breakdown.peBonuses.map(b => b.name).join(', ')})` : ''}
                    </Text>
                  </View>

                  <View style={[styles.statGainCard, { borderColor: isSelectedPowerParanormal ? '#8B5CF6' : '#38BDF8' }]}>
                    <Text style={[styles.statGainLabel, { color: isSelectedPowerParanormal ? '#8B5CF6' : '#38BDF8' }]}>Sanidade</Text>
                    <Text style={[styles.statGainVal, isSelectedPowerParanormal && !doNotIncreaseNex && { color: '#8B5CF6' }]}>
                      {doNotIncreaseNex ? '+0 SAN' : isSelectedPowerParanormal ? '+0 SAN' : `+${sanDelta} SAN`}
                    </Text>
                    <Text style={styles.statGainFormula}>
                      {doNotIncreaseNex
                        ? 'NEX mantido'
                        : isSelectedPowerParanormal
                        ? 'Transcendeu (sem ganho SAN)'
                        : `+${statIncreases.baseSan} base${targetVitals.breakdown.sanBonuses.some(b => b.value > 0) ? ' (+1 Vítima)' : ''}`}
                    </Text>
                  </View>
                </>
              )}
            </View>

            {/* Limites de combate */}
            <View style={styles.combatLimitsRow}>
              <View style={styles.combatLimitItem}>
                <Text style={styles.combatLimitLabel}>Limite de PE / Rodada:</Text>
                <Text style={styles.combatLimitVal}>
                  {character.peRound || 1} ➔ {targetVitals.peRound}
                </Text>
              </View>
              <View style={styles.combatLimitItem}>
                <Text style={styles.combatLimitLabel}>DT de Rituais:</Text>
                <Text style={styles.combatLimitVal}>
                  {character.dtRituals || 13} ➔ {targetVitals.dtRituals}
                </Text>
              </View>
            </View>

            {/* Checkbox: Somar aos atuais */}
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setApplyToCurrent(!applyToCurrent)}
            >
              <Ionicons
                name={applyToCurrent ? 'checkbox' : 'square-outline'}
                size={20}
                color={colors.primary}
              />
              <Text style={styles.checkboxText}>
                Somar os pontos ganhos também aos valores atuais de PV, PE e Sanidade
              </Text>
            </TouchableOpacity>

            {/* Checkbox: Não aumentar NEX */}
            <TouchableOpacity
              style={[styles.checkboxRow, { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }]}
              onPress={() => setDoNotIncreaseNex(!doNotIncreaseNex)}
            >
              <Ionicons
                name={doNotIncreaseNex ? 'checkbox' : 'square-outline'}
                size={20}
                color={colors.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.checkboxText, { fontWeight: '700' }]}>
                  Não aumentar NEX (adquirir poder mantendo NEX {currentNex}%)
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                  Adiciona o poder escolhido à sua ficha sem avançar o patamar de NEX e sem alterar atributos ou PV/PE/SAN.
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* 2. ESCOLHA DE TRILHA (NEX 10%) */}
          {!doNotIncreaseNex && milestone.needsTrackChoice && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="git-branch-outline" size={20} color={colors.accent} />
                <Text style={styles.sectionTitle}>2. Escolha sua Trilha de Classe</Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                No NEX 10%, todo agente escolhe uma trilha que define sua especialização em campo.
              </Text>

              <View style={{ gap: 8, marginTop: 10 }}>
                {compatibleTracks.map((trk) => {
                  const isSel = trk.id === selectedTrackId;
                  const openTrackDetails = () =>
                    openEntityPreview(trk, {
                      primaryAction: {
                        label: isSel ? 'Trilha Selecionada' : 'Escolher esta Trilha',
                        isSelected: isSel,
                        onPress: () => setSelectedTrackId(trk.id),
                      },
                    });
                  return (
                    <TouchableOpacity
                      key={trk.id}
                      style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                      onPress={() => setSelectedTrackId(trk.id)}
                      onLongPress={openTrackDetails}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      testID={`levelup-track-card-${trk.id}`}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                          {trk.name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TouchableOpacity
                            onPress={(e) => {
                              e.stopPropagation?.();
                              openTrackDetails();
                            }}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            testID={`levelup-track-info-${trk.id}`}
                          >
                            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                          </TouchableOpacity>
                          {isSel && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                        </View>
                      </View>
                      <Text style={styles.choiceCardDesc}>{getTrackDescription(trk)}</Text>
                      {(() => {
                        const abilities = parseTrackAbilities(trk.description);
                        const nex10 = abilities[10];
                        if (!nex10) return null;
                        return (
                          <View style={styles.trackAbilityBox}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Ionicons name="flash-outline" size={13} color="#F59E0B" />
                              <Text style={styles.trackAbilityTitle}>
                                NEX 10% • {nex10.title}
                              </Text>
                            </View>
                            <Text style={styles.trackAbilityDesc}>
                              {nex10.description.replace(/\s+/g, ' ').trim()}
                            </Text>
                          </View>
                        );
                      })()}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* HABILIDADE DE TRILHA CONCEDIDA AUTOMATICAMENTE (NEX 40%, 65%, 99%) */}
          {!doNotIncreaseNex && milestone.trackAbility && !milestone.needsTrackChoice && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="sparkles" size={20} color="#F59E0B" />
                <Text style={styles.sectionTitle}>
                  Habilidade de Trilha Desbloqueada (NEX {targetNex}%)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Esta habilidade é adicionada automaticamente à sua ficha pelo avanço na trilha {effectiveTrack?.name ? `(${effectiveTrack.name})` : ''}.
              </Text>

              <View style={styles.unlockedAbilityCard}>
                <View style={styles.unlockedAbilityHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Ionicons name="flash" size={16} color="#F59E0B" />
                    <Text style={styles.unlockedAbilityTitle}>
                      {milestone.trackAbility.title}
                    </Text>
                  </View>
                  <View style={styles.trackBadge}>
                    <Text style={styles.trackBadgeText}>
                      {effectiveTrack?.name?.split('(')[0]?.trim() || 'Trilha'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.unlockedAbilityDesc}>
                  {milestone.trackAbility.description.replace(/\s+/g, ' ').trim()}
                </Text>
              </View>
            </View>
          )}

          {/* APRIMORAMENTO DE CLASSE AUTOMÁTICO (NEX 25%, 40%, 55%, 75%, 85%) */}
          {!doNotIncreaseNex && milestone.classAbilityUpgrade && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  Aprimoramento de Classe (NEX {targetNex}%)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Melhoria contínua das habilidades fundamentais da classe {classEntity?.name ? `(${classEntity.name})` : ''}.
              </Text>

              <View style={styles.unlockedUpgradeCard}>
                <View style={styles.unlockedAbilityHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Ionicons name="trending-up" size={16} color={colors.primary} />
                    <Text style={styles.unlockedUpgradeTitle}>
                      {milestone.classAbilityUpgrade}
                    </Text>
                  </View>
                  <View style={styles.classBadge}>
                    <Text style={styles.classBadgeText}>
                      {classEntity?.name || 'Classe'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.unlockedUpgradeDesc}>
                  {milestone.description}
                </Text>
              </View>
            </View>
          )}

                    {/* 3A. PODER DE CLASSE OFICIAL (Quando a regra 5% está ativada e o patamar oficial concede poder de classe) */}
          {isTranscendEvery5Enabled && (milestone.needsClassPower || doNotIncreaseNex) && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="shield-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  Escolha 1 Poder de Classe (NEX {targetNex}%)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Selecione um Poder de {classEntity?.name || 'Classe'} para este avanço oficial de NEX.
              </Text>

              <TextInput
                style={styles.searchInput}
                value={classPowerSearch}
                onChangeText={setClassPowerSearch}
                placeholder="Pesquisar poderes de classe..."
                placeholderTextColor={colors.textMuted}
              />

              <View style={{ gap: 8, marginTop: 8 }}>
                {displayedClassPowers.slice(0, 50).map((pow) => {
                  const isSel = pow.id === selectedClassPowerId;
                  const isNoPrereq = !pow.prerequisite || pow.prerequisite === 'Nenhum' || pow.prerequisite === '—';
                  const prereqStatus = isNoPrereq
                    ? { met: true, details: 'Nenhum', unmetDetails: [] as string[] }
                    : checkPrerequisite(pow.prerequisite, character, getEntityById, {
                        targetNex,
                        targetAttributes: effectiveAttrs,
                      });
                  const handleSelectClassPower = () => {
                    if (isSel) {
                      setSelectedClassPowerId(null);
                      return;
                    }
                    if (!prereqStatus.met) {
                      requestPrereqConfirm(
                        pow.name,
                        prereqStatus.unmetDetails || prereqStatus.details,
                        'power',
                        () => setSelectedClassPowerId(pow.id)
                      );
                      return;
                    }
                    setSelectedClassPowerId(pow.id);
                  };
                  const openPowDetails = () =>
                    openEntityPreview(pow, {
                      primaryAction: {
                        label: isSel ? 'Poder Selecionado' : 'Escolher este Poder',
                        isSelected: isSel,
                        onPress: handleSelectClassPower,
                      },
                    });
                  return (
                    <TouchableOpacity
                      key={pow.id}
                      style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                      onPress={handleSelectClassPower}
                      onLongPress={openPowDetails}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      testID={`levelup-class-power-${pow.id}`}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                          <Ionicons name="shield-outline" size={14} color={colors.primary} />
                          <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                            {pow.name}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[styles.badgeText, { color: colors.accent }]}>
                            {pow.subCategory}
                          </Text>
                          <TouchableOpacity
                            onPress={(e) => {
                              e.stopPropagation?.();
                              openPowDetails();
                            }}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      {Boolean(pow.prerequisite) && (
                        <View
                          style={[
                            styles.prereqRow,
                            !isNoPrereq && (prereqStatus.met ? styles.prereqRowMet : styles.prereqRowUnmet),
                          ]}
                        >
                          <Ionicons
                            name={
                              isNoPrereq
                                ? 'checkmark-circle-outline'
                                : prereqStatus.met
                                ? 'checkmark-circle'
                                : 'alert-circle'
                            }
                            size={11}
                            color={
                              isNoPrereq
                                ? colors.textMuted
                                : prereqStatus.met
                                ? '#22C55E'
                                : '#EF4444'
                            }
                          />
                          <Text
                            style={[
                              styles.prereqText,
                              {
                                color: isNoPrereq
                                  ? colors.textMuted
                                  : prereqStatus.met
                                  ? '#22C55E'
                                  : '#EF4444',
                              },
                            ]}
                            numberOfLines={2}
                          >
                            {isNoPrereq
                              ? 'Pré-requisito: Nenhum'
                              : prereqStatus.met
                              ? `Pré-req: ${pow.prerequisite} (Atendido)`
                              : `Pré-req: ${pow.prerequisite} (${prereqStatus.details})`}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.choiceCardDesc}>{pow.summary || pow.description}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* 3B. TRANSCENDER SEPARADO (Regra opcional de Transcender a cada 5% de NEX) */}
          {isTranscendEvery5Enabled && milestone.canTranscend && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="eye" size={20} color="#8B5CF6" />
                <Text style={styles.sectionTitle}>
                  Transcender: Escolha 1 Poder Paranormal (Opcional)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                {milestone.needsClassPower
                  ? 'Pela regra da mesa de Transcender a cada 5% de NEX, você pode escolher um Poder Paranormal separadamente nesta subida.'
                  : 'Pela regra da mesa de Transcender a cada 5% de NEX, você pode escolher um Poder Paranormal (poderes de classe não são permitidos nesta subida).'}
              </Text>

              <View style={styles.onlyParanormalNotice}>
                <Ionicons name="eye" size={16} color="#8B5CF6" />
                <Text style={styles.onlyParanormalNoticeText}>
                  {milestone.needsClassPower
                    ? `Regra de Transcender: Escolha separada de Poder Paranormal (${paranormalPowers.length})`
                    : `Regra de Transcender: apenas Poderes Paranormais disponíveis (${paranormalPowers.length})`}
                </Text>
              </View>

              {/* Checkbox de ativação do item opcional */}
              <TouchableOpacity
                testID="levelup-transcend-checkbox"
                style={[
                  styles.checkboxRow,
                  {
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: wantToTranscendExtra ? '#8B5CF615' : colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: wantToTranscendExtra ? '#8B5CF6' : colors.border,
                    marginBottom: 10,
                  },
                ]}
                onPress={() => {
                  const next = !wantToTranscendExtra;
                  setWantToTranscendExtra(next);
                  if (!next) {
                    setSelectedParanormalPowerId(null);
                  }
                }}
              >
                <Ionicons
                  name={wantToTranscendExtra ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={wantToTranscendExtra ? '#8B5CF6' : colors.textSecondary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.checkboxText, { fontWeight: '700', color: wantToTranscendExtra ? '#8B5CF6' : colors.text }]}>
                    Desejo Transcender neste avanço (+1 Poder Paranormal adicional)
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                    {wantToTranscendExtra
                      ? 'Ativado: selecione o poder paranormal desejado abaixo. O ganho de Sanidade deste NEX será zerado (+0 SAN).'
                      : 'Desativado: nenhum poder paranormal extra será adicionado e seu ganho normal de Sanidade será mantido.'}
                  </Text>
                </View>
              </TouchableOpacity>

              {wantToTranscendExtra && (
                <>
                  <TextInput
                    style={styles.searchInput}
                    value={paranormalPowerSearch}
                    onChangeText={setParanormalPowerSearch}
                    placeholder="Pesquisar poderes paranormais por nome, resumo ou elemento..."
                    placeholderTextColor={colors.textMuted}
                  />

                  {/* Warning when paranormal power is selected */}
                  {selectedParanormalPowerId && !doNotIncreaseNex && (
                    <View style={styles.transcendWarningBox}>
                      <Ionicons name="eye" size={16} color="#8B5CF6" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.transcendWarningTitle}>Poder Paranormal (Transcender) Selecionado</Text>
                        <Text style={styles.transcendWarningText}>
                          Regra Oficial: ao Transcender, você recebe o poder escolhido mas não ganha Sanidade neste avanço de NEX (+0 SAN).
                        </Text>
                      </View>
                    </View>
                  )}

                  <View style={{ gap: 8, marginTop: 8 }}>
                    {displayedParanormalPowers.slice(0, 50).map((pow) => {
                      const isSel = pow.id === selectedParanormalPowerId;
                      const isNoPrereq = !pow.prerequisite || pow.prerequisite === 'Nenhum' || pow.prerequisite === '—';
                      const prereqStatus = isNoPrereq
                        ? { met: true, details: 'Nenhum', unmetDetails: [] as string[] }
                        : checkPrerequisite(pow.prerequisite, character, getEntityById, {
                            targetNex,
                            targetAttributes: effectiveAttrs,
                          });
                      const handleSelectParaPower = () => {
                        if (isSel) {
                          setSelectedParanormalPowerId(null);
                          setWantToTranscendExtra(false);
                          return;
                        }
                        const applyPara = () => {
                          setSelectedParanormalPowerId(pow.id);
                          setWantToTranscendExtra(true);
                        };
                        if (!prereqStatus.met) {
                          requestPrereqConfirm(
                            pow.name,
                            prereqStatus.unmetDetails || prereqStatus.details,
                            'power',
                            applyPara
                          );
                          return;
                        }
                        applyPara();
                      };
                      const openParaDetails = () =>
                        openEntityPreview(pow, {
                          primaryAction: {
                            label: isSel ? 'Poder Selecionado' : 'Escolher este Poder',
                            isSelected: isSel,
                            onPress: handleSelectParaPower,
                          },
                        });
                      return (
                        <TouchableOpacity
                          key={pow.id}
                          style={[styles.choiceCard, isSel && [styles.choiceCardActive, { borderColor: '#8B5CF6' }]]}
                          onPress={handleSelectParaPower}
                          onLongPress={openParaDetails}
                          delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                          testID={`levelup-para-power-${pow.id}`}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                              <Ionicons name="eye" size={14} color="#8B5CF6" />
                              <Text style={[styles.choiceCardTitle, isSel && { color: '#8B5CF6' }]}>
                                {pow.name}
                              </Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={[styles.badgeText, { color: '#8B5CF6', fontWeight: '700' }]}>
                                {pow.subCategory}{pow.element && pow.element !== 'Nenhum' ? ` • ${pow.element}` : ''}
                              </Text>
                              <TouchableOpacity
                                onPress={(e) => {
                                  e.stopPropagation?.();
                                  openParaDetails();
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                              </TouchableOpacity>
                            </View>
                          </View>
                          {Boolean(pow.prerequisite) && (
                            <View
                              style={[
                                styles.prereqRow,
                                !isNoPrereq && (prereqStatus.met ? styles.prereqRowMet : styles.prereqRowUnmet),
                              ]}
                            >
                              <Ionicons
                                name={
                                  isNoPrereq
                                    ? 'checkmark-circle-outline'
                                    : prereqStatus.met
                                    ? 'checkmark-circle'
                                    : 'alert-circle'
                                }
                                size={11}
                                color={
                                  isNoPrereq
                                    ? colors.textMuted
                                    : prereqStatus.met
                                    ? '#22C55E'
                                    : '#EF4444'
                                }
                              />
                              <Text
                                style={[
                                  styles.prereqText,
                                  {
                                    color: isNoPrereq
                                      ? colors.textMuted
                                      : prereqStatus.met
                                      ? '#22C55E'
                                      : '#EF4444',
                                  },
                                ]}
                                numberOfLines={2}
                              >
                                {isNoPrereq
                                  ? 'Pré-requisito: Nenhum'
                                  : prereqStatus.met
                                  ? `Pré-req: ${pow.prerequisite} (Atendido)`
                                  : `Pré-req: ${pow.prerequisite} (${prereqStatus.details})`}
                              </Text>
                            </View>
                          )}
                          <Text style={styles.choiceCardDesc}>{pow.summary || pow.description}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </View>
          )}

          {/* 3C. ESCOLHA DE PODER DE CLASSE OU PARANORMAL (Regra canônica oficial: 1 escolha com regra 5% desativada) */}
          {!isTranscendEvery5Enabled && (milestone.needsClassPower || doNotIncreaseNex) && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="flash-outline" size={20} color="#F59E0B" />
                <Text style={styles.sectionTitle}>
                  Escolha 1 Poder de Classe ou Paranormal
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Selecione um Poder de Classe ou Transcenda escolhendo um Poder Paranormal do compêndio.
              </Text>

              {/* Segmented Category Filter Tabs */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.powerTabsRow}>
                <TouchableOpacity
                  style={[styles.powerTabBtn, powerCategoryTab === 'all' && styles.powerTabBtnActive]}
                  onPress={() => setPowerCategoryTab('all')}
                >
                  <Text style={[styles.powerTabBtnText, powerCategoryTab === 'all' && styles.powerTabBtnTextActive]}>
                    Todos ({compatiblePowers.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.powerTabBtn, powerCategoryTab === 'class' && styles.powerTabBtnActive]}
                  onPress={() => setPowerCategoryTab('class')}
                >
                  <Ionicons name="shield-outline" size={12} color={powerCategoryTab === 'class' ? '#FFF' : colors.textMuted} />
                  <Text style={[styles.powerTabBtnText, powerCategoryTab === 'class' && styles.powerTabBtnTextActive]}>
                    Poderes de Classe ({classPowersCount})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.powerTabBtn, powerCategoryTab === 'paranormal' && [styles.powerTabBtnActive, { backgroundColor: '#8B5CF6', borderColor: '#8B5CF6' }]]}
                  onPress={() => setPowerCategoryTab('paranormal')}
                >
                  <Ionicons name="eye-outline" size={12} color={powerCategoryTab === 'paranormal' ? '#FFF' : '#8B5CF6'} />
                  <Text style={[styles.powerTabBtnText, powerCategoryTab === 'paranormal' && styles.powerTabBtnTextActive]}>
                    Poderes Paranormais ({paranormalPowersCount})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.powerTabBtn, powerCategoryTab === 'general' && styles.powerTabBtnActive]}
                  onPress={() => setPowerCategoryTab('general')}
                >
                  <Text style={[styles.powerTabBtnText, powerCategoryTab === 'general' && styles.powerTabBtnTextActive]}>
                    Gerais ({generalPowersCount})
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              <TextInput
                style={styles.searchInput}
                value={powerSearch}
                onChangeText={setPowerSearch}
                placeholder="Pesquisar poderes por nome, resumo ou elemento..."
                placeholderTextColor={colors.textMuted}
              />

              {/* Warning when paranormal power is selected */}
              {isSelectedPowerParanormal && !doNotIncreaseNex && (
                <View style={styles.transcendWarningBox}>
                  <Ionicons name="eye" size={16} color="#8B5CF6" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.transcendWarningTitle}>Poder Paranormal (Transcender) Selecionado</Text>
                    <Text style={styles.transcendWarningText}>
                      Regra Oficial: ao Transcender, você recebe o poder escolhido mas não ganha Sanidade neste avanço de NEX (+0 SAN).
                    </Text>
                  </View>
                </View>
              )}

              <View style={{ gap: 8, marginTop: 8 }}>
                {displayedPowers.slice(0, 50).map((pow) => {
                  const isSel = pow.id === selectedPowerId;
                  const isNoPrereq = !pow.prerequisite || pow.prerequisite === 'Nenhum' || pow.prerequisite === '—';
                  const prereqStatus = isNoPrereq
                    ? { met: true, details: 'Nenhum', unmetDetails: [] as string[] }
                    : checkPrerequisite(pow.prerequisite, character, getEntityById, {
                        targetNex,
                        targetAttributes: effectiveAttrs,
                      });
                  const isParanormal = (pow.subCategory || '').toLowerCase().includes('paranormal') ||
                    (pow.element && pow.element !== 'Nenhum' && !(pow.subCategory || '').toLowerCase().includes('combatente') && !(pow.subCategory || '').toLowerCase().includes('especialista') && !(pow.subCategory || '').toLowerCase().includes('ocultista'));

                  const handleSelectCombinedPower = () => {
                    if (isSel) {
                      setSelectedPowerId(null);
                      return;
                    }
                    if (!prereqStatus.met) {
                      requestPrereqConfirm(
                        pow.name,
                        prereqStatus.unmetDetails || prereqStatus.details,
                        'power',
                        () => setSelectedPowerId(pow.id)
                      );
                      return;
                    }
                    setSelectedPowerId(pow.id);
                  };

                  const openPowDetails = () =>
                    openEntityPreview(pow, {
                      primaryAction: {
                        label: isSel ? 'Poder Selecionado' : 'Escolher este Poder',
                        isSelected: isSel,
                        onPress: handleSelectCombinedPower,
                      },
                    });

                  return (
                    <TouchableOpacity
                      key={pow.id}
                      style={[styles.choiceCard, isSel && styles.choiceCardActive, isParanormal && isSel && { borderColor: '#8B5CF6' }]}
                      onPress={handleSelectCombinedPower}
                      onLongPress={openPowDetails}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      testID={`levelup-power-${pow.id}`}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                          {isParanormal ? (
                            <Ionicons name="eye" size={14} color="#8B5CF6" />
                          ) : (
                            <Ionicons name="flash" size={14} color="#F59E0B" />
                          )}
                          <Text style={[styles.choiceCardTitle, isSel && { color: isParanormal ? '#8B5CF6' : colors.primary }]}>
                            {pow.name}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[styles.badgeText, isParanormal ? { color: '#8B5CF6', fontWeight: '700' } : { color: colors.accent }]}>
                            {pow.subCategory}{pow.element && pow.element !== 'Nenhum' ? ` • ${pow.element}` : ''}
                          </Text>
                          <TouchableOpacity
                            onPress={(e) => {
                              e.stopPropagation?.();
                              openPowDetails();
                            }}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            testID={`levelup-power-info-${pow.id}`}
                          >
                            <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      {Boolean(pow.prerequisite) && (
                        <View
                          style={[
                            styles.prereqRow,
                            !isNoPrereq && (prereqStatus.met ? styles.prereqRowMet : styles.prereqRowUnmet),
                          ]}
                        >
                          <Ionicons
                            name={
                              isNoPrereq
                                ? 'checkmark-circle-outline'
                                : prereqStatus.met
                                ? 'checkmark-circle'
                                : 'alert-circle'
                            }
                            size={11}
                            color={
                              isNoPrereq
                                ? colors.textMuted
                                : prereqStatus.met
                                ? '#22C55E'
                                : '#EF4444'
                            }
                          />
                          <Text
                            style={[
                              styles.prereqText,
                              {
                                color: isNoPrereq
                                  ? colors.textMuted
                                  : prereqStatus.met
                                  ? '#22C55E'
                                  : '#EF4444',
                              },
                            ]}
                            numberOfLines={2}
                          >
                            {isNoPrereq
                              ? 'Pré-requisito: Nenhum'
                              : prereqStatus.met
                              ? `Pré-req: ${pow.prerequisite} (Atendido)`
                              : `Pré-req: ${pow.prerequisite} (${prereqStatus.details})`}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.choiceCardDesc}>{pow.summary || pow.description}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* 4. AUMENTO DE ATRIBUTO (+1) (NEX 20, 50, 80%) */}
          {!doNotIncreaseNex && milestone.needsAttributeIncrease && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="trending-up-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>Aumento de Atributo (+1)</Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Escolha um atributo para aumentar em +1 (limite máximo de 5).
              </Text>

              <View style={styles.attrBoostGrid}>
                {(['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((attr) => {
                  const current = character.attributes[attr];
                  const isSel = selectedAttrToBoost === attr;
                  const isMaxed = current >= 5;

                  return (
                    <TouchableOpacity
                      key={attr}
                      style={[
                        styles.attrBoostCard,
                        isSel && styles.attrBoostCardActive,
                        isMaxed && { opacity: 0.5 },
                      ]}
                      onPress={() => !isMaxed && setSelectedAttrToBoost(attr)}
                      disabled={isMaxed}
                    >
                      <Text style={[styles.attrBoostCode, isSel && { color: colors.primary }]}>
                        {attr}
                      </Text>
                      <Text style={styles.attrBoostVal}>
                        {current} {isSel ? `➔ ${current + 1}` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* 5. GRAU DE TREINAMENTO (VETERANO +10 OU EXPERT +15) */}
          {!doNotIncreaseNex && milestone.needsSkillTrainingIncrease && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="ribbon-outline" size={20} color={colors.accent} />
                <Text style={styles.sectionTitle}>
                  Grau de Treinamento: {milestone.skillTrainingTargetDegree === 15 ? 'Expert (+15)' : 'Veterano (+10)'}
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Promova até {milestone.skillTrainingQuota || 2} perícias treinadas para o próximo grau (+5).
                ({selectedSkillPromotions.length} / {milestone.skillTrainingQuota || 2} selecionadas)
              </Text>

              <View style={styles.skillsGrid}>
                {(() => {
                  const targetDeg = milestone.skillTrainingTargetDegree || 10;
                  const eligibleSkills = OFFICIAL_SKILLS_LIST.filter((sk) => {
                    const currentDeg = character.skills[sk.name]?.degree || 0;
                    return targetDeg === 10
                      ? currentDeg === 5
                      : currentDeg === 5 || currentDeg === 10;
                  });
                  if (eligibleSkills.length === 0) {
                    return (
                      <Text style={styles.sectionSubtitle}>
                        Nenhuma perícia elegível (Treinada) encontrada na ficha para promover neste patamar.
                      </Text>
                    );
                  }
                  return eligibleSkills.map((sk) => {
                    const currentDeg = character.skills[sk.name]?.degree || 0;
                    const nextDeg = Math.min(15, currentDeg + 5);
                    const isSel = selectedSkillPromotions.includes(sk.name);
                    const openSkillInfo = () =>
                      openSkillPreview(sk, {
                        primaryAction: {
                          label: isSel ? 'Promoção Selecionada' : `Promover ${sk.name}`,
                          isSelected: isSel,
                          onPress: () => toggleSkillPromotion(sk.name),
                        },
                      });

                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => toggleSkillPromotion(sk.name)}
                        onLongPress={openSkillInfo}
                        delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text style={[styles.skillItemName, { flex: 1 }, isSel && { color: colors.primary, fontWeight: '700' }]}>
                          {sk.name} (+{currentDeg} ➔ +{nextDeg})
                        </Text>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openSkillInfo();
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  });
                })()}
              </View>
            </View>
          )}

          {/* 6. AFINIDADE PARANORMAL (NEX 50%) */}
          {!doNotIncreaseNex && milestone.needsAffinityChoice && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="bonfire-outline" size={20} color="#EF4444" />
                <Text style={styles.sectionTitle}>Escolha sua Afinidade Paranormal</Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Ao atingir NEX 50%, sua mente e corpo se sintonizam com uma das entidades do Outro Lado.
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {(['Sangue', 'Morte', 'Conhecimento', 'Energia'] as ParanormalElement[]).map((el) => {
                  const isSel = selectedAffinity === el;
                  return (
                    <TouchableOpacity
                      key={el}
                      style={[styles.affinityPill, isSel && styles.affinityPillActive]}
                      onPress={() => setSelectedAffinity(el)}
                    >
                      <Text style={[styles.affinityPillText, isSel && styles.affinityPillTextActive]}>
                        {el}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* 7. NOVO RITUAL (OCULTISTA 25%, 55%, 85%) */}
          {!doNotIncreaseNex && milestone.needsRitualChoice && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  Aprender Novo Ritual (Até {milestone.maxRitualCircle}º Círculo)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Selecione um novo ritual do compêndio para adicionar à sua ficha.
              </Text>

              <TextInput
                style={styles.searchInput}
                value={ritualSearch}
                onChangeText={setRitualSearch}
                placeholder="Pesquisar rituais..."
                placeholderTextColor={colors.textMuted}
              />

              <View style={{ gap: 8, marginTop: 8 }}>
                {availableRituals
                  .filter(
                    (r) =>
                      !ritualSearch.trim() ||
                      r.name.toLowerCase().includes(ritualSearch.toLowerCase()) ||
                      (r.element || '').toLowerCase().includes(ritualSearch.toLowerCase())
                  )
                  .slice(0, 15)
                  .map((rit) => {
                    const isSel = rit.id === selectedRitualId;
                    const openRitualInfo = () =>
                      openEntityPreview(rit, {
                        primaryAction: {
                          label: isSel ? 'Ritual Selecionado' : 'Escolher este Ritual',
                          isSelected: isSel,
                          onPress: () => handleSelectRitual(rit),
                        },
                      });
                    return (
                      <TouchableOpacity
                        key={rit.id}
                        style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                        onPress={() => handleSelectRitual(rit)}
                        onLongPress={openRitualInfo}
                        delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                        testID={`levelup-ritual-${rit.id}`}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                            {rit.name}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={[styles.badgeText, { color: colors.accent }]}>
                              {rit.element} • {rit.circle}º Círculo
                            </Text>
                            <TouchableOpacity
                              onPress={(e) => {
                                e.stopPropagation?.();
                                openRitualInfo();
                              }}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              testID={`levelup-ritual-info-${rit.id}`}
                            >
                              <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                            </TouchableOpacity>
                          </View>
                        </View>
                        <Text style={styles.choiceCardDesc}>{rit.summary}</Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </View>
          )}

          {/* 8. SUGESTÃO DE PATENTE */}
          {!doNotIncreaseNex && milestone.recommendedRank && milestone.recommendedRank !== character.rank && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="medal-outline" size={20} color="#F59E0B" />
                <Text style={styles.sectionTitle}>Promoção de Patente Recomendada</Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Ao alcançar NEX {targetNex}%, a Ordo Realitas promove o agente para a patente de{' '}
                <Text style={{ fontWeight: '800', color: colors.text }}>
                  {milestone.recommendedRank}
                </Text>
                , aumentando os limites de itens e categorias no inventário.
              </Text>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setPromoteRank(!promoteRank)}
              >
                <Ionicons
                  name={promoteRank ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={colors.primary}
                />
                <Text style={styles.checkboxText}>
                  Promover patente para {milestone.recommendedRank} e atualizar limites
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableOpacity style={[styles.confirmBtn, { flex: 1 }]} onPress={handleConfirmLevelUp} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="arrow-up-circle" size={20} color="#FFF" />
            <Text style={styles.confirmBtnText}>{doNotIncreaseNex ? `Confirmar Poder (NEX ${currentNex}%)` : `Confirmar Evolução (${targetNex}%)`}</Text>
          </TouchableOpacity>
        </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <PrerequisiteAlertModal
        visible={!!prereqAlertData}
        entityName={prereqAlertData?.entityName || ''}
        unmetDetails={prereqAlertData?.unmetDetails || []}
        category={prereqAlertData?.category}
        onConfirm={() => prereqAlertData?.onConfirm()}
        onCancel={() => setPrereqAlertData(null)}
      />
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: Platform.OS === 'web' ? 'rgba(0, 0, 0, 0.72)' : colors.background,
      ...(Platform.OS === 'web' ? { alignItems: 'center' as const } : {}),
    },
    container: {
      flex: 1,
      width: '100%',
      ...(Platform.OS === 'web' ? { maxWidth: 640 } : {}),
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    closeBtn: {
      padding: 6,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    headerSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
      gap: 14,
    },
    levelBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    homebrewCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: '#8B5CF640',
    },
    homebrewTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },
    homebrewDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 15,
    },
    levelBadge: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    levelBadgeText: {
      fontSize: 15,
      fontWeight: '900',
      color: colors.text,
    },
    milestoneHeading: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    milestoneDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
    },
    unlockedAbilityCard: {
      marginTop: 10,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: '#F59E0B60',
    },
    unlockedAbilityHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    unlockedAbilityTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: '#F59E0B',
      flex: 1,
    },
    trackBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      backgroundColor: '#F59E0B20',
      borderWidth: 1,
      borderColor: '#F59E0B40',
    },
    trackBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#F59E0B',
    },
    unlockedAbilityDesc: {
      fontSize: 12,
      color: colors.text,
      lineHeight: 18,
    },
    unlockedUpgradeCard: {
      marginTop: 10,
      padding: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: `${colors.primary}60`,
    },
    unlockedUpgradeTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.primary,
      flex: 1,
    },
    classBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      backgroundColor: colors.surfaceHighlight,
      borderWidth: 1,
      borderColor: colors.border,
    },
    classBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    unlockedUpgradeDesc: {
      fontSize: 12,
      color: colors.text,
      lineHeight: 18,
    },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    sectionTitle: {
      flex: 1,
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    sectionSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 16,
      marginBottom: 10,
    },
    statGainsGrid: {
      flexDirection: 'row',
      gap: 8,
    },
    statGainCard: {
      flex: 1,
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
    },
    statGainLabel: {
      fontSize: 10,
      fontWeight: '700',
    },
    statGainVal: {
      fontSize: 15,
      fontWeight: '900',
      color: colors.text,
      marginTop: 2,
    },
    statGainFormula: {
      fontSize: 9,
      color: colors.textMuted,
      marginTop: 2,
      textAlign: 'center',
    },
    combatLimitsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 10,
      padding: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
    },
    combatLimitItem: {
      flex: 1,
    },
    combatLimitLabel: {
      fontSize: 10,
      color: colors.textSecondary,
    },
    combatLimitVal: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      marginTop: 2,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    checkboxText: {
      fontSize: 12,
      color: colors.text,
      flex: 1,
    },
    choiceCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 8,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    choiceCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceHighlight,
    },
    choiceCardTitle: {
      flex: 1,
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    choiceCardDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
    },
    trackAbilityBox: {
      marginTop: 8,
      padding: 8,
      borderRadius: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: '#F59E0B40',
      gap: 3,
    },
    trackAbilityTitle: {
      fontSize: 11,
      fontWeight: '700',
      color: '#F59E0B',
    },
    trackAbilityDesc: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 15,
    },
    badgeText: {
      fontSize: 10,
      color: colors.textMuted,
    },
    prereqRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
      marginBottom: 2,
      borderRadius: 4,
      alignSelf: 'flex-start',
    },
    prereqRowMet: {
      backgroundColor: 'rgba(34, 197, 94, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(34, 197, 94, 0.35)',
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    prereqRowUnmet: {
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.4)',
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    prereqText: {
      fontSize: 11,
      fontWeight: '700',
    },
    searchInput: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 12,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
    },
    attrBoostGrid: {
      flexDirection: 'row',
      gap: 6,
      marginTop: 8,
    },
    attrBoostCard: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    attrBoostCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceHighlight,
    },
    attrBoostCode: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    attrBoostVal: {
      fontSize: 14,
      fontWeight: '900',
      color: colors.text,
      marginTop: 2,
    },
    skillsGrid: {
      gap: 6,
      marginTop: 6,
    },
    skillItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 8,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    skillItemActive: {
      borderColor: colors.primary,
    },
    skillItemName: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    affinityPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    affinityPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    affinityPillText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    affinityPillTextActive: {
      color: '#FFF',
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    cancelBtn: {
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    cancelBtnText: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    confirmBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 8,
    },
    confirmBtnText: {
      fontSize: 14,
      color: '#FFF',
      fontWeight: '800',
    },
    powerTabsRow: {
      flexDirection: 'row',
      gap: 8,
      paddingVertical: 4,
      marginBottom: 8,
    },
    powerTabBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    powerTabBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    powerTabBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    powerTabBtnTextActive: {
      color: '#FFF',
    },
    transcendWarningBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: 'rgba(139, 92, 246, 0.12)',
      borderRadius: 8,
      padding: 10,
      borderWidth: 1,
      borderColor: '#8B5CF6',
      marginTop: 8,
    },
    transcendWarningTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: '#8B5CF6',
    },
    transcendWarningText: {
      fontSize: 11,
      color: colors.text,
      marginTop: 2,
      lineHeight: 15,
    },
    transcendRuleBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      backgroundColor: 'rgba(139, 92, 246, 0.15)',
      borderWidth: 1,
      borderColor: '#8B5CF6',
    },
    transcendRuleBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#8B5CF6',
    },
    onlyParanormalNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(139, 92, 246, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(139, 92, 246, 0.35)',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginTop: 8,
    },
    onlyParanormalNoticeText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.accent,
      flex: 1,
    },
  });
