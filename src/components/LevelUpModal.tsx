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
  CharacterInventoryItem,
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
  characterAlreadyHasPower,
  checkPrerequisite,
  checkRitualPrerequisites,
  detectVitalsModifiers,
  extractCanonicalSkillGrants,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getCanonicalSkillGrantBonus,
  getMaxRitualCircleForNex,
  getNexMilestone,
  getPeRoundLimit,
  getRitualDt,
  getSpecialTrainingBenefits,
  getSurvivorStage,
  getSurvivorStageMilestone,
  getTrackDescription,
  isPossuidoTrack,
  isSurvivorClass,
  OFFICIAL_SKILLS_LIST,
  parseSurvivorTrackAbilities,
  parseTrackAbilities,
  RANK_ITEM_LIMITS,
  SpecialTrainingTargetClass,
} from '../utils/progression';
import { resolveEffectiveCreditLimit } from '../utils/characterEffectiveStats';
import { useApp } from '../context/AppContext';
import { DEFAULT_LONG_PRESS_DELAY } from '../types/recordPreview';
import { summarizeAbility } from '../utils/abilitySummarizer';
import { inferAbilityCostFromText } from '../utils/abilityCost';
import { confirmAction } from '../utils/alert';
import PrerequisiteAlertModal from './PrerequisiteAlertModal';
import { HorizontalScrollView } from './HorizontalScrollView';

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

  const isSurvivor =
    isSurvivorClass(classEntity?.name || character?.classId) && (character?.nex ?? 0) === 0;
  const currentStage = getSurvivorStage(character);
  const targetStage = Math.min(5, currentStage + 1);

  const currentNex = character?.nex ?? 5;
  const targetNex = Math.min(99, currentNex + 5);
  const isAttributeMilestone = [20, 50, 80, 95].includes(targetNex);

  // Modo do Sobrevivente: subir estágio (2º ao 5º) ou Treinamento Especial (NEX 5%)
  const [survivorMode, setSurvivorMode] = useState<'stage' | 'special_training'>(
    currentStage >= 5 ? 'special_training' : 'stage'
  );
  const [survivorEspertoSkill, setSurvivorEspertoSkill] = useState<string | null>(null);
  const [survivorIntExtraSkill, setSurvivorIntExtraSkill] = useState<string | null>(null);
  const [entendidoSkills, setEntendidoSkills] = useState<string[]>([]);
  const [cicatrizadoElement, setCicatrizadoElement] = useState<
    'Sangue' | 'Morte' | 'Conhecimento' | 'Energia' | null
  >(null);

  // Treinamento Especial (Sobrevivente -> Classe Oficial NEX 5%)
  const [specialTargetClass, setSpecialTargetClass] =
    useState<SpecialTrainingTargetClass>('Combatente');
  const [specialChoiceGroupSkills, setSpecialChoiceGroupSkills] = useState<Record<number, string>>(
    {}
  );
  const [specialFreeSkills, setSpecialFreeSkills] = useState<string[]>([]);
  const [specialPeritoSkills, setSpecialPeritoSkills] = useState<string[]>([]);

  // Escolha de Atributo (+1)
  const [selectedAttrToBoost, setSelectedAttrToBoost] = useState<keyof CharacterAttributes | null>(
    null
  );
  const [attrIntExtraSkill, setAttrIntExtraSkill] = useState<string | null>(null);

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

  const effectiveSurvivorAttrs = useMemo(() => {
    const a: CharacterAttributes = {
      ...(character?.attributes || { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }),
    };
    if (isSurvivor && survivorMode === 'stage' && targetStage === 3 && selectedAttrToBoost) {
      a[selectedAttrToBoost] = Math.min(3, a[selectedAttrToBoost] + 1);
    }
    return a;
  }, [character?.attributes, isSurvivor, survivorMode, targetStage, selectedAttrToBoost]);

  // Ganhos vitais calculados com base nos atributos e modificadores do avanço
  const statIncreases = useMemo(() => {
    const vMods = character ? detectVitalsModifiers(character, getEntityById) : undefined;
    return calculateStatIncreases(classEntity?.name || 'Especialista', effectiveAttrs, vMods);
  }, [classEntity, effectiveAttrs, character, getEntityById]);

  // Ganhos retroativos de Vigor e atributo efetivo de PE (PRE, INT ou atributo do Monstruoso)
  const priorAdvances = Math.max(0, Math.floor(currentNex / 5));
  const peAttrKey = useMemo(() => {
    if (!character) return 'PRE';
    const vMods = detectVitalsModifiers(character, getEntityById);
    if (vMods.hasMonstruosoPeSwap && vMods.monstruosoPeAttrKey) return vMods.monstruosoPeAttrKey;
    if (vMods.hasRacionalidadeInflexivel) return 'INT';
    return 'PRE';
  }, [character, getEntityById]);
  const retroactivePv =
    isAttributeMilestone && !doNotIncreaseNex && selectedAttrToBoost === 'VIG' ? priorAdvances : 0;
  const retroactivePe =
    isAttributeMilestone && !doNotIncreaseNex && selectedAttrToBoost === peAttrKey ? priorAdvances : 0;

  // Trilha efetiva (seja a que o personagem já tinha ou a que selecionou neste modal)
  const effectiveTrack = useMemo(() => {
    const tid = selectedTrackId || character?.trackId;
    if (tid) {
      const match = allTracksList.find((t) => t.id === tid);
      if (match) return match;
    }
    return trackEntity;
  }, [selectedTrackId, character?.trackId, allTracksList, trackEntity]);

  const isPossuido = useMemo(
    () =>
      isPossuidoTrack(effectiveTrack?.id || character?.trackId) ||
      isPossuidoTrack(effectiveTrack?.name),
    [effectiveTrack?.id, effectiveTrack?.name, character?.trackId]
  );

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

  const survivorMilestone = useMemo(
    () => getSurvivorStageMilestone(targetStage, effectiveTrack),
    [targetStage, effectiveTrack]
  );

  const specialTrainingBenefits = useMemo(
    () => getSpecialTrainingBenefits(specialTargetClass, effectiveTrack?.name),
    [specialTargetClass, effectiveTrack?.name]
  );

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

  // Escolha de Novos Rituais (Ocultista em todo NEX / Graduado / Esotérico 4º Estágio / Treinamento Especial)
  const [selectedRitualIds, setSelectedRitualIds] = useState<string[]>([]);
  const [ritualSearch, setRitualSearch] = useState('');
  const [ritualElementFilter, setRitualElementFilter] = useState<
    'Todos' | 'Sangue' | 'Morte' | 'Conhecimento' | 'Energia' | 'Medo'
  >('Todos');
  const [showHigherCircleRituals, setShowHigherCircleRituals] = useState(false);

  // Seletores secundários de poderes (Feature #13) & Grimório Ritualístico (Graduado 40%)
  const [treinamentoSkills, setTreinamentoSkills] = useState<string[]>([]);
  const [focoSkill, setFocoSkill] = useState<string | null>(null);
  const [aprenderRitualId, setAprenderRitualId] = useState<string | null>(null);
  const [expansaoPowerId, setExpansaoPowerId] = useState<string | null>(null);
  const [grimorioRitualIds, setGrimorioRitualIds] = useState<string[]>([]);
  const [eleMeEnsinaSelection, setEleMeEnsinaSelection] = useState<string | null>(null);

  // Alerta permissivo de pré-requisitos não atendidos
  const [prereqAlertData, setPrereqAlertData] = useState<{
    entityName: string;
    unmetDetails: string[];
    category: 'power' | 'ritual';
    onConfirm: () => void;
    onCancel?: () => void;
  } | null>(null);

  const requestPrereqConfirm = (
    entityName: string,
    unmetDetails: string[] | string,
    category: 'power' | 'ritual',
    apply: () => void,
    onCancel?: () => void
  ) => {
    setPrereqAlertData({
      entityName,
      unmetDetails: Array.isArray(unmetDetails) ? unmetDetails : [unmetDetails],
      category,
      onConfirm: () => {
        apply();
        setPrereqAlertData(null);
      },
      onCancel,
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
    setSelectedRitualIds([]);
    setRitualElementFilter('Todos');
    setShowHigherCircleRituals(false);
    setTreinamentoSkills([]);
    setFocoSkill(null);
    setAprenderRitualId(null);
    setExpansaoPowerId(null);
    setGrimorioRitualIds([]);
    setEleMeEnsinaSelection(null);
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
    setSurvivorMode(getSurvivorStage(character) >= 5 ? 'special_training' : 'stage');
    setSurvivorEspertoSkill(null);
    setSurvivorIntExtraSkill(null);
    setAttrIntExtraSkill(null);
    setEntendidoSkills([]);
    setCicatrizadoElement(null);
    setSpecialTargetClass('Combatente');
    setSpecialChoiceGroupSkills({});
    setSpecialFreeSkills([]);
    setSpecialPeritoSkills([]);
    setIsTranscendEvery5Enabled(
      Boolean(character?.transcendEvery5Nex ?? userProfile?.transcendEvery5Nex)
    );
    setPromoteRank(
      Boolean(milestone.recommendedRank && character && milestone.recommendedRank !== character.rank)
    );
  }, [
    visible,
    character?.id,
    character?.nex,
    character?.survivorStage,
    character?.rank,
    userProfile?.transcendEvery5Nex,
  ]);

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
      selectedRitualIds.length > 0 ||
      survivorEspertoSkill !== null ||
      survivorIntExtraSkill !== null ||
      attrIntExtraSkill !== null ||
      entendidoSkills.length > 0 ||
      specialFreeSkills.length > 0 ||
      specialPeritoSkills.length > 0 ||
      Object.keys(specialChoiceGroupSkills).length > 0;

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
    selectedRitualIds,
    survivorEspertoSkill,
    survivorIntExtraSkill,
    attrIntExtraSkill,
    entendidoSkills,
    specialFreeSkills,
    specialPeritoSkills,
    specialChoiceGroupSkills,
    onClose,
  ]);

  // Trilhas compatíveis com a classe
  const compatibleTracks = useMemo(() => {
    const clsName = (classEntity?.name || '').toLowerCase();
    return allTracksList.filter((t) => {
      const tClass = (t.className || '').toLowerCase();
      const tSub = (t.subCategory || '').toLowerCase();
      const tName = t.name.toLowerCase();
      const isSurvTrack =
        tClass.includes('sobrevivente') ||
        tSub.includes('sobrevivente') ||
        tName.includes('sobrevivente');
      if (clsName.includes('sobrevivente')) {
        return isSurvTrack;
      }
      if (isSurvTrack) return false;
      // Performático (AS#03) é multiclasse oficial para Combatente, Especialista e Ocultista
      const isPerformatico =
        t.id === 'track__arquivos_secretos_03__combatente_performatico' ||
        tName.includes('performático') ||
        tName.includes('performatico');
      if (isPerformatico) {
        return (
          clsName.includes('combatente') ||
          clsName.includes('especialista') ||
          clsName.includes('ocultista')
        );
      }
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

  const isTranscenderPower = (p: CompendiumEntity) =>
    p.id === 'power__livro_base__transcender' || p.name.toLowerCase().includes('transcender');

  // Poderes de classe e gerais compatíveis (Possuído recebe apenas Transcender)
  const { classPowers, hiddenClassPowersCount } = useMemo(() => {
    const base = isPossuido
      ? allPowersList.filter(isTranscenderPower)
      : (() => {
          const clsName = (classEntity?.name || '').toLowerCase();
          return allPowersList.filter((p) => {
            const sub = (p.subCategory || '').toLowerCase();
            const isClass =
              sub.includes('combatente') ||
              sub.includes('especialista') ||
              sub.includes('ocultista');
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
        })();
    const filtered = base.filter((p) => !characterAlreadyHasPower(character, p));
    return {
      classPowers: filtered,
      hiddenClassPowersCount: base.length - filtered.length,
    };
  }, [allPowersList, classEntity, isPossuido, character]);

  // Poderes paranormais (Transcender)
  const { paranormalPowers, hiddenParanormalPowersCount } = useMemo(() => {
    const base = allPowersList.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass =
        sub.includes('combatente') ||
        sub.includes('especialista') ||
        sub.includes('ocultista');
      return sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
    });
    const filtered = base.filter((p) => !characterAlreadyHasPower(character, p));
    return {
      paranormalPowers: filtered,
      hiddenParanormalPowersCount: base.length - filtered.length,
    };
  }, [allPowersList, character]);

  // Opções para Possuído NEX 65% (Ele Me Ensina): Transcender/Paranormais ou 1º poder de outra trilha de Ocultista
  const eleMeEnsinaOptions = useMemo(() => {
    if (!isPossuido) return [];
    const normAb = (s?: string) =>
      (s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    const existingAbilityNames = (character?.abilities || []).map((ab) => normAb(ab.name));
    const options: Array<{
      id: string;
      title: string;
      badge: string;
      description: string;
      isTrackAbility?: boolean;
      trackAbilityTitle?: string;
      trackOrigin?: string;
    }> = [];
    for (const p of allPowersList) {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      const isPara = sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
      if (isTranscenderPower(p) || isPara) {
        if (characterAlreadyHasPower(character, p)) continue;
        options.push({
          id: p.id,
          title: p.name,
          badge: p.element && p.element !== 'Nenhum' ? `Paranormal • ${p.element}` : 'Transcender',
          description: p.summary || p.description || '',
        });
      }
    }
    for (const trk of allTracksList) {
      const tCls = `${trk.className || ''} ${trk.subCategory || ''} ${trk.name || ''}`.toLowerCase();
      if (!tCls.includes('ocultista') || isPossuidoTrack(trk.id) || isPossuidoTrack(trk.name)) {
        continue;
      }
      const ab10 = parseTrackAbilities(trk.description || '')[10];
      if (ab10) {
        const ab10Norm = normAb(ab10.title);
        if (ab10Norm && existingAbilityNames.some((n) => n === ab10Norm || n.startsWith(`${ab10Norm} (`))) {
          continue;
        }
        options.push({
          id: `track10__${trk.id}`,
          title: `${ab10.title} (${trk.name.replace(/\s*\(Ocultista\)/i, '')})`,
          badge: 'Trilha Ocultista (10%)',
          description: ab10.description.replace(/\s+/g, ' ').trim(),
          isTrackAbility: true,
          trackAbilityTitle: ab10.title,
          trackOrigin: trk.name,
        });
      }
    }
    return options;
  }, [isPossuido, allPowersList, allTracksList, character]);

  // Separação combinada para a regra oficial desativada (Poder de Classe OU Paranormal)
  const {
    compatiblePowers,
    classPowersCount,
    paranormalPowersCount,
    generalPowersCount,
    hiddenCompatiblePowersCount,
  } = useMemo(() => {
    if (isPossuido) {
      const base = allPowersList.filter(isTranscenderPower);
      const list = base.filter((p) => !characterAlreadyHasPower(character, p));
      return {
        compatiblePowers: list,
        classPowersCount: list.length,
        paranormalPowersCount: list.length,
        generalPowersCount: 0,
        hiddenCompatiblePowersCount: base.length - list.length,
      };
    }

    const clsName = (classEntity?.name || '').toLowerCase();
    let classCount = 0;
    let paranormalCount = 0;
    let generalCount = 0;
    let hiddenCount = 0;

    const list = allPowersList.filter((p) => {
      const sub = (p.subCategory || '').toLowerCase();
      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
      const isParanormal = sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');

      if (isClass) {
        const matchesClass =
          (clsName.includes('combatente') && sub.includes('combatente')) ||
          (clsName.includes('especialista') && sub.includes('especialista')) ||
          (clsName.includes('ocultista') && sub.includes('ocultista'));
        if (!matchesClass) {
          return false;
        }
        if (characterAlreadyHasPower(character, p)) {
          hiddenCount++;
          return false;
        }
        classCount++;
        return true;
      }

      if (characterAlreadyHasPower(character, p)) {
        hiddenCount++;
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
      hiddenCompatiblePowersCount: hiddenCount,
    };
  }, [allPowersList, classEntity, isPossuido, character]);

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
      if (!isPossuido) {
        const sub = (p.subCategory || '').toLowerCase();
        const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
        const isParanormal = sub.includes('paranormal') || (!isClass && p.element && p.element !== 'Nenhum');
        const isGeneral = !isClass && !isParanormal;

        if (powerCategoryTab === 'class' && !isClass) return false;
        if (powerCategoryTab === 'paranormal' && !isParanormal) return false;
        if (powerCategoryTab === 'general' && !isGeneral) return false;
      }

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
  }, [compatiblePowers, powerCategoryTab, powerSearch, isPossuido]);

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

  // Rituais: ordenados por círculo; filtrados por círculo máximo por padrão (com opção de exibir superiores)
  const availableRituals = useMemo(() => {
    return [...allRitualsList].sort((a, b) => (a.circle || 1) - (b.circle || 1));
  }, [allRitualsList]);

  const ritualQuota = isSurvivor
    ? survivorMode === 'special_training'
      ? specialTrainingBenefits.ritualsToChoose
      : survivorMilestone.needsRitualChoice
      ? 1
      : 0
    : milestone.ritualChoicesCount || 1;

  const toggleRitualSelection = (ritId: string, quota: number) => {
    setSelectedRitualIds((prev) => {
      if (prev.includes(ritId)) {
        return prev.filter((id) => id !== ritId);
      }
      if (prev.length >= quota) {
        return [...prev.slice(1), ritId];
      }
      return [...prev, ritId];
    });
  };

  const handleSelectRitual = (
    rit: CompendiumEntity,
    maxCircle: number = milestone.maxRitualCircle || 1,
    quota: number = ritualQuota || 1
  ) => {
    if (!character) return;
    if ((character.entityIds || []).includes(rit.id)) {
      return;
    }
    if (selectedRitualIds.includes(rit.id)) {
      toggleRitualSelection(rit.id, quota);
      return;
    }
    const res = checkRitualPrerequisites(
      rit,
      character,
      maxCircle,
      getEntityById,
      {
        targetNex: isSurvivor ? (survivorMode === 'special_training' ? 5 : 0) : targetNex,
        targetAttributes: isSurvivor ? effectiveSurvivorAttrs : effectiveAttrs,
      }
    );
    if (!res.met) {
      requestPrereqConfirm(rit.name, res.unmetDetails, 'ritual', () =>
        toggleRitualSelection(rit.id, quota)
      );
      return;
    }
    toggleRitualSelection(rit.id, quota);
  };

  const toggleEntendidoSkill = (skillName: string) => {
    setEntendidoSkills((prev) => {
      if (prev.includes(skillName)) return prev.filter((s) => s !== skillName);
      if (prev.length >= 2) return [...prev.slice(1), skillName];
      return [...prev, skillName];
    });
  };

  const toggleSpecialFreeSkill = (skillName: string, quota: number) => {
    setSpecialFreeSkills((prev) => {
      if (prev.includes(skillName)) return prev.filter((s) => s !== skillName);
      if (prev.length >= quota) return [...prev.slice(1), skillName];
      return [...prev, skillName];
    });
  };

  const toggleSpecialPeritoSkill = (skillName: string) => {
    setSpecialPeritoSkills((prev) => {
      if (prev.includes(skillName)) return prev.filter((s) => s !== skillName);
      if (prev.length >= 2) return [...prev.slice(1), skillName];
      return [...prev, skillName];
    });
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
    if (!character) return currentVitals;
    if (isSurvivor) {
      if (survivorMode === 'stage') {
        const hypotheticalSurvivor: CharacterSheet = {
          ...character,
          nex: 0,
          survivorStage: targetStage,
          trackId: selectedTrackId || character.trackId,
          attributes: effectiveSurvivorAttrs,
        };
        return calculateCharacterVitals(hypotheticalSurvivor, getEntityById);
      }
      return currentVitals;
    }
    if (doNotIncreaseNex) {
      if (chosenPowerIds.length === 0) return currentVitals;
      const hypotheticalNoNexChar: CharacterSheet = {
        ...character,
        nex: currentNex,
        entityIds: [
          ...(character.entityIds || []),
          ...chosenPowerIds.filter((pid) => !(character.entityIds || []).includes(pid)),
        ],
      };
      return calculateCharacterVitals(hypotheticalNoNexChar, getEntityById);
    }
    const hypotheticalChar: CharacterSheet = {
      ...character,
      nex: targetNex,
      trackId: selectedTrackId || character.trackId,
      attributes: effectiveAttrs,
      affinity: selectedAffinity,
      entityIds: [
        ...(character.entityIds || []),
        ...chosenPowerIds.filter((pid) => !(character.entityIds || []).includes(pid)),
      ],
    };
    return calculateCharacterVitals(hypotheticalChar, getEntityById);
  }, [
    character,
    isSurvivor,
    survivorMode,
    targetStage,
    selectedTrackId,
    effectiveSurvivorAttrs,
    targetNex,
    effectiveAttrs,
    selectedAffinity,
    chosenPowerIds,
    doNotIncreaseNex,
    currentVitals,
    getEntityById,
  ]);

  const isPdMode = Boolean(character?.useDeterminationPoints);
  const specialHasUniversitario = useMemo(() => {
    if (!character) return false;
    return Boolean(detectVitalsModifiers(character, getEntityById).hasUniversitario);
  }, [character, getEntityById]);
  const specialTargetPeRound = getPeRoundLimit(5) + (specialHasUniversitario ? 1 : 0);
  const specialTargetDt = 10 + getPeRoundLimit(5) + (character?.attributes?.PRE ?? 1);

  const pvDelta =
    isSurvivor && survivorMode === 'special_training'
      ? specialTrainingBenefits.pvBonus
      : Math.max(0, targetVitals.pvMax - currentVitals.pvMax);
  const peDelta =
    isSurvivor && survivorMode === 'special_training'
      ? specialTrainingBenefits.peBonus
      : Math.max(0, targetVitals.peMax - currentVitals.peMax);
  const pdDelta =
    isSurvivor && survivorMode === 'special_training'
      ? specialTrainingBenefits.pdBonus
      : Math.max(0, targetVitals.pdMax - currentVitals.pdMax);
  const isVitimaOrigin = useMemo(() => {
    const oNorm = (character?.originId || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return oNorm.includes('vitima');
  }, [character?.originId]);
  const sanDelta =
    isSurvivor && survivorMode === 'special_training'
      ? specialTrainingBenefits.sanBonus
      : !isSurvivor && doNotIncreaseNex
      ? Math.max(0, targetVitals.sanMax - currentVitals.sanMax)
      : !isSurvivor && isSelectedPowerParanormal
      ? isVitimaOrigin
        ? 1
        : 0
      : Math.max(0, targetVitals.sanMax - currentVitals.sanMax);

  const specialOcultistaDuplicateCount = useMemo(() => {
    if (!character || specialTargetClass !== 'Ocultista') return 0;
    return specialTrainingBenefits.mandatorySkills.filter(
      (sk) => (character.skills?.[sk]?.degree || 0) >= 5
    ).length;
  }, [character, specialTargetClass, specialTrainingBenefits.mandatorySkills]);

  const specialFreeQuota =
    specialTargetClass === 'Ocultista'
      ? specialTrainingBenefits.freeChoicesCount + specialOcultistaDuplicateCount
      : specialTrainingBenefits.freeChoicesCount;

  // Confirmar e aplicar a evolução
  const handleConfirmLevelUp = async () => {
    if (!character) return;

    const basePdMax = character.pdMax ?? currentVitals.pdMax;
    const basePdCurrent = character.pdCurrent ?? basePdMax;

    // FLUXO 1: SOBREVIVENTE SUBINDO DE ESTÁGIO (2º AO 5º ESTÁGIO, SH p. 31-32)
    if (isSurvivor && survivorMode === 'stage') {
      const updatedAttrs = { ...character.attributes };
      if (targetStage === 3 && selectedAttrToBoost) {
        updatedAttrs[selectedAttrToBoost] = Math.min(3, updatedAttrs[selectedAttrToBoost] + 1);
      }

      const nextPvMax = character.pvMax + pvDelta;
      const nextPeMax = character.peMax + peDelta;
      const nextSanMax = character.sanMax + sanDelta;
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

      let updatedSkills: Record<string, CharacterSkillEntry> = { ...character.skills };
      if (targetStage === 2 && survivorMilestone.needsExtraSkillChoice && survivorEspertoSkill) {
        updatedSkills = applyCanonicalSkillGrant(updatedSkills, survivorEspertoSkill);
      }
      if (targetStage === 3 && selectedAttrToBoost === 'INT' && survivorIntExtraSkill) {
        updatedSkills = applyCanonicalSkillGrant(updatedSkills, survivorIntExtraSkill);
      }

      const nextEntityIds = [...(character.entityIds || [])];
      if (targetStage === 4 && survivorMilestone.needsRitualChoice) {
        selectedRitualIds.slice(0, 1).forEach((rid) => {
          if (!nextEntityIds.includes(rid)) {
            nextEntityIds.push(rid);
          }
        });
      }

      const nextAbilities: CharacterAbility[] = [...(character.abilities || [])];
      if (targetStage === 2 && survivorMilestone.trackAbility) {
        nextAbilities.push({
          id: `ab_surv_track_2_${Date.now()}`,
          name: `${survivorMilestone.trackAbility.title} (2º Estágio)`,
          cost: inferAbilityCostFromText(survivorMilestone.trackAbility.description),
          originPage: effectiveTrack?.name || 'Trilha de Sobrevivente',
          description: summarizeAbility(
            survivorMilestone.trackAbility.title,
            survivorMilestone.trackAbility.description
          ),
          type: 'habilidade',
        });
      }
      if (targetStage === 4 && survivorMilestone.trackAbility) {
        if (survivorMilestone.needsEntendidoChoices) {
          const chosenList = entendidoSkills.join(', ') || 'Duas perícias treinadas';
          nextAbilities.push({
            id: `ab_surv_track_4_${Date.now()}`,
            name: `Entendido: ${chosenList} (4º Estágio)`,
            cost: '1 PE',
            originPage: effectiveTrack?.name || 'Esperto (Sobrevivente)',
            description: `Perícias escolhidas: ${chosenList}. ${summarizeAbility(
              survivorMilestone.trackAbility.title,
              survivorMilestone.trackAbility.description
            )}`,
            type: 'habilidade',
          });
        } else {
          nextAbilities.push({
            id: `ab_surv_track_4_${Date.now()}`,
            name: `${survivorMilestone.trackAbility.title} (4º Estágio)`,
            cost: inferAbilityCostFromText(survivorMilestone.trackAbility.description),
            originPage: effectiveTrack?.name || 'Trilha de Sobrevivente',
            description: summarizeAbility(
              survivorMilestone.trackAbility.title,
              survivorMilestone.trackAbility.description
            ),
            type: 'habilidade',
          });
        }
      }
      if (targetStage === 5 && survivorMilestone.grantsCicatrizado) {
        nextAbilities.push({
          id: `ab_surv_5_${Date.now()}`,
          name: 'Cicatrizado (5º Estágio)',
          cost: 'Reação',
          originPage: 'Sobrevivendo ao Horror p. 32',
          description: cicatrizadoElement
            ? `Elemento do trauma: ${cicatrizadoElement}. Você carrega marcas permanentes do Outro Lado e pode gastar 2 PE como reação para mitigar efeitos ligados ao seu trauma paranormal.`
            : 'Você sobreviveu a horrores extremos e desenvolveu cicatrizes que fortalecem sua resistência diante do Outro Lado.',
          type: 'habilidade',
        });
      }

      const updatedSheet: CharacterSheet = {
        ...character,
        nex: 0,
        survivorStage: targetStage,
        rank: character.rank || 'Civil',
        trackId: selectedTrackId || character.trackId,
        peRound: targetVitals.peRound || 1,
        dtRituals: targetVitals.dtRituals,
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
        updatedAt: new Date().toISOString(),
      };

      await onApplyLevelUp(updatedSheet);
      onClose();
      return;
    }

    // FLUXO 2: TREINAMENTO ESPECIAL (SOBREVIVENTE -> CLASSE OFICIAL NEX 5%, SH p. 33)
    if (isSurvivor && survivorMode === 'special_training') {
      const benefits = specialTrainingBenefits;
      const targetClassIdMap: Record<SpecialTrainingTargetClass, string> = {
        Combatente: 'class__livro_base__combatente',
        Especialista: 'class__livro_base__especialista',
        Ocultista: 'class__livro_base__ocultista',
      };
      const newClassId = targetClassIdMap[specialTargetClass];

      const nextPvMax = character.pvMax + benefits.pvBonus;
      const nextPeMax = character.peMax + benefits.peBonus;
      const nextSanMax = character.sanMax + benefits.sanBonus;
      const nextPdMax = basePdMax + benefits.pdBonus;

      const nextPvCurrent = applyToCurrent
        ? Math.min(nextPvMax, character.pvCurrent + benefits.pvBonus)
        : character.pvCurrent;
      const nextPeCurrent = applyToCurrent
        ? Math.min(nextPeMax, character.peCurrent + benefits.peBonus)
        : character.peCurrent;
      const nextSanCurrent = applyToCurrent
        ? Math.min(nextSanMax, character.sanCurrent + benefits.sanBonus)
        : character.sanCurrent;
      const nextPdCurrent = applyToCurrent
        ? Math.min(nextPdMax, basePdCurrent + benefits.pdBonus)
        : basePdCurrent;

      let updatedSkills: Record<string, CharacterSkillEntry> = { ...character.skills };
      if (specialTargetClass === 'Combatente') {
        Object.values(specialChoiceGroupSkills).forEach((sk) => {
          if (sk) updatedSkills = applyCanonicalSkillGrant(updatedSkills, sk);
        });
      } else if (specialTargetClass === 'Especialista') {
        specialFreeSkills.forEach((sk) => {
          updatedSkills = applyCanonicalSkillGrant(updatedSkills, sk);
        });
      } else if (specialTargetClass === 'Ocultista') {
        benefits.mandatorySkills.forEach((sk) => {
          if ((updatedSkills[sk]?.degree || 0) === 0) {
            updatedSkills = applyCanonicalSkillGrant(updatedSkills, sk);
          }
        });
        specialFreeSkills.forEach((sk) => {
          updatedSkills = applyCanonicalSkillGrant(updatedSkills, sk);
        });
      }

      const nextEntityIds = [...(character.entityIds || [])];
      if (specialTargetClass === 'Ocultista') {
        selectedRitualIds.slice(0, 3).forEach((rid) => {
          if (!nextEntityIds.includes(rid)) {
            nextEntityIds.push(rid);
          }
        });
      }

      let nextAbilities: CharacterAbility[] = [...(character.abilities || [])];
      if (benefits.replacesAbilityName) {
        const repNorm = benefits.replacesAbilityName
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        nextAbilities = nextAbilities.filter(
          (ab) =>
            !ab.name
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .includes(repNorm)
        );
      }

      if (specialTargetClass === 'Combatente') {
        const hasDiscount = benefits.replacesAbilityName === 'Pancada Forte';
        nextAbilities.push({
          id: `ab_special_combatente_${Date.now()}`,
          name: 'Ataque Especial (NEX 5%)',
          cost: hasDiscount ? '1 PE' : '2 PE',
          originPage: 'Livro Base p. 26 (Treinamento Especial)',
          description: hasDiscount
            ? 'Custo reduzido em -1 PE pela substituição de Pancada Forte: gaste 1 PE para receber +5 no teste de ataque ou na rolagem de dano.'
            : summarizeAbility(
                'Ataque Especial',
                'Quando faz um ataque, você pode gastar 2 PE para receber +5 no teste de ataque ou na rolagem de dano.'
              ),
          type: 'habilidade',
        });
      } else if (specialTargetClass === 'Especialista') {
        const hasDiscount = benefits.replacesAbilityName === 'Entendido';
        const peritoList = specialPeritoSkills.join(', ') || 'Duas perícias';
        nextAbilities.push({
          id: `ab_special_esp_1_${Date.now()}`,
          name: 'Eclético (NEX 5%)',
          cost: '2 PE',
          originPage: 'Livro Base p. 30 (Treinamento Especial)',
          description: summarizeAbility(
            'Eclético',
            'Quando faz um teste de uma perícia, você pode gastar 2 PE para receber os benefícios de ser treinado nesta perícia.'
          ),
          type: 'habilidade',
        });
        nextAbilities.push({
          id: `ab_special_esp_2_${Date.now()}`,
          name: `Perito: ${peritoList} (NEX 5%)`,
          cost: hasDiscount ? '1 PE' : '2 PE',
          originPage: 'Livro Base p. 30 (Treinamento Especial)',
          description: hasDiscount
            ? `Perícias escolhidas: ${peritoList}. Custo reduzido em -1 PE pela substituição de Entendido: gaste 1 PE para somar +1d6 no resultado do teste.`
            : `Perícias escolhidas (${peritoList}). Ao fazer um teste de uma delas, você pode gastar 2 PE para somar +1d6 no resultado.`,
          type: 'habilidade',
        });
      } else if (specialTargetClass === 'Ocultista') {
        nextAbilities.push({
          id: `ab_special_ocultista_${Date.now()}`,
          name: 'Escolhido pelo Outro Lado (NEX 5%)',
          cost: 'Passiva',
          originPage: 'Livro Base p. 34 (Treinamento Especial)',
          description: summarizeAbility(
            'Escolhido pelo Outro Lado',
            'Você aprende 3 rituais de 1º círculo (mantendo eventuais rituais prévios de Iniciado) e passa a aprender um novo ritual a cada avanço de NEX.'
          ),
          type: 'habilidade',
        });
      }

      const hasMagnata = extractPassiveAbilitySkillAndDefenseBonuses(
        character,
        getEntityById
      ).hasMagnata;
      const updatedSheet: CharacterSheet = {
        ...character,
        classId: newClassId,
        trackId: '',
        nex: 5,
        survivorStage: undefined,
        rank: 'Recruta',
        creditLimit: resolveEffectiveCreditLimit('Recruta', undefined, hasMagnata),
        itemLimits: { cat1: 2, cat2: 0, cat3: 0, cat4: 0 },
        peRound: specialTargetPeRound,
        dtRituals: specialTargetDt,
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
        updatedAt: new Date().toISOString(),
      };

      await onApplyLevelUp(updatedSheet);
      onClose();
      return;
    }

    // FLUXO 3: EVOLUÇÃO PADRÃO POR NEX
    const updatedAttrs = { ...character.attributes };
    if (milestone.needsAttributeIncrease && !doNotIncreaseNex && selectedAttrToBoost) {
      updatedAttrs[selectedAttrToBoost] = Math.min(5, updatedAttrs[selectedAttrToBoost] + 1);
    }

    const effectiveNex = doNotIncreaseNex ? currentNex : targetNex;
    const newPeRound = doNotIncreaseNex
      ? Math.max(character.peRound || 1, targetVitals.peRound)
      : targetVitals.peRound;
    const newDt = doNotIncreaseNex
      ? Math.max(character.dtRituals || 13, targetVitals.dtRituals)
      : targetVitals.dtRituals;

    const nextPvMax = character.pvMax + pvDelta;
    const nextPeMax = character.peMax + peDelta;
    const nextSanMax =
      !doNotIncreaseNex && targetVitals.sanMax === 1 ? 1 : character.sanMax + sanDelta;
    const nextPdMax = basePdMax + pdDelta;

    const nextPvCurrent = applyToCurrent
      ? Math.min(nextPvMax, character.pvCurrent + pvDelta)
      : character.pvCurrent;
    const nextPeCurrent = applyToCurrent
      ? Math.min(nextPeMax, character.peCurrent + peDelta)
      : character.peCurrent;
    const nextSanCurrent =
      nextSanMax === 1
        ? Math.min(1, character.sanCurrent)
        : applyToCurrent
        ? Math.min(nextSanMax, character.sanCurrent + sanDelta)
        : character.sanCurrent;
    const nextPdCurrent = applyToCurrent
      ? Math.min(nextPdMax, basePdCurrent + pdDelta)
      : basePdCurrent;

    // Perícias atualizadas (apenas quando o patamar concede grau de treinamento e o NEX avança)
    let updatedSkills: Record<string, CharacterSkillEntry> = { ...(character.skills || {}) };
    if (
      milestone.needsAttributeIncrease &&
      !doNotIncreaseNex &&
      selectedAttrToBoost === 'INT' &&
      attrIntExtraSkill
    ) {
      updatedSkills = applyCanonicalSkillGrant(updatedSkills, attrIntExtraSkill);
    }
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

    // Treinamento em Perícia (seletor secundário de 2 perícias)
    if (
      chosenPowerIds.includes('power__livro_base__treinamento_em_pericia') &&
      treinamentoSkills.length > 0
    ) {
      treinamentoSkills.slice(0, 2).forEach((skName) => {
        const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
        const nextDegree = Math.min(15, (existing.degree || 0) + 5);
        updatedSkills[skName] = {
          ...existing,
          degree: nextDegree as TrainingDegree,
        };
      });
    }

    const normTrackConfirm = `${effectiveTrack?.id || ''} ${effectiveTrack?.name || ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    // Exorcista NEX 40%: Poder da Fé -> promove Religião para Veterano (mínimo grau 10)
    if (
      !doNotIncreaseNex &&
      targetNex === 40 &&
      (effectiveTrack?.id === 'track__sobrevivendo_ao_horror__ocultista_exorcista' ||
        normTrackConfirm.includes('exorcista'))
    ) {
      const existingRel = updatedSkills['Religião'] || { degree: 0, bonus: 0 };
      updatedSkills['Religião'] = {
        ...existingRel,
        degree: Math.max(10, existingRel.degree || 0) as TrainingDegree,
      };
    }

    // Atualiza bônus de perícias concedidos por vitais/poderes (Fortitude, Vontade, Sensitivo etc.)
    if (targetVitals.skillBonuses) {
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
        const alreadyTrainedBonus = getCanonicalSkillGrantBonus(src.desc, src.name, sk);
        grantedSkills = applyCanonicalSkillGrant(grantedSkills, sk, alreadyTrainedBonus);
      });
    });
    Object.assign(updatedSkills, grantedSkills);

    // Entidades vinculadas do compêndio
    const nextEntityIds = [...character.entityIds];
    const pushEntityIdAllowingTranscender = (pid: string | null) => {
      if (!pid) return;
      const allowDuplicate = pid.toLowerCase().includes('transcender');
      if (allowDuplicate || !nextEntityIds.includes(pid)) {
        nextEntityIds.push(pid);
      }
    };
    if (isTranscendEvery5Enabled) {
      pushEntityIdAllowingTranscender(selectedClassPowerId);
      if (wantToTranscendExtra) {
        pushEntityIdAllowingTranscender(selectedParanormalPowerId);
      }
    } else {
      pushEntityIdAllowingTranscender(selectedPowerId);
    }
    if (!doNotIncreaseNex) {
      selectedRitualIds.forEach((rid) => {
        if (!nextEntityIds.includes(rid)) {
          nextEntityIds.push(rid);
        }
      });
    }

    // Seletores secundários de poderes (Aprender Ritual / Expansão de Conhecimento)
    if (
      chosenPowerIds.includes('power__livro_base__aprender_ritual') &&
      aprenderRitualId &&
      !nextEntityIds.includes(aprenderRitualId)
    ) {
      nextEntityIds.push(aprenderRitualId);
    }
    if (
      chosenPowerIds.includes('power__livro_base__expansao_de_conhecimento') &&
      expansaoPowerId &&
      !nextEntityIds.includes(expansaoPowerId)
    ) {
      nextEntityIds.push(expansaoPowerId);
    }

    // Habilidades & Inventário
    const nextAbilities: CharacterAbility[] = [...(character.abilities || [])];
    const nextInventory: CharacterInventoryItem[] = [...(character.inventory || [])];

    if (
      chosenPowerIds.includes('power__sobrevivendo_ao_horror__foco_em_pericia') &&
      focoSkill
    ) {
      nextAbilities.push({
        id: `ab_foco_pericia_${Date.now()}`,
        name: `Foco em Perícia (${focoSkill})`,
        cost: 'Passiva',
        originPage: 'Sobrevivendo ao Horror',
        description: `Concede +1d20 em testes de ${focoSkill}.`,
        type: 'poder',
      });
    }

    // Possuído NEX 65% (Ele Me Ensina): poder paranormal ou 1º poder de outra trilha de Ocultista
    if (!doNotIncreaseNex && isPossuido && targetNex === 65 && eleMeEnsinaSelection) {
      const chosenOpt = eleMeEnsinaOptions.find((o) => o.id === eleMeEnsinaSelection);
      if (chosenOpt?.isTrackAbility) {
        nextAbilities.push({
          id: `ab_ele_me_ensina_${Date.now()}`,
          name: `${chosenOpt.trackAbilityTitle || chosenOpt.title} (Ele Me Ensina)`,
          cost: inferAbilityCostFromText(chosenOpt.description),
          originPage: chosenOpt.trackOrigin || 'Ele Me Ensina (Possuído 65%)',
          description: chosenOpt.description,
          type: 'habilidade',
        });
      } else {
        const allowDuplicate = eleMeEnsinaSelection.toLowerCase().includes('transcender');
        if (allowDuplicate || !nextEntityIds.includes(eleMeEnsinaSelection)) {
          nextEntityIds.push(eleMeEnsinaSelection);
        }
      }
    }

    // Graduado NEX 40%: Grimório Ritualístico (rituais extras opcionais + item automático no inventário)
    if (!doNotIncreaseNex && targetNex === 40 && normTrackConfirm.includes('graduado')) {
      grimorioRitualIds.forEach((rid) => {
        if (!nextEntityIds.includes(rid)) {
          nextEntityIds.push(rid);
        }
      });
      if (!nextInventory.some((it) => /grim[oó]rio/i.test(it.name))) {
        const chosenNames = grimorioRitualIds
          .map((rid) => allRitualsList.find((r) => r.id === rid)?.name)
          .filter(Boolean)
          .join(', ');
        nextInventory.push({
          id: `inv_grimorio_ritualistico_${Date.now()}`,
          name: 'Grimório Ritualístico',
          category: '0',
          spaces: 1,
          quantity: 1,
          equipped: true,
          itemType: 'geral',
          subCategoryGroup: 'paranormal',
          details: chosenNames
            ? `Grimório Ritualístico (Graduado 40%). Rituais registrados: ${chosenNames}.`
            : 'Grimório Ritualístico (Graduado 40%) para armazenar rituais aprendidos.',
        });
      }
    }

    // Lâmina Paranormal NEX 10%: vincula Amaldiçoar Arma automaticamente
    if (
      !doNotIncreaseNex &&
      targetNex === 10 &&
      (effectiveTrack?.id === 'track__livro_base__ocultista_lamina_paranormal' ||
        normTrackConfirm.includes('lamina paranormal'))
    ) {
      const amaldicoarId = 'ritual__livro_base__amaldicoar_arma';
      if (!nextEntityIds.includes(amaldicoarId)) {
        nextEntityIds.push(amaldicoarId);
      }
    }

    // Criptologista do Oculto NEX 10%: vincula Criar Selo se disponível
    if (
      !doNotIncreaseNex &&
      targetNex === 10 &&
      (effectiveTrack?.id === 'track__arquivos_secretos_05__ocultista_criptologista_do_oculto' ||
        normTrackConfirm.includes('criptologista'))
    ) {
      const criarSeloId = 'power__livro_base__criar_selo';
      const criarSeloAvailable =
        allPowersList.some((p) => p.id === criarSeloId) || Boolean(getEntityById(criarSeloId));
      if (criarSeloAvailable && !nextEntityIds.includes(criarSeloId)) {
        nextEntityIds.push(criarSeloId);
      }
    }

    // Piloto de Drone NEX 10%: vincula automaticamente o Drone de Combate Tático isento de limite de categoria
    if (
      !doNotIncreaseNex &&
      targetNex === 10 &&
      (effectiveTrack?.id === 'track__arquivos_secretos_09__especialista_piloto_de_drone' ||
        normTrackConfirm.includes('piloto de drone'))
    ) {
      if (
        !nextInventory.some(
          (it) =>
            it.id === 'inv_drone_combate_tatico' ||
            /drone de combate t[aá]tico/i.test(it.name)
        )
      ) {
        nextInventory.push({
          id: 'inv_drone_combate_tatico',
          name: 'Drone de Combate Tático',
          category: 'I',
          spaces: 1,
          quantity: 1,
          equipped: true,
          isPatentExempt: true,
          details:
            'Aliado / Drone vinculado pela trilha Piloto de Drone (isento de limite de categoria).',
        });
      }
    }

    // Ocultista NEX 99%: vincula ritual de Medo de 4º círculo correspondente à trilha
    const clsNameConfirm = (classEntity?.name || character.classId || '').toLowerCase();
    if (!doNotIncreaseNex && clsNameConfirm.includes('ocultista') && targetNex === 99) {
      let medoRitualId: string | null = null;
      if (normTrackConfirm.includes('graduado')) {
        medoRitualId = 'ritual__livro_base__conhecendo_o_medo';
      } else if (normTrackConfirm.includes('conduite')) {
        medoRitualId = 'ritual__livro_base__canalizar_o_medo';
      } else if (normTrackConfirm.includes('flagelador')) {
        medoRitualId = 'ritual__livro_base__medo_tangivel';
      } else if (normTrackConfirm.includes('intuitivo')) {
        medoRitualId = 'ritual__livro_base__presenca_do_medo';
      } else if (normTrackConfirm.includes('lamina paranormal')) {
        medoRitualId = 'ritual__livro_base__lamina_do_medo';
      }
      if (medoRitualId && !nextEntityIds.includes(medoRitualId)) {
        nextEntityIds.push(medoRitualId);
      }
    }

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
      const hasMagnata = extractPassiveAbilitySkillAndDefenseBonuses(
        character,
        getEntityById
      ).hasMagnata;
      nextCreditLimit = resolveEffectiveCreditLimit(
        milestone.recommendedRank,
        undefined,
        hasMagnata
      );
      nextItemLimits = {
        cat1: limits.cat1,
        cat2: limits.cat2,
        cat3: limits.cat3,
        cat4: limits.cat4,
      };
    }

    const nextTranscendedCount =
      (character.transcendedCount || 0) +
      (!doNotIncreaseNex && isSelectedPowerParanormal ? 1 : 0);

    const updatedSheet: CharacterSheet = {
      ...character,
      transcendEvery5Nex: isTranscendEvery5Enabled,
      transcendedCount: nextTranscendedCount,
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
      inventory: nextInventory,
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

  const renderRitualPickerSection = (opts: {
    title: string;
    subtitle: string;
    quota: number;
    maxCircle: number;
  }) => {
    const q = ritualSearch.trim().toLowerCase();
    const filteredRituals = availableRituals
      .filter((r) => {
        if (
          ritualElementFilter !== 'Todos' &&
          (r.element || '').toLowerCase() !== ritualElementFilter.toLowerCase()
        ) {
          return false;
        }
        if (!showHigherCircleRituals && (r.circle || 1) > opts.maxCircle) {
          return false;
        }
        if (q) {
          return (
            r.name.toLowerCase().includes(q) ||
            (r.element || '').toLowerCase().includes(q) ||
            (r.summary || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 60);

    return (
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderRow}>
          <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
          <Text style={styles.sectionTitle}>{opts.title}</Text>
        </View>
        <Text style={styles.sectionSubtitle}>{opts.subtitle}</Text>

        {/* Pílulas horizontais de filtro por Elemento */}
        <HorizontalScrollView
          contentContainerStyle={styles.powerTabsRow}
        >
          {(['Todos', 'Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'] as const).map((el) => {
            const isActive = ritualElementFilter === el;
            return (
              <TouchableOpacity
                key={el}
                style={[styles.powerTabBtn, isActive && styles.powerTabBtnActive]}
                onPress={() => setRitualElementFilter(el)}
                testID={`levelup-ritual-elem-${el}`}
              >
                <Text
                  style={[styles.powerTabBtnText, isActive && styles.powerTabBtnTextActive]}
                >
                  {el}
                </Text>
              </TouchableOpacity>
            );
          })}
        </HorizontalScrollView>

        <TextInput
          style={styles.searchInput}
          value={ritualSearch}
          onChangeText={setRitualSearch}
          placeholder="Pesquisar rituais..."
          placeholderTextColor={colors.textMuted}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 8,
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            Exibindo {filteredRituals.length} rituais (até{' '}
            {showHigherCircleRituals ? '4º' : `${opts.maxCircle}º`} círculo)
          </Text>
          <TouchableOpacity
            style={styles.discreteToggleBtn}
            onPress={() => setShowHigherCircleRituals((prev) => !prev)}
            testID="levelup-toggle-higher-circles"
          >
            <Ionicons
              name={showHigherCircleRituals ? 'eye-off-outline' : 'eye-outline'}
              size={13}
              color={colors.textSecondary}
            />
            <Text style={styles.discreteToggleBtnText}>
              {showHigherCircleRituals
                ? 'Ocultar círculos superiores'
                : 'Mostrar círculos superiores'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 8, marginTop: 8 }}>
          {filteredRituals.map((rit) => {
            const isAlreadyKnown = Boolean(character?.entityIds?.includes(rit.id));
            const isSel = selectedRitualIds.includes(rit.id);
            const openRitualInfo = () =>
              openEntityPreview(rit, {
                primaryAction: isAlreadyKnown
                  ? undefined
                  : {
                      label: isSel ? 'Ritual Selecionado' : 'Escolher este Ritual',
                      isSelected: isSel,
                      onPress: () => handleSelectRitual(rit, opts.maxCircle, opts.quota),
                    },
              });
            return (
              <TouchableOpacity
                key={rit.id}
                style={[
                  styles.choiceCard,
                  isSel && styles.choiceCardActive,
                  isAlreadyKnown && { opacity: 0.6 },
                ]}
                onPress={() => handleSelectRitual(rit, opts.maxCircle, opts.quota)}
                onLongPress={openRitualInfo}
                disabled={isAlreadyKnown}
                delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                testID={`levelup-ritual-${rit.id}`}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                    {rit.name}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {isAlreadyKnown && (
                      <View
                        style={styles.alreadyKnownBadge}
                        testID={`levelup-ritual-known-${rit.id}`}
                      >
                        <Text style={styles.alreadyKnownBadgeText}>Já conhecido</Text>
                      </View>
                    )}
                    <Text style={[styles.badgeText, { color: colors.accent }]}>
                      {rit.element} • {rit.circle || 1}º Círculo
                    </Text>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation?.();
                        openRitualInfo();
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      testID={`levelup-ritual-info-${rit.id}`}
                    >
                      <Ionicons
                        name="information-circle-outline"
                        size={18}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.choiceCardDesc}>{rit.summary}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const renderSurvivorModeView = () => {
    if (survivorMode === 'special_training') {
      const benefits = specialTrainingBenefits;
      const peritoCandidates = OFFICIAL_SKILLS_LIST.filter((sk) => {
        if (sk.name === 'Luta' || sk.name === 'Pontaria') return false;
        const alreadyTrained = (character.skills?.[sk.name]?.degree || 0) >= 5;
        const selectedNow = specialFreeSkills.includes(sk.name);
        return alreadyTrained || selectedNow;
      });

      return (
        <>
          {/* BANNER TREINAMENTO ESPECIAL */}
          <View style={styles.levelBanner}>
            <View style={styles.levelBadge}>
              <Text style={styles.levelBadgeText}>Est. {currentStage}</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={colors.primary} />
            <View style={[styles.levelBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.levelBadgeText, { color: '#FFF' }]}>NEX 5%</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.milestoneHeading}>Treinamento Especial (NEX 5%)</Text>
              <Text style={styles.milestoneDesc}>
                Sobrevivendo ao Horror p. 33: Seu sobrevivente torna-se um agente oficial da Ordo Realitas (Patente Recruta).
              </Text>
            </View>
          </View>

          {/* ESCOLHA DA NOVA CLASSE */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Escolha a Nova Classe de Agente</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Selecione a classe oficial que o sobrevivente assumirá ao alcançar NEX 5%.
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {(['Combatente', 'Especialista', 'Ocultista'] as SpecialTrainingTargetClass[]).map(
                (cls) => {
                  const isSel = specialTargetClass === cls;
                  return (
                    <TouchableOpacity
                      key={cls}
                      style={[styles.affinityPill, isSel && styles.affinityPillActive]}
                      onPress={() => {
                        setSpecialTargetClass(cls);
                        setSpecialChoiceGroupSkills({});
                        setSpecialFreeSkills([]);
                        setSpecialPeritoSkills([]);
                        setSelectedRitualIds([]);
                      }}
                      testID={`levelup-special-class-${cls.toLowerCase()}`}
                    >
                      <Text
                        style={[styles.affinityPillText, isSel && styles.affinityPillTextActive]}
                      >
                        {cls}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>
          </View>

          {/* GANHOS VITAIS TREINAMENTO ESPECIAL */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="heart-outline" size={20} color="#EF4444" />
              <Text style={styles.sectionTitle}>1. Ganhos de Status Vitais ({specialTargetClass})</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Incrementos somados diretamente à ficha atual ao concluir o Treinamento Especial (SH p. 33).
            </Text>

            <View style={styles.statGainsGrid}>
              <View style={[styles.statGainCard, { borderColor: '#EF4444' }]}>
                <Text style={[styles.statGainLabel, { color: '#EF4444' }]}>Pontos de Vida</Text>
                <Text style={styles.statGainVal}>+{pvDelta} PV</Text>
                <Text style={styles.statGainFormula}>Treinamento Especial</Text>
              </View>

              {isPdMode ? (
                <View style={[styles.statGainCard, { borderColor: '#A855F7' }]}>
                  <Text style={[styles.statGainLabel, { color: '#A855F7' }]}>
                    Pontos de Determinação
                  </Text>
                  <Text style={styles.statGainVal}>+{pdDelta} PD</Text>
                  <Text style={styles.statGainFormula}>Modo PD (SH p. 105)</Text>
                </View>
              ) : (
                <>
                  <View style={[styles.statGainCard, { borderColor: '#F59E0B' }]}>
                    <Text style={[styles.statGainLabel, { color: '#F59E0B' }]}>
                      Pontos de Esforço
                    </Text>
                    <Text style={styles.statGainVal}>+{peDelta} PE</Text>
                    <Text style={styles.statGainFormula}>Treinamento Especial</Text>
                  </View>

                  <View style={[styles.statGainCard, { borderColor: '#38BDF8' }]}>
                    <Text style={[styles.statGainLabel, { color: '#38BDF8' }]}>Sanidade</Text>
                    <Text style={styles.statGainVal}>+{sanDelta} SAN</Text>
                    <Text style={styles.statGainFormula}>Treinamento Especial</Text>
                  </View>
                </>
              )}
            </View>

            <View style={styles.combatLimitsRow}>
              <View style={styles.combatLimitItem}>
                <Text style={styles.combatLimitLabel}>Limite de PE / Rodada:</Text>
                <Text style={styles.combatLimitVal}>
                  {character.peRound || 1} ➔ {specialTargetPeRound}
                </Text>
              </View>
              <View style={styles.combatLimitItem}>
                <Text style={styles.combatLimitLabel}>DT de Rituais:</Text>
                <Text style={styles.combatLimitVal}>
                  {character.dtRituals || 11} ➔ {specialTargetDt}
                </Text>
              </View>
            </View>

            <View style={[styles.combatLimitsRow, { marginTop: 8 }]}>
              <View style={styles.combatLimitItem}>
                <Text style={styles.combatLimitLabel}>Patente & Crédito:</Text>
                <Text style={styles.combatLimitVal}>
                  {character.rank || 'Civil'} ➔ Recruta (Baixo • Cat. I: 2)
                </Text>
              </View>
            </View>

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
          </View>

          {/* BENEFÍCIOS E ESCOLHAS DA CLASSE ESCOLHIDA */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="ribbon-outline" size={20} color="#F59E0B" />
              <Text style={styles.sectionTitle}>2. Habilidades e Perícias ({specialTargetClass})</Text>
            </View>

            {benefits.replacesAbilityName && (
              <View style={[styles.transcendWarningBox, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.12)', marginBottom: 10 }]}>
                <Ionicons name="swap-horizontal" size={16} color="#F59E0B" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.transcendWarningTitle, { color: '#F59E0B' }]}>
                    Substituição de Trilha: {benefits.replacesAbilityName}
                  </Text>
                  <Text style={styles.transcendWarningText}>
                    {benefits.abilityDiscountNote} (a habilidade anterior {benefits.replacesAbilityName} será substituída, mantendo Empenho).
                  </Text>
                </View>
              </View>
            )}

            {benefits.keepsIniciadoRitualBonus && (
              <View style={[styles.transcendWarningBox, { marginBottom: 10 }]}>
                <Ionicons name="sparkles" size={16} color="#8B5CF6" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.transcendWarningTitle}>Bônus de Trilha Esotérico Preservado</Text>
                  <Text style={styles.transcendWarningText}>
                    O ritual aprendido com Iniciado no 4º Estágio permanece na ficha além dos 3 novos rituais de Escolhido pelo Outro Lado!
                  </Text>
                </View>
              </View>
            )}

            {specialTargetClass === 'Combatente' && (
              <View style={{ gap: 10 }}>
                <View style={styles.unlockedUpgradeCard}>
                  <Text style={styles.unlockedUpgradeTitle}>
                    Ataque Especial ({benefits.replacesAbilityName === 'Pancada Forte' ? '1 PE' : '2 PE'})
                  </Text>
                  <Text style={styles.unlockedUpgradeDesc}>
                    {benefits.replacesAbilityName === 'Pancada Forte'
                      ? 'Custo reduzido para 1 PE (substitui Pancada Forte): recebe +5 no teste de ataque ou dano.'
                      : 'Gaste 2 PE para receber +5 no teste de ataque ou na rolagem de dano.'}
                  </Text>
                </View>

                {benefits.choiceGroups.map((grp, idx) => (
                  <View key={idx} style={{ gap: 6 }}>
                    <Text style={[styles.sectionSubtitle, { marginBottom: 2 }]}>
                      Escolha 1 perícia ({grp.options.join(' ou ')}):
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      {grp.options.map((opt) => {
                        const isSel = specialChoiceGroupSkills[idx] === opt;
                        const alreadyTrained = (character.skills?.[opt]?.degree || 0) >= 5;
                        return (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.affinityPill, isSel && styles.affinityPillActive]}
                            onPress={() =>
                              setSpecialChoiceGroupSkills((prev) => ({ ...prev, [idx]: opt }))
                            }
                            testID={`levelup-special-group-${idx}-${opt}`}
                          >
                            <Text
                              style={[
                                styles.affinityPillText,
                                isSel && styles.affinityPillTextActive,
                              ]}
                            >
                              {opt} {alreadyTrained ? '(+2)' : ''}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {specialTargetClass === 'Especialista' && (
              <View style={{ gap: 10 }}>
                <View style={styles.unlockedUpgradeCard}>
                  <Text style={styles.unlockedUpgradeTitle}>
                    Eclético (2 PE) & Perito ({benefits.replacesAbilityName === 'Entendido' ? '1 PE' : '2 PE'})
                  </Text>
                  <Text style={styles.unlockedUpgradeDesc}>
                    Você recebe Eclético e Perito{benefits.replacesAbilityName === 'Entendido' ? ' com custo reduzido para 1 PE (substituindo Entendido)' : ''}.
                  </Text>
                </View>

                <Text style={[styles.sectionSubtitle, { marginBottom: 2 }]}>
                  Escolha {specialFreeQuota} perícias à sua escolha ({specialFreeSkills.length}/{specialFreeQuota}):
                </Text>
                <View style={styles.skillsGrid}>
                  {OFFICIAL_SKILLS_LIST.map((sk) => {
                    const isSel = specialFreeSkills.includes(sk.name);
                    const deg = character.skills?.[sk.name]?.degree || 0;
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => toggleSpecialFreeSkill(sk.name, specialFreeQuota)}
                        testID={`levelup-special-free-skill-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.skillItemName,
                            { flex: 1 },
                            isSel && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {sk.name} {deg >= 5 ? `(Treinada • +2 se repetida)` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.sectionSubtitle, { marginTop: 6, marginBottom: 2 }]}>
                  Perito: escolha 2 perícias treinadas (exceto Luta e Pontaria) ({specialPeritoSkills.length}/2):
                </Text>
                <View style={styles.skillsGrid}>
                  {peritoCandidates.map((sk) => {
                    const isSel = specialPeritoSkills.includes(sk.name);
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => toggleSpecialPeritoSkill(sk.name)}
                        testID={`levelup-special-perito-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.skillItemName,
                            { flex: 1 },
                            isSel && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {sk.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {specialTargetClass === 'Ocultista' && (
              <View style={{ gap: 10 }}>
                <View style={styles.unlockedUpgradeCard}>
                  <Text style={styles.unlockedUpgradeTitle}>Escolhido pelo Outro Lado (Passiva)</Text>
                  <Text style={styles.unlockedUpgradeDesc}>
                    Você recebe treinamento em Ocultismo e Vontade, 2 perícias à escolha e aprende 3 novos rituais de 1º círculo.
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {benefits.mandatorySkills.map((sk) => {
                    const already = (character.skills?.[sk]?.degree || 0) >= 5;
                    return (
                      <View key={sk} style={styles.trackBadge}>
                        <Text style={styles.trackBadgeText}>
                          {sk} {already ? '(Já treinada ➔ +1 livre)' : '(Obrigatória)'}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={[styles.sectionSubtitle, { marginBottom: 2 }]}>
                  Perícias à escolha ({specialFreeSkills.length}/{specialFreeQuota}):
                </Text>
                <View style={styles.skillsGrid}>
                  {OFFICIAL_SKILLS_LIST.map((sk) => {
                    const isSel = specialFreeSkills.includes(sk.name);
                    const deg = character.skills?.[sk.name]?.degree || 0;
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => toggleSpecialFreeSkill(sk.name, specialFreeQuota)}
                        testID={`levelup-special-free-skill-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.skillItemName,
                            { flex: 1 },
                            isSel && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {sk.name} {deg >= 5 ? '(Já treinada)' : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          {specialTargetClass === 'Ocultista' &&
            renderRitualPickerSection({
              title: `Escolhido pelo Outro Lado: 3 Novos Rituais (1º Círculo) • ${selectedRitualIds.length}/3`,
              subtitle:
                'Selecione 3 novos rituais de 1º círculo do compêndio. Eventuais rituais já conhecidos (como Iniciado) são preservados.',
              quota: 3,
              maxCircle: 1,
            })}
        </>
      );
    }

    // MODO ESTÁGIO DO SOBREVIVENTE (2º ao 5º Estágio)
    return (
      <>
        {/* BANNER DE ESTÁGIO DO SOBREVIVENTE */}
        <View style={styles.levelBanner}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>{currentStage}º Est.</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.primary} />
          <View style={[styles.levelBadge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.levelBadgeText, { color: '#FFF' }]}>{targetStage}º Est.</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.milestoneHeading}>
                Estágio {currentStage} ➔ Estágio {targetStage}
              </Text>
              <View style={styles.transcendRuleBadge}>
                <Text style={styles.transcendRuleBadgeText}>NEX 0% Mantido</Text>
              </View>
            </View>
            <Text style={styles.milestoneDesc}>
              {survivorMilestone.title} — {survivorMilestone.description}
            </Text>
          </View>
        </View>

        {/* 1. STATUS VITAIS CALCULADOS DO SOBREVIVENTE */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="heart-outline" size={20} color="#EF4444" />
            <Text style={styles.sectionTitle}>1. Ganhos de Status Vitais</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Incrementos por estágio de Sobrevivente (SH p. 31–32): +2 PV, +1 PE e +2 SAN base.
          </Text>

          <View style={styles.statGainsGrid}>
            <View style={[styles.statGainCard, { borderColor: '#EF4444' }]}>
              <Text style={[styles.statGainLabel, { color: '#EF4444' }]}>Pontos de Vida</Text>
              <Text style={styles.statGainVal}>+{pvDelta} PV</Text>
              <Text style={styles.statGainFormula}>
                +2 base por estágio
                {targetVitals.breakdown.pvBonuses.length > 0
                  ? ` (+${targetVitals.breakdown.pvBonuses.map((b) => b.name).join(', ')})`
                  : ''}
              </Text>
            </View>

            {isPdMode ? (
              <View style={[styles.statGainCard, { borderColor: '#A855F7' }]}>
                <Text style={[styles.statGainLabel, { color: '#A855F7' }]}>
                  Pontos de Determinação
                </Text>
                <Text style={styles.statGainVal}>+{pdDelta} PD</Text>
                <Text style={styles.statGainFormula}>+2 fixo por estágio</Text>
              </View>
            ) : (
              <>
                <View style={[styles.statGainCard, { borderColor: '#F59E0B' }]}>
                  <Text style={[styles.statGainLabel, { color: '#F59E0B' }]}>
                    Pontos de Esforço
                  </Text>
                  <Text style={styles.statGainVal}>+{peDelta} PE</Text>
                  <Text style={styles.statGainFormula}>+1 base por estágio</Text>
                </View>

                <View style={[styles.statGainCard, { borderColor: '#38BDF8' }]}>
                  <Text style={[styles.statGainLabel, { color: '#38BDF8' }]}>Sanidade</Text>
                  <Text style={styles.statGainVal}>+{sanDelta} SAN</Text>
                  <Text style={styles.statGainFormula}>+2 base por estágio</Text>
                </View>
              </>
            )}
          </View>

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
                {character.dtRituals || 11} ➔ {targetVitals.dtRituals}
              </Text>
            </View>
          </View>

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
        </View>

        {/* 2º ESTÁGIO: TRILHA DE SOBREVIVENTE */}
        {survivorMilestone.needsTrackChoice && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="git-branch-outline" size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>2. Escolha sua Trilha de Sobrevivente</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              No 2º Estágio, escolha entre Durão, Esperto ou Esotérico (SH p. 32).
            </Text>

            <View style={{ gap: 8, marginTop: 6 }}>
              {compatibleTracks.map((trk) => {
                const isSel = trk.id === selectedTrackId;
                const stageAbilities = parseSurvivorTrackAbilities(trk.description);
                const stage2Ab = stageAbilities[2];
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
                    onPress={() => {
                      setSelectedTrackId(trk.id);
                      if (!trk.name.toLowerCase().includes('esperto')) {
                        setSurvivorEspertoSkill(null);
                      }
                    }}
                    onLongPress={openTrackDetails}
                    delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                    testID={`levelup-track-card-${trk.id}`}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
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
                          <Ionicons
                            name="information-circle-outline"
                            size={18}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                        {isSel && (
                          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                        )}
                      </View>
                    </View>
                    <Text style={styles.choiceCardDesc}>{getTrackDescription(trk)}</Text>
                    {stage2Ab && (
                      <View style={styles.trackAbilityBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="flash-outline" size={13} color="#F59E0B" />
                          <Text style={styles.trackAbilityTitle}>
                            Estágio 2 • {stage2Ab.title}
                          </Text>
                        </View>
                        <Text style={styles.trackAbilityDesc}>
                          {stage2Ab.description.replace(/\s+/g, ' ').trim()}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 2º ESTÁGIO (ESPERTO): 1 PERÍCIA ADICIONAL TREINADA */}
        {survivorMilestone.needsExtraSkillChoice && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="school-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Esperto: 1 Perícia Adicional Treinada</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Escolha 1 perícia adicional para se tornar treinado (se já treinada, concede +2).
            </Text>
            <View style={styles.skillsGrid}>
              {OFFICIAL_SKILLS_LIST.map((sk) => {
                const isSel = survivorEspertoSkill === sk.name;
                const deg = character.skills?.[sk.name]?.degree || 0;
                return (
                  <TouchableOpacity
                    key={sk.name}
                    style={[styles.skillItem, isSel && styles.skillItemActive]}
                    onPress={() => setSurvivorEspertoSkill(isSel ? null : sk.name)}
                    testID={`levelup-survivor-esperto-skill-${sk.name}`}
                  >
                    <Ionicons
                      name={isSel ? 'checkbox' : 'square-outline'}
                      size={18}
                      color={isSel ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.skillItemName,
                        { flex: 1 },
                        isSel && { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {sk.name} {deg >= 5 ? '(Já treinada • +2)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* 3º ESTÁGIO: AUMENTO DE ATRIBUTO (+1, TETO 3) */}
        {survivorMilestone.needsAttributeIncrease && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="trending-up-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Aumento de Atributo (+1)</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Escolha um atributo para aumentar em +1 (limite máximo de {survivorMilestone.maxAttributeCap || 3} para Sobrevivente).
            </Text>

            <View style={styles.attrBoostGrid}>
              {(['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((attr) => {
                const current = character.attributes[attr];
                const isSel = selectedAttrToBoost === attr;
                const maxCap = survivorMilestone.maxAttributeCap || 3;
                const isMaxed = current >= maxCap;

                return (
                  <TouchableOpacity
                    key={attr}
                    style={[
                      styles.attrBoostCard,
                      isSel && styles.attrBoostCardActive,
                      isMaxed && { opacity: 0.5 },
                    ]}
                    onPress={() => {
                      if (isMaxed) return;
                      setSelectedAttrToBoost(attr);
                      if (attr !== 'INT') setSurvivorIntExtraSkill(null);
                    }}
                    disabled={isMaxed}
                    testID={`levelup-survivor-attr-${attr}`}
                  >
                    <Text style={[styles.attrBoostCode, isSel && { color: colors.primary }]}>
                      {attr}
                    </Text>
                    <Text style={styles.attrBoostVal}>
                      {current} {isSel ? `➔ ${current + 1}` : isMaxed ? '(Máx)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedAttrToBoost === 'INT' && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.sectionSubtitle, { marginBottom: 6 }]}>
                  Intelecto aumentado: escolha 1 nova perícia treinada (SH p. 32):
                </Text>
                <View style={styles.skillsGrid}>
                  {OFFICIAL_SKILLS_LIST.map((sk) => {
                    const isSel = survivorIntExtraSkill === sk.name;
                    const deg = character.skills?.[sk.name]?.degree || 0;
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => setSurvivorIntExtraSkill(isSel ? null : sk.name)}
                        testID={`levelup-survivor-int-skill-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.skillItemName,
                            { flex: 1 },
                            isSel && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {sk.name} {deg >= 5 ? '(Já treinada)' : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}

        {/* 4º ESTÁGIO: HABILIDADE DE TRILHA + ENTENDIDO / INICIADO */}
        {targetStage === 4 && survivorMilestone.trackAbility && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="sparkles" size={20} color="#F59E0B" />
              <Text style={styles.sectionTitle}>Habilidade de Trilha Desbloqueada (4º Estágio)</Text>
            </View>

            <View style={styles.unlockedAbilityCard}>
              <View style={styles.unlockedAbilityHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Ionicons name="flash" size={16} color="#F59E0B" />
                  <Text style={styles.unlockedAbilityTitle}>
                    {survivorMilestone.trackAbility.title}
                  </Text>
                </View>
                <View style={styles.trackBadge}>
                  <Text style={styles.trackBadgeText}>
                    {effectiveTrack?.name?.split('(')[0]?.trim() || 'Trilha'}
                  </Text>
                </View>
              </View>
              <Text style={styles.unlockedAbilityDesc}>
                {survivorMilestone.trackAbility.description.replace(/\s+/g, ' ').trim()}
              </Text>
            </View>

            {survivorMilestone.needsEntendidoChoices && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.sectionSubtitle, { marginBottom: 4 }]}>
                  Entendido: escolha 2 perícias treinadas (exceto Luta e Pontaria) ({entendidoSkills.length}/2):
                </Text>
                <View style={styles.skillsGrid}>
                  {OFFICIAL_SKILLS_LIST.filter(
                    (sk) =>
                      (character.skills?.[sk.name]?.degree || 0) >= 5 &&
                      sk.name !== 'Luta' &&
                      sk.name !== 'Pontaria'
                  ).map((sk) => {
                    const isSel = entendidoSkills.includes(sk.name);
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => toggleEntendidoSkill(sk.name)}
                        testID={`levelup-survivor-entendido-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.skillItemName,
                            { flex: 1 },
                            isSel && { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {sk.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}

        {targetStage === 4 &&
          survivorMilestone.needsRitualChoice &&
          renderRitualPickerSection({
            title: `Iniciado: Aprender 1 Ritual de 1º Círculo • ${selectedRitualIds.length}/1`,
            subtitle:
              'Como Esotérico no 4º Estágio, você aprende 1 ritual de 1º círculo à sua escolha.',
            quota: 1,
            maxCircle: 1,
          })}

        {/* 5º ESTÁGIO: CICATRIZADO */}
        {survivorMilestone.grantsCicatrizado && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="bandage-outline" size={20} color="#EF4444" />
              <Text style={styles.sectionTitle}>Habilidade Desbloqueada: Cicatrizado (5º Estágio)</Text>
            </View>
            <View style={styles.unlockedAbilityCard}>
              <View style={styles.unlockedAbilityHeader}>
                <Text style={styles.unlockedAbilityTitle}>Cicatrizado (Reação)</Text>
                <View style={styles.trackBadge}>
                  <Text style={styles.trackBadgeText}>5º Estágio</Text>
                </View>
              </View>
              <Text style={styles.unlockedAbilityDesc}>
                Você sobreviveu a horrores extremos. Selecione opcionalmente o elemento do trauma paranormal para registrar na habilidade.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {(['Sangue', 'Morte', 'Conhecimento', 'Energia'] as const).map((el) => {
                const isSel = cicatrizadoElement === el;
                return (
                  <TouchableOpacity
                    key={el}
                    style={[styles.affinityPill, isSel && styles.affinityPillActive]}
                    onPress={() => setCicatrizadoElement(isSel ? null : el)}
                    testID={`levelup-cicatrizado-elem-${el}`}
                  >
                    <Text
                      style={[styles.affinityPillText, isSel && styles.affinityPillTextActive]}
                    >
                      {el}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </>
    );
  };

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
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {isSurvivor ? 'Evolução de Sobrevivente' : 'Avanço de NEX Assistido'}
                </Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {isSurvivor
                    ? survivorMode === 'special_training'
                      ? `${character.name} • Treinamento Especial (NEX 0% ➔ 5%)`
                      : `${character.name} • ${currentStage}º ➔ ${targetStage}º Estágio (NEX 0% Mantido)`
                    : `${character.name} • NEX ${currentNex}% ${doNotIncreaseNex ? '(Mantido)' : `➔ ${targetNex}%`}`}
                </Text>
              </View>
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
          {isSurvivor && (
            <View style={styles.survivorTabsRow}>
              <TouchableOpacity
                style={[
                  styles.survivorTabBtn,
                  survivorMode === 'stage' && styles.survivorTabBtnActive,
                  currentStage >= 5 && { opacity: 0.45 },
                ]}
                onPress={() => {
                  if (currentStage >= 5) return;
                  setSurvivorMode('stage');
                  setSelectedRitualIds([]);
                }}
                disabled={currentStage >= 5}
                testID="levelup-survivor-tab-stage"
              >
                <Text
                  style={[
                    styles.survivorTabBtnText,
                    survivorMode === 'stage' && styles.survivorTabBtnTextActive,
                  ]}
                >
                  Subir Estágio ({currentStage}º ➔ {targetStage}º)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.survivorTabBtn,
                  survivorMode === 'special_training' && styles.survivorTabBtnActive,
                ]}
                onPress={() => {
                  setSurvivorMode('special_training');
                  setSelectedRitualIds([]);
                }}
                testID="levelup-survivor-tab-special"
              >
                <Text
                  style={[
                    styles.survivorTabBtnText,
                    survivorMode === 'special_training' && styles.survivorTabBtnTextActive,
                  ]}
                >
                  Treinamento Especial (NEX 5%)
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {isSurvivor ? (
            renderSurvivorModeView()
          ) : (
            <>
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

              {hiddenClassPowersCount > 0 && (
                <Text
                  style={styles.hiddenOwnedPowersNote}
                  testID="levelup-hidden-owned-powers-note"
                >
                  Ocultando {hiddenClassPowersCount} poder(es) que seu agente já possui.
                </Text>
              )}

              <View style={{ gap: 8, marginTop: 8 }}>
                {displayedClassPowers.length === 0 ? (
                  <Text style={styles.sectionSubtitle}>
                    Nenhum poder disponível encontrado com os filtros atuais.
                  </Text>
                ) : (
                  displayedClassPowers.slice(0, 50).map((pow) => {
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
                    const hasSecondarySelector = [
                      'power__livro_base__treinamento_em_pericia',
                      'power__sobrevivendo_ao_horror__foco_em_pericia',
                      'power__livro_base__aprender_ritual',
                      'power__livro_base__expansao_de_conhecimento',
                    ].includes(pow.id);
                    if (!prereqStatus.met) {
                      if (hasSecondarySelector) {
                        setSelectedClassPowerId(pow.id);
                      }
                      requestPrereqConfirm(
                        pow.name,
                        prereqStatus.unmetDetails || prereqStatus.details,
                        'power',
                        () => setSelectedClassPowerId(pow.id),
                        hasSecondarySelector ? () => setSelectedClassPowerId(null) : undefined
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
                }))}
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

                  {hiddenParanormalPowersCount > 0 && (
                    <Text
                      style={styles.hiddenOwnedPowersNote}
                      testID="levelup-hidden-owned-powers-note"
                    >
                      Ocultando {hiddenParanormalPowersCount} poder(es) paranormal(is) que seu agente já possui.
                    </Text>
                  )}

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
                    {displayedParanormalPowers.length === 0 ? (
                      <Text style={styles.sectionSubtitle}>
                        Nenhum poder paranormal disponível encontrado com os filtros atuais.
                      </Text>
                    ) : (
                      displayedParanormalPowers.slice(0, 50).map((pow) => {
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
                        const hasSecondarySelector = [
                          'power__livro_base__treinamento_em_pericia',
                          'power__sobrevivendo_ao_horror__foco_em_pericia',
                          'power__livro_base__aprender_ritual',
                          'power__livro_base__expansao_de_conhecimento',
                        ].includes(pow.id);
                        if (!prereqStatus.met) {
                          if (hasSecondarySelector) {
                            applyPara();
                          }
                          requestPrereqConfirm(
                            pow.name,
                            prereqStatus.unmetDetails || prereqStatus.details,
                            'power',
                            applyPara,
                            hasSecondarySelector ? () => setSelectedParanormalPowerId(null) : undefined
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
                    }))}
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
              <HorizontalScrollView contentContainerStyle={styles.powerTabsRow}>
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
              </HorizontalScrollView>

              <TextInput
                style={styles.searchInput}
                value={powerSearch}
                onChangeText={setPowerSearch}
                placeholder="Pesquisar poderes por nome, resumo ou elemento..."
                placeholderTextColor={colors.textMuted}
              />

              {hiddenCompatiblePowersCount > 0 && (
                <Text
                  style={styles.hiddenOwnedPowersNote}
                  testID="levelup-hidden-owned-powers-note"
                >
                  Ocultando {hiddenCompatiblePowersCount} poder(es) que seu agente já possui.
                </Text>
              )}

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
                {displayedPowers.length === 0 ? (
                  <Text style={styles.sectionSubtitle}>
                    Nenhum poder disponível encontrado com os filtros atuais.
                  </Text>
                ) : (
                  displayedPowers.slice(0, 50).map((pow) => {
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
                    const hasSecondarySelector = [
                      'power__livro_base__treinamento_em_pericia',
                      'power__sobrevivendo_ao_horror__foco_em_pericia',
                      'power__livro_base__aprender_ritual',
                      'power__livro_base__expansao_de_conhecimento',
                    ].includes(pow.id);
                    if (!prereqStatus.met) {
                      if (hasSecondarySelector) {
                        setSelectedPowerId(pow.id);
                      }
                      requestPrereqConfirm(
                        pow.name,
                        prereqStatus.unmetDetails || prereqStatus.details,
                        'power',
                        () => setSelectedPowerId(pow.id),
                        hasSecondarySelector ? () => setSelectedPowerId(null) : undefined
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
                }))}
              </View>
            </View>
          )}

          {/* 3D. SELETORES SECUNDÁRIOS DE PODERES ESCOLHIDOS (FEATURE #13) */}
          {chosenPowerIds.includes('power__livro_base__treinamento_em_pericia') && (
            <View style={styles.sectionCard} testID="levelup-secondary-treinamento">
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="school-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  Treinamento em Perícia — Escolha 2 perícias ({treinamentoSkills.length}/2)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Selecione até 2 perícias para receber treinamento (+5) ou avançar o grau de treinamento.
              </Text>
              <View style={styles.skillsGrid}>
                {OFFICIAL_SKILLS_LIST.map((sk) => {
                  const isSel = treinamentoSkills.includes(sk.name);
                  return (
                    <TouchableOpacity
                      key={sk.name}
                      style={[styles.skillItem, isSel && styles.skillItemActive]}
                      onPress={() =>
                        setTreinamentoSkills((prev) => {
                          if (prev.includes(sk.name)) return prev.filter((s) => s !== sk.name);
                          if (prev.length >= 2) return [prev[1], sk.name];
                          return [...prev, sk.name];
                        })
                      }
                      testID={`levelup-treinamento-skill-${sk.name}`}
                    >
                      <Ionicons
                        name={isSel ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={isSel ? colors.primary : colors.textSecondary}
                      />
                      <Text style={[styles.skillItemName, isSel && { color: colors.primary, fontWeight: '700' }]}>
                        {sk.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {chosenPowerIds.includes('power__sobrevivendo_ao_horror__foco_em_pericia') && (
            <View style={styles.sectionCard} testID="levelup-secondary-foco">
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="eye-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>
                  Foco em Perícia — Escolha 1 perícia (+1d20)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Escolha uma perícia treinada para receber +1d20 nos testes dessa perícia.
              </Text>
              <View style={styles.skillsGrid}>
                {(() => {
                  const trained = OFFICIAL_SKILLS_LIST.filter(
                    (sk) => (character.skills?.[sk.name]?.degree || 0) >= 5
                  );
                  const pool = trained.length > 0 ? trained : OFFICIAL_SKILLS_LIST;
                  return pool.map((sk) => {
                    const isSel = focoSkill === sk.name;
                    return (
                      <TouchableOpacity
                        key={sk.name}
                        style={[styles.skillItem, isSel && styles.skillItemActive]}
                        onPress={() => setFocoSkill(isSel ? null : sk.name)}
                        testID={`levelup-foco-skill-${sk.name}`}
                      >
                        <Ionicons
                          name={isSel ? 'radio-button-on' : 'radio-button-off'}
                          size={18}
                          color={isSel ? colors.primary : colors.textSecondary}
                        />
                        <Text style={[styles.skillItemName, isSel && { color: colors.primary, fontWeight: '700' }]}>
                          {sk.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  });
                })()}
              </View>
            </View>
          )}

          {chosenPowerIds.includes('power__livro_base__aprender_ritual') && (
            <View style={styles.sectionCard} testID="levelup-secondary-aprender-ritual">
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="sparkles-outline" size={20} color="#8B5CF6" />
                <Text style={styles.sectionTitle}>
                  Aprender Ritual — Escolha o ritual
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Selecione um ritual compatível para vincular à ficha junto ao poder Aprender Ritual.
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {(() => {
                  const maxC = getMaxRitualCircleForNex(targetNex);
                  const filtered = availableRituals.filter(
                    (r) => !(character.entityIds || []).includes(r.id) && (r.circle || 1) <= maxC
                  );
                  const pool = filtered.length > 0 ? filtered : availableRituals;
                  return pool.slice(0, 40).map((rit) => {
                    const isSel = aprenderRitualId === rit.id;
                    return (
                      <TouchableOpacity
                        key={rit.id}
                        style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                        onPress={() => setAprenderRitualId(isSel ? null : rit.id)}
                        testID={`levelup-aprender-ritual-${rit.id}`}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                            {rit.name}
                          </Text>
                          <Text style={[styles.badgeText, { color: colors.accent }]}>
                            {rit.element} • {rit.circle || 1}º Círculo
                          </Text>
                        </View>
                        {!!rit.summary && <Text style={styles.choiceCardDesc}>{rit.summary}</Text>}
                      </TouchableOpacity>
                    );
                  });
                })()}
              </View>
            </View>
          )}

          {chosenPowerIds.includes('power__livro_base__expansao_de_conhecimento') && (
            <View style={styles.sectionCard} testID="levelup-secondary-expansao">
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="library-outline" size={20} color="#8B5CF6" />
                <Text style={styles.sectionTitle}>
                  Expansão de Conhecimento — Poder de Outra Classe
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Escolha 1 poder de outra classe (Combatente, Especialista ou Ocultista) para adicionar à ficha.
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {(() => {
                  const curClsName = (classEntity?.name || '').toLowerCase();
                  const otherClassPowers = allPowersList.filter((p) => {
                    const sub = (p.subCategory || '').toLowerCase();
                    const isCombat = sub.includes('combatente');
                    const isEsp = sub.includes('especialista');
                    const isOc = sub.includes('ocultista');
                    if (!isCombat && !isEsp && !isOc) return false;
                    if (curClsName.includes('combatente') && isCombat) return false;
                    if (curClsName.includes('especialista') && isEsp) return false;
                    if (curClsName.includes('ocultista') && isOc) return false;
                    if (characterAlreadyHasPower(character, p)) return false;
                    return true;
                  });
                  const pool = otherClassPowers;
                  if (pool.length === 0) {
                    return (
                      <Text style={styles.sectionSubtitle}>
                        Nenhum poder disponível de outra classe encontrado.
                      </Text>
                    );
                  }
                  return pool.slice(0, 40).map((pow) => {
                    const isSel = expansaoPowerId === pow.id;
                    return (
                      <TouchableOpacity
                        key={pow.id}
                        style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                        onPress={() => setExpansaoPowerId(isSel ? null : pow.id)}
                        testID={`levelup-expansao-power-${pow.id}`}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                            {pow.name}
                          </Text>
                          <Text style={[styles.badgeText, { color: colors.accent }]}>
                            {pow.subCategory}
                          </Text>
                        </View>
                        {!!pow.summary && <Text style={styles.choiceCardDesc}>{pow.summary}</Text>}
                      </TouchableOpacity>
                    );
                  });
                })()}
              </View>
            </View>
          )}

          {/* 4. AUMENTO DE ATRIBUTO (+1) (NEX 20, 50, 80, 95%) */}
          {!doNotIncreaseNex && milestone.needsAttributeIncrease && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="trending-up-outline" size={20} color={colors.primary} />
                <Text style={styles.sectionTitle}>Aumento de Atributo (+1)</Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Escolha um atributo para aumentar em +1 (limite máximo de 5). Ao aumentar Intelecto (INT), você também aprende +1 perícia treinada.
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
                      onPress={() => {
                        if (isMaxed) return;
                        setSelectedAttrToBoost(attr);
                        if (attr !== 'INT') setAttrIntExtraSkill(null);
                      }}
                      disabled={isMaxed}
                      testID={`levelup-attr-${attr}`}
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

              {selectedAttrToBoost === 'INT' && (
                <View style={{ marginTop: 12 }} testID="levelup-int-extra-skill-section">
                  <Text style={[styles.sectionSubtitle, { marginBottom: 6 }]}>
                    Intelecto aumentado (+1): escolha 1 nova perícia treinada (Livro Base p. 19):
                  </Text>
                  <View style={styles.skillsGrid}>
                    {OFFICIAL_SKILLS_LIST.map((sk) => {
                      const isSel = attrIntExtraSkill === sk.name;
                      const deg = character.skills?.[sk.name]?.degree || 0;
                      return (
                        <TouchableOpacity
                          key={sk.name}
                          style={[styles.skillItem, isSel && styles.skillItemActive]}
                          onPress={() => setAttrIntExtraSkill(isSel ? null : sk.name)}
                          testID={`levelup-int-extra-skill-${sk.name}`}
                        >
                          <Ionicons
                            name={isSel ? 'checkbox' : 'square-outline'}
                            size={18}
                            color={isSel ? colors.primary : colors.textSecondary}
                          />
                          <Text
                            style={[
                              styles.skillItemName,
                              { flex: 1 },
                              isSel && { color: colors.primary, fontWeight: '700' },
                            ]}
                          >
                            {sk.name} {deg >= 5 ? '(Já treinada • +2)' : ''}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* 5. GRAU DE TREINAMENTO (VETERANO +10 OU EXPERT +15) */}
          {!doNotIncreaseNex && milestone.needsSkillTrainingIncrease && (() => {
            const quota = milestone.skillTrainingQuota || 2;
            const targetDeg = milestone.skillTrainingTargetDegree || 10;
            const eligibleSkills = OFFICIAL_SKILLS_LIST.filter((sk) => {
              const currentDeg = character.skills?.[sk.name]?.degree || 0;
              return targetDeg === 10
                ? currentDeg === 5
                : currentDeg === 5 || currentDeg === 10;
            });

            return (
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Ionicons name="ribbon-outline" size={20} color={colors.accent} />
                  <Text style={styles.sectionTitle}>
                    Grau de Treinamento: {targetDeg === 15 ? 'Expert (+15)' : 'Veterano (+10)'}
                  </Text>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Promova até {quota} perícias treinadas para o próximo grau (+5). ({selectedSkillPromotions.length} / {quota} selecionadas)
                </Text>
                <Text style={[styles.sectionSubtitle, { marginTop: 4, fontSize: 12 }]}>
                  Regra canônica (Livro Base): Grau de Treinamento promove apenas perícias em que o agente já é Treinado (+5 ➔ +10 em NEX 35%; +5/+10 ➔ +10/+15 em NEX 70%). Perícias destreinadas (+0) não são elegíveis.
                </Text>

                {eligibleSkills.length < quota && (
                  <View
                    testID="levelup-training-shortfall-notice"
                    style={{
                      marginTop: 8,
                      padding: 10,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: '#F59E0B',
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <Ionicons name="information-circle-outline" size={18} color="#F59E0B" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#F59E0B', fontSize: 12, fontWeight: '700' }}>
                        Apenas {eligibleSkills.length} de {quota} perícias elegíveis encontradas na ficha.
                      </Text>
                      <Text style={[styles.sectionSubtitle, { marginTop: 2, fontSize: 12 }]}>
                        Confira a aba Perícias da ficha caso alguma perícia inicial da sua classe ou origem ainda esteja marcada como Destreinada (+0).
                      </Text>
                    </View>
                  </View>
                )}

                <View style={styles.skillsGrid}>
                  {eligibleSkills.length === 0 ? (
                    <Text style={styles.sectionSubtitle}>
                      Nenhuma perícia elegível (Treinada) encontrada na ficha para promover neste patamar.
                    </Text>
                  ) : (
                    eligibleSkills.map((sk) => {
                      const currentDeg = character.skills?.[sk.name]?.degree || 0;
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
                          testID={`levelup-training-skill-${sk.name}`}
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
                    })
                  )}
                </View>
              </View>
            );
          })()}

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

          {/* 7. NOVOS RITUAIS (OCULTISTA EM TODOS OS NEX >= 10%, GRADUADO 2 RITUAIS EM 10/25/55/85%) */}
          {!doNotIncreaseNex &&
            milestone.needsRitualChoice &&
            renderRitualPickerSection({
              title:
                ritualQuota === 2
                  ? `Aprender 2 Novos Rituais — Escolhido pelo Outro Lado + Saber Ampliado (Até ${milestone.maxRitualCircle}º Círculo) • ${selectedRitualIds.length}/2`
                  : `Aprender Novo Ritual (Até ${milestone.maxRitualCircle}º Círculo) • ${selectedRitualIds.length}/1`,
              subtitle:
                ritualQuota === 2
                  ? 'Como Ocultista da trilha Graduado (Saber Ampliado), escolha 2 novos rituais do compêndio.'
                  : 'Selecione um novo ritual do compêndio para adicionar à sua ficha.',
              quota: ritualQuota,
              maxCircle: milestone.maxRitualCircle || 1,
            })}

          {/* 7B. GRADUADO 40%: GRIMÓRIO RITUALÍSTICO */}
          {!doNotIncreaseNex &&
            targetNex === 40 &&
            `${effectiveTrack?.id || ''} ${effectiveTrack?.name || ''}`
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .includes('graduado') && (
              <View style={styles.sectionCard} testID="levelup-graduado-grimorio">
                <View style={styles.sectionHeaderRow}>
                  <Ionicons name="book-outline" size={20} color="#8B5CF6" />
                  <Text style={styles.sectionTitle}>
                    Grimório Ritualístico (NEX 40%) • {grimorioRitualIds.length}/
                    {Math.max(1, effectiveAttrs.INT)}
                  </Text>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Escolha até {Math.max(1, effectiveAttrs.INT)} rituais extras para registrar no seu Grimório Ritualístico (adicionado automaticamente ao inventário).
                </Text>
                <View style={{ gap: 8, marginTop: 8 }}>
                  {availableRituals
                    .filter((r) => (r.circle || 1) <= (milestone.maxRitualCircle || 2))
                    .slice(0, 40)
                    .map((rit) => {
                      const isSel = grimorioRitualIds.includes(rit.id);
                      const maxG = Math.max(1, effectiveAttrs.INT);
                      return (
                        <TouchableOpacity
                          key={rit.id}
                          style={[styles.choiceCard, isSel && styles.choiceCardActive]}
                          onPress={() =>
                            setGrimorioRitualIds((prev) => {
                              if (prev.includes(rit.id)) return prev.filter((id) => id !== rit.id);
                              if (prev.length >= maxG) return [...prev.slice(1), rit.id];
                              return [...prev, rit.id];
                            })
                          }
                          testID={`levelup-grimorio-ritual-${rit.id}`}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={[styles.choiceCardTitle, isSel && { color: colors.primary }]}>
                              {rit.name}
                            </Text>
                            <Text style={[styles.badgeText, { color: colors.accent }]}>
                              {rit.element} • {rit.circle || 1}º Círculo
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                </View>
              </View>
            )}

          {/* 7C. POSSUÍDO 65%: ELE ME ENSINA — PODER EXTRA */}
          {!doNotIncreaseNex && isPossuido && targetNex === 65 && (
            <View style={styles.sectionCard} testID="levelup-possuido-ele-me-ensina">
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="sparkles" size={20} color="#8B5CF6" />
                <Text style={styles.sectionTitle}>
                  Ele Me Ensina — Poder Extra (NEX 65%)
                </Text>
              </View>
              <Text style={styles.sectionSubtitle}>
                Escolha entre Transcender (Poder Paranormal) ou receber o 1º poder (NEX 10%) de outra trilha de Ocultista.
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {eleMeEnsinaOptions.map((opt) => {
                  const isSel = eleMeEnsinaSelection === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.choiceCard,
                        isSel && [styles.choiceCardActive, { borderColor: '#8B5CF6' }],
                      ]}
                      onPress={() => setEleMeEnsinaSelection(isSel ? null : opt.id)}
                      testID={`levelup-ele-me-ensina-${opt.id}`}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.choiceCardTitle, isSel && { color: '#8B5CF6' }]}>
                          {opt.title}
                        </Text>
                        <Text style={[styles.badgeText, { color: '#8B5CF6', fontWeight: '700' }]}>
                          {opt.badge}
                        </Text>
                      </View>
                      {!!opt.description && (
                        <Text style={styles.choiceCardDesc}>{opt.description}</Text>
                      )}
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
            </>
          )}
        </ScrollView>

        {/* Footer com resumo de pendências permissivo (MEL-05) */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableOpacity
            style={[styles.confirmBtn, { flex: 1 }]}
            onPress={() => {
              if (!isSurvivor && !doNotIncreaseNex) {
                const pendingItems: string[] = [];
                if (milestone.needsTrackChoice && !selectedTrackId && !character.trackId) {
                  pendingItems.push('Trilha de Classe');
                }
                if (milestone.needsAttributeIncrease && !selectedAttrToBoost) {
                  pendingItems.push('Aumento de Atributo');
                }
                if (milestone.needsAffinityChoice && selectedAffinity === 'Nenhum') {
                  pendingItems.push('Afinidade Elemental');
                }
                if (milestone.needsClassPower && chosenPowerIds.length === 0) {
                  pendingItems.push('Poder de Classe / Paranormal');
                }
                if (pendingItems.length > 0) {
                  confirmAction({
                    title: 'Marcos Pendentes',
                    message: `Você ainda não selecionou: ${pendingItems.join(', ')}. Deseja confirmar a evolução mesmo assim?`,
                    confirmText: 'Confirmar assim mesmo',
                    cancelText: 'Voltar e escolher',
                    onConfirm: () => {
                      void handleConfirmLevelUp();
                    },
                  });
                  return;
                }
              }
              void handleConfirmLevelUp();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            testID="levelup-confirm-btn"
          >
            <Ionicons name="arrow-up-circle" size={20} color="#FFF" />
            <Text style={styles.confirmBtnText}>
              {isSurvivor
                ? survivorMode === 'special_training'
                  ? `Confirmar Treinamento Especial (${specialTargetClass} • NEX 5%)`
                  : `Confirmar ${targetStage}º Estágio (NEX 0%)`
                : doNotIncreaseNex
                ? `Confirmar Poder (NEX ${currentNex}%)`
                : `Confirmar Evolução (${targetNex}%)`}
            </Text>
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
        onCancel={() => {
          prereqAlertData?.onCancel?.();
          setPrereqAlertData(null);
        }}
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
    discreteToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    discreteToggleBtnText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    alreadyKnownBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      backgroundColor: colors.surfaceHighlight,
      borderWidth: 1,
      borderColor: colors.border,
    },
    alreadyKnownBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textMuted,
    },
    hiddenOwnedPowersNote: {
      fontSize: 11,
      color: colors.textMuted,
      fontStyle: 'italic',
      marginTop: 6,
    },
    survivorTabsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    survivorTabBtn: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    survivorTabBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    survivorTabBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    survivorTabBtnTextActive: {
      color: '#FFF',
    },
  });
