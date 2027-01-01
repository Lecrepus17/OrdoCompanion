import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { getContrastingTextColor, ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../../theme';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import {
  AttributePentagramView,
  OrdoClassifiedStamp,
  OrdoSectionBanner,
} from '../../components/OrdoEditorialPrimitives';
import {
  CharacterAbility,
  CharacterAttack,
  CharacterAttributes,
  CharacterInventoryItem,
  CharacterMaskConfig,
  CharacterSheet,
  CompendiumEntity,
  CriticalDamageMode,
  CustomCatalogItem,
  CustomWeapon,
  DiceRollResult,
  InventoryCategoryReductionTag,
  InventoryItemCategoryGroup,
  ItemMechanic,
  ParanormalElement,
  ResolvedAttackDamage,
  SceneAmmoTracker,
  SituationalDamageToggles,
  TrainingDegree,
  WeaponAttackContext,
} from '../../types/compendium';
import { confirmAction, showAlert } from '../../utils/alert';
import { copyToClipboard } from '../../utils/clipboard';
import { normalizeCriticalDamageMode } from '../../utils/dice';
import {
  buildAttackFromCustomWeapon,
  buildCustomWeaponFromCompendiumEntity,
  buildCustomWeaponFromLegacyAttack,
  buildInventoryItemsFromCustomWeapon,
  calculateWeaponStats,
  hasWeaponCompensador,
  parseCritical,
} from '../../utils/weapons';
import {
  detectAgentDamageModifiers,
  resolveAgentAttackDamage,
  resolveAgentRitualDamage,
} from '../../utils/damageModifiers';
import { AttackPreparationModal } from '../../components/AttackPreparationModal';
import { CriticalModePromptModal } from '../../components/CriticalModePromptModal';
import { PreRollPenaltyModal } from '../../components/PreRollPenaltyModal';
import { ItemEditorModal, ItemEditorSaveResult } from '../../components/ItemEditorModal';
import { WeaponEditorModal } from '../../components/WeaponEditorModal';
import {
  buildCatalogItemFromCuratedItem,
  buildInventoryItemFromCuratedItem,
  calculateInventoryMechanicsSummary,
  calculateItemSaveDt,
  CuratedCompendiumItem,
  formatSpacesLabel,
  getCharacterInventoryReductionCapabilities,
  getCuratedCompendiumItems,
  isParanormalInventoryItem,
  isWeaponInventoryItem,
  normalizeItemCategory,
  resolveCatalogModOrCurseId,
  resolveEffectiveItemCategoryAndLoad,
  roundSpaces,
} from '../../utils/inventoryItems';
import {
  resolveAttackTestMeta,
  resolveCharacterEffectiveStats,
  resolveEffectiveCreditLimit,
} from '../../utils/characterEffectiveStats';
import {
  applySelectedPenalties,
  detectApplicableRollPenalties,
  RollPenaltyOption,
} from '../../utils/rollPenalties';
import PrintSheetModal from '../../components/PrintSheetModal';
import { RitualCardsBatchPrintModal } from '../../components/RitualCardsBatchPrintModal';
import { buildPrintableRitualFromAbility } from '../../utils/ritualCardsPrinter';
import CreateAgentModal from '../../components/CreateAgentModal';
import LevelUpModal from '../../components/LevelUpModal';
import RecalculateStatsModal from '../../components/RecalculateStatsModal';
import ProtectionModal, { ProtectionApplyPayload } from '../../components/ProtectionModal';
import InterludeModal from '../../components/InterludeModal';
import ConditionsModal from '../../components/ConditionsModal';
import { AgentAvatar } from '../../components/AgentAvatar';
import { SessionJournalPanel } from '../../components/SessionJournalPanel';
import { formatAvatarSizeKb, pickAgentAvatar } from '../../utils/agentAvatar';
import {
  evaluateMassiveDamage,
  getCalmDownDt,
  getConditionDef,
  getStabilizeDt,
  MassiveDamageResult,
  summarizeActiveConditions,
  toggleOrEscalateCondition,
} from '../../utils/conditionsEffects';
import { InterludeCalculationResult } from '../../utils/interlude';
import { encodeAgentShareCode, formatAgentSummary } from '../../utils/agentSharing';
import { createDemoCharacterSheet } from '../../utils/demoAgent';
import {
  findUnresolvedCharacterEntityRefs,
  parseFallbackEntityRef,
} from '../../utils/pendingPackEntities';
import { shouldCloseScreenOnPopState } from '../../utils/webHistoryGuard';
import { HorizontalScrollView } from '../../components/HorizontalScrollView';
import {
  OFFICIAL_SKILLS_LIST,
  SkillDefinition,
  applyCanonicalSkillGrant,
  calculateStatIncreases,
  calculateMaxStats,
  calculateCharacterVitals,
  checkPrerequisite,
  confirmUnmetPrerequisites,
  detectVitalsModifiers,
  extractCanonicalSkillGrants,
  extractPassiveAbilitySkillAndDefenseBonuses,
  getPeRoundLimit,
  getPossuidoMaxPp,
  getRitualDt,
  hasLaminaMaldita,
  mergePassiveSkillBonus,
  isSurvivorClass,
  getSurvivorStage,
  RANK_ITEM_LIMITS,
} from '../../utils/progression';
import { DEFAULT_LONG_PRESS_DELAY } from '../../types/recordPreview';
import {
  getCharacterProficiencies,
  checkWeaponProficiency,
  checkProtectionProficiency,
  getProtectionDicePenalty,
  WeaponProficiencyCheckInput,
} from '../../utils/proficiencies';
import {
  calculateEquippedProtections,
  calculateMultipleEquippedProtections,
  findProtectionByName,
  findProtectionCurse,
  isProtectionInventoryEntry,
  OFFICIAL_PROTECTION_MODIFICATIONS,
  ProtectionItem,
  resolveProtectionInventoryEntry,
  syncCharacterProtectionState,
} from '../../utils/protections';
import {
  calculateActiveItemSkillBonuses,
  BANNED_ITEM_SKILLS,
  isBannedItemSkill,
} from '../../utils/inventorySkills';

export { OFFICIAL_SKILLS_LIST, SkillDefinition, RANK_ITEM_LIMITS };

const RANKS = [
  'Civil',
  'Recruta',
  'Operador',
  'Agente Especial',
  'Oficial de Operações',
  'Agente de Elite',
] as const;

const AFFINITIES: ParanormalElement[] = [
  'Nenhum',
  'Sangue',
  'Morte',
  'Conhecimento',
  'Energia',
];

export default function CharactersScreen() {
  const { colors, isDark, visualStyle, visualStyleId } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bottomInset = Math.max(insets.bottom, 10);
  const styles = useThemedStyles(createStyles);
  const [attrLayoutOverride, setAttrLayoutOverride] = useState<'pentagram' | 'grid' | null>(null);
  const showPentagram = attrLayoutOverride
    ? attrLayoutOverride === 'pentagram'
    : visualStyle.flags.usePentagramAttributes;
  const {
    characters,
    upsertCharacter,
    deleteCharacter,
    customWeapons,
    upsertCustomWeapon,
    equipWeaponToCharacter,
    removeAttackFromCharacter,
    customItems,
    upsertCustomItem,
    equipCatalogItemToCharacter,
    entities,
    getEntityById,
    catalogBooks,
    openPdfAccessModal,
    rollSkillTest,
    rollFormula,
    rollWeaponDamage,
    userProfile,
    tableStatus,
    virtualTable,
    rollTableInitiative,
    openRecordPreview,
    openEntityPreview,
    openSkillPreview,
  } = useApp();

  const [activeCharId, setActiveCharId] = useState<string | null>(null);

  // Intercepta botão de retorno físico (Android) e do navegador (Web) para fechar a ficha e voltar à listagem de agentes
  useEffect(() => {
    if (!activeCharId) return;

    let sub: any;
    if (Platform.OS === 'android') {
      const onBackPress = () => {
        if (hasOpenModalRef.current) return false;
        setActiveCharId(null);
        return true;
      };
      sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    }

    let popActive = true;
    let closedByPop = false;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.history.pushState({ screen: 'character-sheet', charId: activeCharId }, '');
      } catch {}
      const handlePop = (event: PopStateEvent) => {
        if (!popActive) return;
        if (!shouldCloseScreenOnPopState(event?.state, 'character-sheet', hasOpenModalRef.current)) {
          return;
        }
        closedByPop = true;
        setActiveCharId(null);
      };
      window.addEventListener('popstate', handlePop);
      return () => {
        popActive = false;
        sub?.remove();
        window.removeEventListener('popstate', handlePop);
        if (!closedByPop && window.history.state?.screen === 'character-sheet') {
          window.history.back();
        }
      };
    }

    return () => {
      sub?.remove();
    };
  }, [activeCharId]);
  const [activeTab, setActiveTab] = useState<
    'geral' | 'ataques' | 'pericias' | 'habilidades' | 'inventario' | 'descricao'
  >('geral');

  // Modals
  const [pickerModalType, setPickerModalType] = useState<
    | null
    | 'origin'
    | 'class'
    | 'track'
    | 'link_compendium'
    | 'dedo_paranormal_power'
    | 'add_weapon_armaria'
    | 'add_weapon_compendium'
    | 'add_item_compendium'
    | 'add_item_depot'
  >(null);
  const [dedoPowerPickerItemId, setDedoPowerPickerItemId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [itemCompendiumFilter, setItemCompendiumFilter] = useState<'all' | InventoryItemCategoryGroup>('all');

  // Weapon Editor & Unified Attack Modals
  const [weaponEditorVisible, setWeaponEditorVisible] = useState(false);
  const [editingWeapon, setEditingWeapon] = useState<CustomWeapon | null>(null);
  const [editingLegacyAttack, setEditingLegacyAttack] = useState<CharacterAttack | null>(null);
  const [importChoiceWeapon, setImportChoiceWeapon] = useState<CustomWeapon | null>(null);
  const [deleteAttackChoice, setDeleteAttackChoice] = useState<CharacterAttack | null>(null);
  const [prepModalAttack, setPrepModalAttack] = useState<CharacterAttack | null>(null);
  const [useLaminaOcultismo, setUseLaminaOcultismo] = useState(false);
  const [versatileModes, setVersatileModes] = useState<Record<string, 0 | 1>>({});
  const [originSkillSwapActive, setOriginSkillSwapActive] = useState(false);
  const [ritualTierById, setRitualTierById] = useState<
    Record<string, 'padrao' | 'discente' | 'verdadeiro'>
  >({});

  useEffect(() => {
    setUseLaminaOcultismo(false);
    setVersatileModes({});
    setOriginSkillSwapActive(false);
    setVitalUndoStack([]);
    setQuickDamageInput('');
    setMassiveDamageAlert(null);
  }, [activeCharId]);
  const [critPromptAttack, setCritPromptAttack] = useState<{
    attack: CharacterAttack;
    isMaxDamage: boolean;
    resolved?: ResolvedAttackDamage;
    onBeforeRoll?: () => Promise<void>;
  } | null>(null);

  // Manual Ability Modal
  const [abilityModalVisible, setAbilityModalVisible] = useState(false);
  const [abName, setAbName] = useState('');
  const [abCost, setAbCost] = useState('1 PE');
  const [abOrigin, setAbOrigin] = useState('');
  const [abDesc, setAbDesc] = useState('');
  const [abType, setAbType] = useState<'habilidade' | 'ritual' | 'poder'>('habilidade');
  const [abSubCategory, setAbSubCategory] = useState<'classe' | 'paranormal' | 'trilha' | 'geral' | 'ritual'>('geral');
  const [abElement, setAbElement] = useState<string>('Nenhum');
  const [compendiumFilterTab, setCompendiumFilterTab] = useState<'all' | 'class_powers' | 'paranormal_powers' | 'rituals' | 'items' | 'mascarados'>('all');

  // Unified Item Editor & Item Mechanics Modals
  const [itemEditorVisible, setItemEditorVisible] = useState(false);
  const [editingInventoryItem, setEditingInventoryItem] = useState<CharacterInventoryItem | null>(null);
  const [draftCompendiumCatalogItem, setDraftCompendiumCatalogItem] = useState<CustomCatalogItem | null>(null);
  const [importChoiceItem, setImportChoiceItem] = useState<CustomCatalogItem | null>(null);
  const [healChoiceModal, setHealChoiceModal] = useState<{
    item: CharacterInventoryItem;
    mechanic: ItemMechanic;
  } | null>(null);

  // Print Sheet Modal
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [printingChar, setPrintingChar] = useState<CharacterSheet | null>(null);
  const [ritualBatchModalState, setRitualBatchModalState] = useState<{
    visible: boolean;
    initialIds: string[];
    extraRituals: CompendiumEntity[];
  }>({ visible: false, initialIds: [], extraRituals: [] });

  // Share Agent Modal
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [sharingChar, setSharingChar] = useState<CharacterSheet | null>(null);
  const [copiedCodeToast, setCopiedCodeToast] = useState(false);

  // Assisted Creation & Level Up Modals
  const [createAgentModalVisible, setCreateAgentModalVisible] = useState(false);
  const [levelUpModalVisible, setLevelUpModalVisible] = useState(false);
  const [recalculateModalVisible, setRecalculateModalVisible] = useState(false);
  const [protectionModalVisible, setProtectionModalVisible] = useState(false);
  const [interludeModalVisible, setInterludeModalVisible] = useState(false);
  const [conditionsModalVisible, setConditionsModalVisible] = useState(false);

  // Undo rápido de Status Vitais (últimas 10 ações em memória), Dano Rápido & Dano Massivo
  const [vitalUndoStack, setVitalUndoStack] = useState<
    Array<{
      label: string;
      snapshot: {
        pvCurrent: number;
        pvTemp?: number;
        peCurrent: number;
        peTemp?: number;
        sanCurrent: number;
        pdCurrent?: number;
        pdTemp?: number;
      };
    }>
  >([]);
  const [quickDamageInput, setQuickDamageInput] = useState('');
  const [massiveDamageAlert, setMassiveDamageAlert] = useState<MassiveDamageResult | null>(null);
  const [pendingPenaltyRoll, setPendingPenaltyRoll] = useState<{
    title: string;
    baseDice: number;
    baseBonus: number;
    baseLabel: string;
    penalties: RollPenaltyOption[];
    exemptions: string[];
    criticalThreat?: number;
    attackContext?: WeaponAttackContext;
    preAppliedTags?: string[];
    onBeforeExecute?: () => Promise<void>;
    onAfterExecute?: (res: DiceRollResult) => void;
  } | null>(null);

  const hasOpenModalRef = useRef(false);
  hasOpenModalRef.current = Boolean(
    pickerModalType ||
      protectionModalVisible ||
      interludeModalVisible ||
      conditionsModalVisible ||
      itemEditorVisible ||
      weaponEditorVisible ||
      levelUpModalVisible ||
      recalculateModalVisible ||
      abilityModalVisible ||
      shareModalVisible ||
      printModalVisible ||
      createAgentModalVisible ||
      prepModalAttack ||
      pendingPenaltyRoll ||
      importChoiceWeapon ||
      deleteAttackChoice ||
      importChoiceItem ||
      healChoiceModal ||
      critPromptAttack
  );

  const activeChar = useMemo(
    () => characters.find((c) => c.id === activeCharId) || null,
    [characters, activeCharId]
  );

  const isLaminaMalditaActive = useMemo(() => {
    if (!activeChar) return false;
    const tName = activeChar.trackId ? getEntityById(activeChar.trackId)?.name : undefined;
    return hasLaminaMaldita(activeChar, tName, getEntityById);
  }, [activeChar, getEntityById]);

  const effectiveLaminaOcultismo = isLaminaMalditaActive && useLaminaOcultismo;

  // Motor compartilhado de atributos efetivos, vitais, deslocamento, resistências, crédito e perícias (paridade 1:1 com PDF)
  const effectiveStats = useMemo(() => {
    if (!activeChar) return null;
    return resolveCharacterEffectiveStats(activeChar, { getEntityById, customWeapons });
  }, [activeChar, getEntityById, customWeapons]);

  // Proficiências Canônicas do Agente (R2)
  const characterProficiencies = useMemo(() => {
    if (!activeChar) return null;
    return getCharacterProficiencies(activeChar);
  }, [activeChar]);

  // Perfil dinâmico de modificadores de dano por agente (inclui bônus de atributos de itens)
  const agentDamageProfile = useMemo(() => {
    if (!activeChar) return null;
    return detectAgentDamageModifiers(
      activeChar,
      getEntityById,
      effectiveStats?.effectiveAttributes
    );
  }, [activeChar, getEntityById, effectiveStats?.effectiveAttributes]);

  const originSkillSwapConfig = useMemo(() => {
    if (!activeChar) return null;
    const originEnt = activeChar.originId ? getEntityById(activeChar.originId) : undefined;
    const normStr = (s?: string) =>
      (s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const oText = normStr(
      `${activeChar.originId || ''} ${originEnt?.name || ''} ${originEnt?.powerName || ''} ${(
        activeChar.abilities || []
      )
        .map((a) => a.name)
        .join(' ')}`
    );
    if (
      oText.includes('t_i') ||
      oText.includes('t.i.') ||
      oText.includes('motor de busca') ||
      activeChar.originId === 'origin__livro_base__t_i'
    ) {
      return {
        label: 'Motor de Busca — Usar Tecnologia (2 PE)',
        targetSkill: 'Tecnologia',
        peCost: 2,
      };
    }
    if (oText.includes('trambiqueiro') || oText.includes('impostor')) {
      return {
        label: 'Impostor — Usar Enganação (2 PE)',
        targetSkill: 'Enganação',
        peCost: 2,
      };
    }
    if (oText.includes('psicologo') || oText.includes('terapia')) {
      return {
        label: 'Terapia — Substituir por Profissão (2 PE)',
        targetSkill: 'Profissão',
        peCost: 2,
      };
    }
    if (oText.includes('reporter') || oText.includes('encontrar a verdade')) {
      return {
        label: 'Encontrar a Verdade — Usar Investigação (2 PE)',
        targetSkill: 'Investigação',
        peCost: 2,
      };
    }
    if (oText.includes('cosplayer') || oText.includes('nao e fantasia')) {
      return {
        label: 'Não é Fantasia — Usar Artes',
        targetSkill: 'Artes',
        peCost: 0,
      };
    }
    if (
      oText.includes('cientista') ||
      oText.includes('ex panacea') ||
      oText.includes('ex_panacea') ||
      oText.includes('existe uma explicacao')
    ) {
      return {
        label: 'Existe uma Explicação — Substituir por Ciências (2 PE)',
        targetSkill: 'Ciências',
        peCost: 2,
      };
    }
    return null;
  }, [activeChar, getEntityById]);

  // Bônus de Vestimentas e Utensílios Canônicos (R3)
  const itemSkillBonuses = useMemo(() => {
    if (effectiveStats) return effectiveStats.itemSkillBonuses;
    return {
      effectiveBonuses: {},
      activeClothesCount: 0,
      isOverLimit: false,
      exceededClothes: [],
      warnings: [],
    };
  }, [effectiveStats]);

  // Bônus passivos de Defesa, Perícias, Carga, Bloqueio e Deslocamento provenientes de Poderes, Origens e Trilhas
  const passiveAbilityBonuses = useMemo(() => {
    if (effectiveStats) return effectiveStats.passiveBonuses;
    return {
      skillBonuses: {},
      defenseOtherBonus: 0,
      loadBonus: 0,
      hasInventarioOrganizado: false,
      hasCascaGrossa: false,
      hasMagnata: false,
      displacementBonusMeters: 0,
      resistancesList: [],
    };
  }, [effectiveStats]);

  // Resumo mecânico do inventário (Espaços decimais, bônus de Mochila Militar, Braçadeira Reforçada, Maldições e limites por patente)
  const inventorySummary = useMemo(
    () =>
      effectiveStats?.invSummary ??
      calculateInventoryMechanicsSummary(activeChar?.inventory || [], {
        hasInventarioOrganizado: passiveAbilityBonuses.hasInventarioOrganizado,
        skills: activeChar?.skills,
        character: activeChar ?? undefined,
        getEntityById,
      }),
    [effectiveStats, activeChar, getEntityById, passiveAbilityBonuses.hasInventarioOrganizado]
  );

  // Lista curada e enriquecida de itens do compêndio
  const curatedCompendiumItems = useMemo(
    () => getCuratedCompendiumItems(entities),
    [entities]
  );

  // Intercepta botão de retorno físico (Android) para fechar sub-modais de confirmação de armas e itens
  useEffect(() => {
    if (!importChoiceWeapon && !deleteAttackChoice && !importChoiceItem && !healChoiceModal) return;
    if (Platform.OS !== 'web' && typeof document === 'undefined') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (healChoiceModal) {
          setHealChoiceModal(null);
          return true;
        }
        if (importChoiceItem) {
          setImportChoiceItem(null);
          return true;
        }
        if (deleteAttackChoice) {
          setDeleteAttackChoice(null);
          return true;
        }
        if (importChoiceWeapon) {
          setImportChoiceWeapon(null);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }
    return undefined;
  }, [importChoiceWeapon, deleteAttackChoice, importChoiceItem, healChoiceModal]);

  // Helper para resolver informações de arma para checagem de proficiência
  const getAttackWeaponInfo = (atk: CharacterAttack): WeaponProficiencyCheckInput => {
    const inferWeaponTypeFromAttack = (rawRange?: string, skillName?: string): 'Corpo a corpo' | 'Disparo' | 'Fogo' => {
      const r = (rawRange || '').trim().toLowerCase();
      if (skillName === 'Luta' || r.includes('corpo') || r === '—' || r === '-' || !r) {
        return 'Corpo a corpo';
      }
      return 'Fogo';
    };
    if (atk.customWeaponId) {
      const cw = customWeapons.find((w) => w.id === atk.customWeaponId);
      if (cw) {
        return {
          name: cw.name,
          proficiency: atk.proficiency || cw.proficiency,
          weaponType: cw.weaponType,
          ammoType: cw.ammoType,
        };
      }
    }
    const ent = entities.find((e) => e.name.toLowerCase() === atk.name.toLowerCase());
    if (ent) {
      const prof = (atk.proficiency ||
        ent.proficiency ||
        (ent.subCategory?.includes('Tática')
          ? 'Tática'
          : ent.subCategory?.includes('Pesada')
          ? 'Pesada'
          : 'Simples')) as any;
      const isMelee =
        ent.subCategory?.includes('Corpo') ||
        ent.handedness?.includes('Corpo') ||
        ent.range === 'Corpo a corpo' ||
        ((!ent.range || ent.range === '—') && atk.skillName === 'Luta');
      const isDisparo = ent.subCategory?.includes('Disparo');
      const ammo = (ent.description || '').includes('Balas longas') ? 'Balas longas' : undefined;
      return {
        name: ent.name,
        proficiency: prof,
        weaponType: isMelee ? 'Corpo a corpo' : isDisparo ? 'Disparo' : 'Fogo',
        ammoType: ammo,
      };
    }
    if (atk.proficiency) {
      return {
        name: atk.name,
        proficiency: atk.proficiency,
        weaponType: inferWeaponTypeFromAttack(atk.range, atk.skillName),
      };
    }
    return {
      name: atk.name,
      proficiency: 'Simples',
      weaponType: inferWeaponTypeFromAttack(atk.range, atk.skillName),
    };
  };

  const buildProtectionPatchForInventory = (nextInventory: CharacterInventoryItem[]) => {
    const sync = syncCharacterProtectionState(nextInventory, {
      hasTanqueDeGuerra: passiveAbilityBonuses.hasTanqueDeGuerra,
      defenseOther: activeChar?.defenseOther || 0,
    });
    return {
      inventory: nextInventory,
      defenseEquip: sync.defenseEquip,
      defenseBonus: sync.defenseBonus,
      protection: sync.protection,
    };
  };

  const handleToggleEquipItem = async (itemId: string) => {
    if (!activeChar?.inventory) return;
    const toggledItem = activeChar.inventory.find((it) => it.id === itemId);
    const updated = activeChar.inventory.map((it) => {
      if (it.id === itemId) {
        return { ...it, equipped: !it.equipped };
      }
      return it;
    });

    if (toggledItem && isProtectionInventoryEntry(toggledItem)) {
      await updateActiveChar(buildProtectionPatchForInventory(updated));
      return;
    }

    await updateActiveChar({ inventory: updated });
  };

  const {
    originsList,
    classesList,
    tracksList,
    ritualsList,
    powersList,
    compendiumWeapons,
    equipableEntities,
  } = useMemo(() => {
    const origins: CompendiumEntity[] = [];
    const classes: CompendiumEntity[] = [];
    const tracks: CompendiumEntity[] = [];
    const rituals: CompendiumEntity[] = [];
    const powers: CompendiumEntity[] = [];
    const weapons: CompendiumEntity[] = [];
    const equipables: CompendiumEntity[] = [];

    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      const cat = e.category;
      if (cat === 'origin') origins.push(e);
      else if (cat === 'class') classes.push(e);
      else if (cat === 'track') tracks.push(e);
      else if (cat === 'ritual') {
        rituals.push(e);
        equipables.push(e);
      } else if (cat === 'power') {
        powers.push(e);
        equipables.push(e);
      } else if (cat === 'weapon') {
        weapons.push(e);
        equipables.push(e);
      } else if (cat === 'item') {
        if (Boolean(e.damage)) {
          weapons.push(e);
        }
        equipables.push(e);
      }
    }

    return {
      originsList: origins,
      classesList: classes,
      tracksList: tracks,
      ritualsList: rituals,
      powersList: powers,
      compendiumWeapons: weapons,
      equipableEntities: equipables,
    };
  }, [entities]);

  const handleFinishAssistedAgent = async (sheet: CharacterSheet) => {
    setCreateAgentModalVisible(false);
    await upsertCharacter(sheet);
    setActiveCharId(sheet.id);
    setActiveTab('geral');
  };

  const handleApplyLevelUp = async (updated: CharacterSheet) => {
    await upsertCharacter(updated);
  };

  const handleCreateNewAgent = async () => {
    setCreateAgentModalVisible(false);
    const defaultOrigin = originsList[0];
    const preferredClassEntity = classesList.find((c) =>
      userProfile?.preferredClass &&
      c.name.toLowerCase().includes(userProfile.preferredClass.toLowerCase())
    );
    const defaultClass = preferredClassEntity || classesList[0];
    const isSobrevivente = isSurvivorClass(defaultClass?.name);
    const defaultAttrs: CharacterAttributes = isSobrevivente
      ? { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 1 }
      : { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 2 };
    const stats = isSobrevivente
      ? calculateMaxStats(defaultClass?.name || 'Sobrevivente', 0, defaultAttrs, { survivorStage: 1 })
      : calculateMaxStats(defaultClass?.name || 'Combatente', 5, defaultAttrs);
    const standardLimits = isSobrevivente ? RANK_ITEM_LIMITS['Civil'] : RANK_ITEM_LIMITS['Recruta'];

    const newSheet: CharacterSheet = {
      id: `char_${Date.now()}`,
      name: 'Novo Agente',
      player: userProfile?.playerName || '',
      nex: isSobrevivente ? 0 : 5,
      survivorStage: isSobrevivente ? 1 : undefined,
      displacement: '9m',
      peRound: isSobrevivente ? 1 : stats.peRound,
      dtRituals: stats.dtRituals,
      rank: isSobrevivente ? 'Civil' : 'Recruta',
      prestige: 0,
      creditLimit: isSobrevivente ? 'Baixo' : 'Baixo',
      maxLoadBonus: 0,
      itemLimits: {
        cat1: standardLimits.cat1,
        cat2: standardLimits.cat2,
        cat3: standardLimits.cat3,
        cat4: standardLimits.cat4,
      },
      originId: defaultOrigin?.id || '',
      classId: defaultClass?.id || '',
      trackId: '',
      affinity: 'Nenhum',
      attributes: defaultAttrs,
      pvCurrent: stats.pvMax,
      pvMax: stats.pvMax,
      peCurrent: stats.peMax,
      peMax: stats.peMax,
      sanCurrent: stats.sanMax,
      sanMax: stats.sanMax,
      useDeterminationPoints: false,
      pdCurrent: stats.pdMax,
      pdMax: stats.pdMax,
      defenseBonus: 0,
      defenseEquip: 0,
      defenseOther: 0,
      protection: '',
      resistances: '',
      skills: {},
      attacks: [],
      abilities: isSobrevivente ? [
        {
          id: `ab_cls_${Date.now()}`,
          name: 'Empenho (1º Estágio)',
          cost: '1 PE',
          originPage: 'Sobrevivendo ao Horror p. 31',
          description: 'Quando faz um teste de perícia, você pode gastar 1 PE para receber +2 nesse teste.',
          type: 'habilidade',
        }
      ] : [],
      inventory: [],
      appearance: '',
      personality: '',
      history: '',
      objective: '',
      entityIds: [],
      notes: '',
      transcendEvery5Nex: false,
      updatedAt: new Date().toISOString(),
    };

    await upsertCharacter(newSheet);
    setActiveCharId(newSheet.id);
    setActiveTab('geral');
  };

  const handleLoadDemoAgent = async () => {
    const combatenteClass = classesList.find((c) =>
      c.name.toLowerCase().includes('combatente')
    );
    const demoSheet = createDemoCharacterSheet({
      playerName: userProfile?.playerName,
      classId: combatenteClass?.id || classesList[0]?.id || '',
    });
    await upsertCharacter(demoSheet);
    setActiveCharId(demoSheet.id);
    setActiveTab('geral');
  };

  const updateActiveChar = async (patch: Partial<CharacterSheet>) => {
    if (!activeChar) return;
    const updated: CharacterSheet = {
      ...activeChar,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await upsertCharacter(updated);
  };

  const updateVitalsWithUndo = async (patch: Partial<CharacterSheet>, label: string) => {
    if (!activeChar) return;
    const snapshot = {
      pvCurrent: activeChar.pvCurrent,
      pvTemp: activeChar.pvTemp,
      peCurrent: activeChar.peCurrent,
      peTemp: activeChar.peTemp,
      sanCurrent: activeChar.sanCurrent,
      pdCurrent: activeChar.pdCurrent,
      pdTemp: activeChar.pdTemp,
    };
    setVitalUndoStack((prev) => [{ label, snapshot }, ...prev].slice(0, 10));
    await updateActiveChar(patch);
  };

  const handleUndoVitals = async () => {
    if (!activeChar || vitalUndoStack.length === 0) return;
    const [latest, ...rest] = vitalUndoStack;
    setVitalUndoStack(rest);
    setMassiveDamageAlert(null);
    await updateActiveChar(latest.snapshot);
  };

  const applyPvDamageWithMassiveCheck = async (damageAmount: number) => {
    if (!activeChar || damageAmount <= 0) return;
    const curTemp = activeChar.pvTemp || 0;
    const fromTemp = Math.min(curTemp, damageAmount);
    const remDmg = damageAmount - fromTemp;
    const nextPv = Math.max(0, activeChar.pvCurrent - remDmg);
    const maxPv = effectiveStats?.effectivePvMax ?? activeChar.pvMax;

    await updateVitalsWithUndo(
      {
        pvTemp: curTemp - fromTemp,
        pvCurrent: nextPv,
      },
      `Dano -${damageAmount} PV`
    );

    const massive = evaluateMassiveDamage(damageAmount, maxPv, nextPv);
    if (massive.triggered) {
      setMassiveDamageAlert(massive);
    } else if (nextPv <= 0) {
      setMassiveDamageAlert(null);
    }
  };

  const handleApplyInterlude = async (result: InterludeCalculationResult) => {
    if (!activeChar) return;
    await updateVitalsWithUndo(result.patch, 'Cena de Interlúdio');
  };

  const attackUsesAmmo = (atk: CharacterAttack, linkedWeapon?: CustomWeapon): boolean => {
    const wInfo = getAttackWeaponInfo(atk);
    const isThrownOnly = /arremesso/i.test(atk.special || '') && wInfo.weaponType === 'Corpo a corpo';
    if (isThrownOnly) return false;
    if (wInfo.weaponType === 'Fogo' || wInfo.weaponType === 'Disparo') return true;
    if (linkedWeapon?.ammoType && linkedWeapon.ammoType !== 'Nenhuma') return true;
    const rawRange = (atk.range || '').trim().toLowerCase();
    const isRanged = rawRange !== '' && !rawRange.includes('corpo') && rawRange !== '—' && rawRange !== '-';
    if (
      isRanged &&
      (/bal[íi]stico|muni[çc][ãa]o|fogo|disparo|flecha|cartucho/i.test(atk.special || '') ||
        atk.skillName === 'Pontaria')
    ) {
      return true;
    }
    return false;
  };

  const getAttackAmmoTracker = (atk: CharacterAttack): SceneAmmoTracker => {
    const saved = activeChar?.sceneAmmoByAttackId?.[atk.id];
    if (saved) return saved;
    const invPacks = (activeChar?.inventory || [])
      .filter(
        (it) =>
          it.isAmmoForWeaponId === atk.id ||
          (atk.customWeaponId &&
            it.customWeaponId === atk.customWeaponId &&
            it.subCategoryGroup === 'municao')
      )
      .reduce((acc, it) => acc + (it.quantity ?? 1), 0);
    return {
      packsRemaining: invPacks > 0 ? invPacks : 2,
      sceneLoaded: false,
      shotsUsed: 0,
    };
  };

  const handleApplyRecalculate = async (patch: Partial<CharacterSheet>) => {
    if (!activeChar) return;
    await updateActiveChar(patch);
    setRecalculateModalVisible(false);
  };

  const handleToggleDeterminationMode = () => {
    if (!activeChar) return;
    const nextUsePd = !activeChar.useDeterminationPoints;
    const calc = calculateCharacterVitals(
      { ...activeChar, useDeterminationPoints: nextUsePd },
      getEntityById
    );
    const hasActiveMask = Boolean(activeChar.maskConfig?.enabled && activeChar.maskConfig?.isActive);
    const maskBonus = hasActiveMask ? 10 : 0;
    const targetPdMax = calc.pdMax + maskBonus;
    const itemPdBonus = effectiveStats?.itemPdBonusTotal || 0;
    const displayPdMax = targetPdMax + itemPdBonus;

    confirmAction({
      title: nextUsePd ? 'Ativar Pontos de Determinação (PD)?' : 'Voltar para PE e Sanidade?',
      message: nextUsePd
        ? `Regra opcional de Sobrevivendo ao Horror (p. 105): unifica PE e Sanidade em PD (Máx calculado: ${displayPdMax} PD). PV permanece separado.`
        : `Restaura as barras separadas de PE (${activeChar.peCurrent}/${effectiveStats?.effectivePeMax ?? activeChar.peMax}) e Sanidade (${activeChar.sanCurrent}/${effectiveStats?.effectiveSanMax ?? activeChar.sanMax}).`,
      confirmText: nextUsePd ? 'Ativar Modo PD' : 'Voltar ao Padrão',
      cancelText: 'Cancelar',
      onConfirm: () => {
        if (nextUsePd) {
          updateActiveChar({
            useDeterminationPoints: true,
            pdMax: targetPdMax,
            pdCurrent:
              activeChar.pdCurrent !== undefined
                ? Math.min(displayPdMax, activeChar.pdCurrent)
                : displayPdMax,
          });
        } else {
          updateActiveChar({ useDeterminationPoints: false });
        }
      },
    });
  };

  const handleRankChange = async (rk: typeof RANKS[number]) => {
    const limits = RANK_ITEM_LIMITS[rk];
    await updateActiveChar({
      rank: rk,
      creditLimit: resolveEffectiveCreditLimit(
        rk,
        undefined,
        effectiveStats?.passiveBonuses.hasMagnata ?? false
      ),
      itemLimits: {
        cat1: limits.cat1,
        cat2: limits.cat2,
        cat3: limits.cat3,
        cat4: limits.cat4,
      },
    });
  };

  const cycleSkillDegree = async (skillName: string) => {
    if (!activeChar) return;
    const current = activeChar.skills[skillName]?.degree || 0;
    const nextOrder: TrainingDegree[] = [0, 5, 10, 15];
    const nextDegree = nextOrder[(nextOrder.indexOf(current) + 1) % nextOrder.length];
    await updateActiveChar({
      skills: {
        ...activeChar.skills,
        [skillName]: {
          degree: nextDegree,
          bonus: activeChar.skills[skillName]?.bonus || 0,
          customName: activeChar.skills[skillName]?.customName,
        },
      },
    });
  };

  const updateSkillOtherBonus = async (skillName: string, delta: number) => {
    if (!activeChar) return;
    const currentEntry = activeChar.skills[skillName] || { degree: 0, bonus: 0 };
    const baseDisplayBonus = mergePassiveSkillBonus(
      currentEntry.bonus || 0,
      passiveAbilityBonuses.skillBonuses[skillName] || 0
    );
    const nextBonus = Math.max(-10, Math.min(20, baseDisplayBonus + delta));
    await updateActiveChar({
      skills: {
        ...activeChar.skills,
        [skillName]: {
          ...currentEntry,
          bonus: nextBonus,
        },
      },
    });
  };

  // Attacks actions
  const openNewAttackModal = () => {
    setEditingWeapon(null);
    setEditingLegacyAttack(null);
    setWeaponEditorVisible(true);
  };

  const openEditAttackModal = (atk: CharacterAttack) => {
    const linked = atk.customWeaponId
      ? customWeapons.find((w) => w.id === atk.customWeaponId)
      : undefined;
    const weaponToEdit = linked || buildCustomWeaponFromLegacyAttack(atk, entities, atk.customWeaponId);
    setEditingWeapon(weaponToEdit);
    setEditingLegacyAttack(atk);
    setWeaponEditorVisible(true);
  };

  const openEditInventoryItem = (it: CharacterInventoryItem) => {
    if (!it.isAmmoForWeaponId) {
      if (it.customWeaponId) {
        const linked = customWeapons.find((w) => w.id === it.customWeaponId);
        const matchedAttack = (activeChar?.attacks || []).find(
          (a) =>
            a.id === it.linkedAttackId ||
            (it.customWeaponId && a.customWeaponId === it.customWeaponId)
        );
        if (linked) {
          setEditingWeapon(linked);
          setEditingLegacyAttack(matchedAttack || null);
          setWeaponEditorVisible(true);
          return;
        }
        if (matchedAttack) {
          openEditAttackModal(matchedAttack);
          return;
        }
      } else if (it.linkedAttackId) {
        const matchedAttack = (activeChar?.attacks || []).find((a) => a.id === it.linkedAttackId);
        if (matchedAttack) {
          openEditAttackModal(matchedAttack);
          return;
        }
      }
    }
    setEditingInventoryItem(it);
    setItemEditorVisible(true);
  };

  const handleSaveAgentWeapon = async (savedWeapon: CustomWeapon) => {
    const existedInArmory = customWeapons.some((w) => w.id === savedWeapon.id);
    await upsertCustomWeapon(savedWeapon);

    if (activeChar) {
      if (!editingWeapon) {
        // Arma recém-criada direto na ficha do agente: vincula em Ataques e Inventário
        await equipWeaponToCharacter(savedWeapon, activeChar.id, {
          mode: 'shared',
          includeAmmo: true,
        });
      } else if (!existedInArmory && editingLegacyAttack) {
        // Caso especial de ataque legado ainda não presente na Armaria (ex.: ficha importada/mock)
        const syncedAttack = buildAttackFromCustomWeapon(savedWeapon, {
          existingAttack: editingLegacyAttack,
          linkMode: editingLegacyAttack.linkMode || 'shared',
          sourceWeaponId: editingLegacyAttack.sourceWeaponId,
        });
        const nextInventory = (activeChar.inventory || []).map((invItem) => {
          if (
            !invItem.isAmmoForWeaponId &&
            (invItem.linkedAttackId === editingLegacyAttack.id ||
              invItem.customWeaponId === savedWeapon.id)
          ) {
            return buildInventoryItemsFromCustomWeapon(savedWeapon, {
              attackId: syncedAttack.id,
              includeAmmo: false,
              existingWeaponItem: invItem,
            }).weaponItem;
          }
          return invItem;
        });
        await updateActiveChar({
          attacks: (activeChar.attacks || []).map((a) =>
            a.id === editingLegacyAttack.id ? syncedAttack : a
          ),
          inventory: nextInventory,
        });
      }
    }

    setWeaponEditorVisible(false);
    setEditingWeapon(null);
    setEditingLegacyAttack(null);
  };

  const handleAddWeaponFromArmaria = (weapon: CustomWeapon) => {
    if (!activeChar) return;
    setPickerModalType(null);
    setImportChoiceWeapon(weapon);
  };

  const handleConfirmImportArmariaWeapon = async (mode: 'shared' | 'duplicate') => {
    if (!activeChar || !importChoiceWeapon) return;
    const weapon = importChoiceWeapon;
    setImportChoiceWeapon(null);
    await equipWeaponToCharacter(weapon, activeChar.id, {
      mode,
      includeAmmo: true,
    });
    setPickerModalType(null);
  };

  const handleAddWeaponFromCompendium = async (ent: CompendiumEntity) => {
    if (!activeChar) return;
    const newWeapon = buildCustomWeaponFromCompendiumEntity(ent);
    await upsertCustomWeapon(newWeapon);
    await equipWeaponToCharacter(newWeapon, activeChar.id, {
      mode: 'shared',
      includeAmmo: true,
    });
    setPickerModalType(null);
  };

  const resolveAttackForActiveChar = (
    attack: CharacterAttack,
    toggles?: SituationalDamageToggles
  ): ResolvedAttackDamage | undefined => {
    if (!activeChar) return undefined;
    const linked = attack.customWeaponId
      ? customWeapons.find((w) => w.id === attack.customWeaponId)
      : undefined;
    const vMode = toggles?.versatileMode ?? (versatileModes[attack.id] === 1 ? 1 : 0);
    return resolveAgentAttackDamage({
      attack,
      character: activeChar,
      customWeapon: linked,
      toggles: { ...(toggles || {}), versatileMode: vMode },
      profile: agentDamageProfile || undefined,
      getEntityById,
    });
  };

  const executeOrPromptPenaltyRoll = (params: {
    title: string;
    attributeKey: keyof CharacterAttributes;
    skillName?: string;
    baseDice: number;
    baseBonus: number;
    baseLabel: string;
    criticalThreat?: number;
    attackContext?: WeaponAttackContext;
    preAppliedTags?: string[];
    isAttackRoll?: boolean;
    isMeleeAttack?: boolean;
    skipIndefesoCheck?: boolean;
    onBeforeExecute?: () => Promise<void>;
    onAfterExecute?: (res: DiceRollResult) => void;
  }) => {
    if (!activeChar) return;
    const normSkillCheck = (params.skillName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const condSum = summarizeActiveConditions(activeChar.activeConditions);
    if (!params.skipIndefesoCheck && condSum.autoFailReflexos && normSkillCheck === 'reflexos') {
      confirmAction({
        title: 'Condição: Indefeso',
        message:
          'Este agente está Indefeso e falha automaticamente em testes de Reflexos (Livro Base). Deseja rolar mesmo assim por exceção de mesa?',
        confirmText: 'Rolar mesmo assim',
        cancelText: 'Falha automática',
        onConfirm: () => {
          executeOrPromptPenaltyRoll({
            ...params,
            skipIndefesoCheck: true,
            preAppliedTags: [...(params.preAppliedTags || []), 'Indefeso (exceção)'],
          });
        },
      });
      return;
    }
    const { penalties, exemptions } = detectApplicableRollPenalties({
      character: activeChar,
      attributeKey: params.attributeKey,
      skillName: params.skillName,
      currentLoad,
      maxLoad,
      ownedKits: inventorySummary.ownedKits,
      isAttackRoll: params.isAttackRoll,
      isMeleeAttack: params.isMeleeAttack,
    });

    if (penalties.length === 0) {
      const preTags =
        params.preAppliedTags && params.preAppliedTags.length > 0
          ? params.preAppliedTags
          : undefined;
      if (params.onBeforeExecute) {
        params.onBeforeExecute().then(() => {
          const res = rollSkillTest(
            params.baseDice,
            params.baseBonus,
            params.baseLabel,
            params.criticalThreat,
            params.attackContext,
            preTags
          );
          params.onAfterExecute?.(res);
        });
      } else {
        const res = rollSkillTest(
          params.baseDice,
          params.baseBonus,
          params.baseLabel,
          params.criticalThreat,
          params.attackContext,
          preTags
        );
        params.onAfterExecute?.(res);
      }
      return;
    }

    setPendingPenaltyRoll({
      title: params.title,
      baseDice: params.baseDice,
      baseBonus: params.baseBonus,
      baseLabel: params.baseLabel,
      penalties,
      exemptions,
      criticalThreat: params.criticalThreat,
      attackContext: params.attackContext,
      preAppliedTags: params.preAppliedTags,
      onBeforeExecute: params.onBeforeExecute,
      onAfterExecute: params.onAfterExecute,
    });
  };

  const handleRollAttackTest = (
    attack: CharacterAttack,
    resolvedOverride?: ResolvedAttackDamage,
    toggles?: SituationalDamageToggles,
    onBeforeExecute?: () => Promise<void>
  ) => {
    if (!activeChar || !effectiveStats) return;
    const resolved = resolvedOverride || resolveAttackForActiveChar(attack);
    const testMeta = resolveAttackTestMeta(activeChar, attack, effectiveStats, {
      useLaminaOcultismo: effectiveLaminaOcultismo,
    });
    const { skillName, attrKey, attrVal } = testMeta;
    const maskTestBonus = effectiveStats.maskTestBonus;
    const totalBonus = testMeta.totalBonus + (resolved?.attackBonusFromToggles || 0);

    const weaponInfo = getAttackWeaponInfo(attack);
    const profCheck = characterProficiencies
      ? checkWeaponProficiency(weaponInfo, characterProficiencies)
      : { isProficient: true };

    let effectiveDice = attrVal;
    let penaltySuffix = '';
    const preAppliedTags: string[] = [];

    if (!profCheck.isProficient) {
      effectiveDice -= 2;
      penaltySuffix += ' [Sem Proficiência: -2d20]';
      preAppliedTags.push('Sem Proficiência: -2d20');
    }

    const protPen = getProtectionDicePenalty(activeChar, attrKey);
    if (protPen !== 0) {
      effectiveDice += protPen;
      penaltySuffix += ' [Penalidade de Proteção: -2d20]';
      preAppliedTags.push('Proteção s/ Proficiência: -2d20');
    }

    if (toggles?.rajadaActive) {
      const linkedWeapon = attack.customWeaponId
        ? customWeapons.find((w) => w.id === attack.customWeaponId)
        : undefined;
      if (hasWeaponCompensador(attack, linkedWeapon)) {
        penaltySuffix += ' [Rajada: Compensador anula -1d20]';
      } else {
        effectiveDice -= 1;
        penaltySuffix += ' [Rajada: -1d20]';
        preAppliedTags.push('Rajada: -1d20');
      }
    }

    const effectiveDamage = resolved?.displayDamage || attack.damage;
    const effectiveCritical = resolved?.formattedCritical || attack.critical;
    const parsedCrit = parseCritical(effectiveCritical);
    const itemNote = testMeta.itemBonus > 0
      ? ` [Item: +${testMeta.itemBonus} ${testMeta.itemSourceName || ''}]`
      : '';
    const maskRollNote = maskTestBonus > 0 ? ' [Forma Suprema: +5]' : '';

    const isMeleeAttack =
      skillName === 'Luta' || (attack.range || '').toLowerCase().includes('corpo');

    executeOrPromptPenaltyRoll({
      title: `Ataque: ${attack.name} (${skillName})`,
      attributeKey: attrKey,
      skillName,
      baseDice: effectiveDice,
      baseBonus: totalBonus,
      baseLabel: `Ataque: ${attack.name} (${skillName})${itemNote}${penaltySuffix}${maskRollNote}`,
      criticalThreat: parsedCrit.threat,
      attackContext: {
        weaponName: attack.name,
        damage: effectiveDamage,
        critical: effectiveCritical,
        attackId: attack.id,
        normalFormula: resolved?.normalFormula,
        criticalFormula: resolved?.criticalFormula,
      },
      preAppliedTags,
      isAttackRoll: true,
      isMeleeAttack,
      onBeforeExecute,
    });
  };

  const handleRollAttackDamage = (
    attack: CharacterAttack,
    isCrit: boolean,
    chosenMode?: CriticalDamageMode,
    isMaxDamage = false,
    resolvedOverride?: ResolvedAttackDamage,
    onBeforeRoll?: () => Promise<void>
  ) => {
    const resolved = resolvedOverride || resolveAttackForActiveChar(attack);
    const rawMode =
      chosenMode ||
      (attack.criticalDamageMode && attack.criticalDamageMode !== 'default'
        ? attack.criticalDamageMode
        : activeChar?.criticalDamageMode && activeChar.criticalDamageMode !== 'default'
        ? activeChar.criticalDamageMode
        : userProfile?.criticalDamageMode || 'multiply_dice');
    const effectiveMode = normalizeCriticalDamageMode(rawMode);

    if (isCrit && effectiveMode === 'ask_user') {
      setCritPromptAttack({ attack, isMaxDamage, resolved, onBeforeRoll });
      return;
    }

    const effectiveDamage = resolved?.displayDamage || attack.damage;
    const effectiveCritical = resolved?.formattedCritical || attack.critical;

    rollWeaponDamage({
      weaponName: attack.name,
      damage: effectiveDamage,
      critical: effectiveCritical,
      normalFormula: resolved?.normalFormula,
      criticalFormula: resolved?.criticalFormula,
      isCrit,
      isMaxDamage,
      mode: effectiveMode,
      attackContext: {
        weaponName: attack.name,
        damage: effectiveDamage,
        critical: effectiveCritical,
        attackId: attack.id,
        normalFormula: resolved?.normalFormula,
        criticalFormula: resolved?.criticalFormula,
      },
    });
  };

  const handleConfirmPreparedRoll = async ({
    mode,
    resolved,
    toggles,
  }: {
    mode: 'attack' | 'damage' | 'crit';
    resolved: ResolvedAttackDamage;
    toggles: SituationalDamageToggles;
  }) => {
    if (!activeChar || !prepModalAttack) return;
    const attack = prepModalAttack;
    setPrepModalAttack(null);
    if (toggles.versatileMode !== undefined) {
      setVersatileModes((prev) => ({ ...prev, [attack.id]: toggles.versatileMode! }));
    }

    const spendPreparedPe = async () => {
      if (resolved.totalPeCost > 0) {
        const spendPatch = spendPeWithTempFirst(resolved.totalPeCost);
        await updateActiveChar(spendPatch);
      }
    };

    if (mode === 'attack') {
      handleRollAttackTest(attack, resolved, toggles, spendPreparedPe);
    } else if (mode === 'crit') {
      const rawCritMode =
        attack.criticalDamageMode && attack.criticalDamageMode !== 'default'
          ? attack.criticalDamageMode
          : activeChar?.criticalDamageMode && activeChar.criticalDamageMode !== 'default'
          ? activeChar.criticalDamageMode
          : userProfile?.criticalDamageMode || 'multiply_dice';
      const willPromptCritMode = normalizeCriticalDamageMode(rawCritMode) === 'ask_user';
      if (willPromptCritMode) {
        handleRollAttackDamage(
          attack,
          true,
          undefined,
          Boolean(resolved.isMaxCritDamage),
          resolved,
          spendPreparedPe
        );
      } else {
        await spendPreparedPe();
        handleRollAttackDamage(attack, true, undefined, Boolean(resolved.isMaxCritDamage), resolved);
      }
    } else {
      await spendPreparedPe();
      handleRollAttackDamage(attack, false, undefined, false, resolved);
    }
  };

  // Abilities actions
  const handleSaveAbility = async () => {
    if (!activeChar || !abName.trim()) return;
    const existing = activeChar.abilities || [];
    const defaultOrigin =
      abSubCategory === 'paranormal'
        ? `Poder Paranormal${abElement !== 'Nenhum' ? ` (${abElement})` : ''}`
        : abSubCategory === 'classe'
        ? `Poder de ${classObj?.name || 'Classe'}`
        : abType === 'ritual'
        ? `Ritual${abElement !== 'Nenhum' ? ` (${abElement})` : ''}`
        : 'Habilidade Manual';

    const newAb: CharacterAbility = {
      id: `ab_${Date.now()}`,
      name: abName.trim(),
      cost: abCost.trim() || 'Passiva',
      originPage: abOrigin.trim() || defaultOrigin,
      description: abDesc.trim(),
      type: abType,
    };
    // Adicionar habilidade manual não aumenta NEX
    await updateActiveChar({ abilities: [...existing, newAb] });
    setAbilityModalVisible(false);
  };

  const handleSpendAbilityPE = async (costText: string, abilityName: string) => {
    if (!activeChar) return;
    const match = costText.match(/(\d+)/);
    const basePeCost = match ? parseInt(match[1], 10) : 1;
    const condDelta = summarizeActiveConditions(activeChar.activeConditions).peCostDelta;
    const peCost = basePeCost > 0 ? basePeCost + condDelta : 0;
    const isPd = Boolean(activeChar.useDeterminationPoints);
    const label = isPd ? 'PD' : 'PE';
    const spendPatch = spendPeWithTempFirst(peCost);
    await updateActiveChar(spendPatch);
    const remaining = isPd ? (spendPatch.pdCurrent ?? 0) : (spendPatch.peCurrent ?? 0);
    const maxVal = isPd
      ? (effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1))
      : (effectiveStats?.effectivePeMax ?? activeChar.peMax);
    const extraNote = condDelta > 0 ? ` (inclui +${condDelta} ${label} de Alquebrado)` : '';
    showAlert(`${label} Gasto`, `-${peCost} ${label} usado em "${abilityName}"${extraNote}. ${label} restante: ${remaining}/${maxVal}`);
  };

  // Inventory actions
  const handleSaveUnifiedItem = async (result: ItemEditorSaveResult) => {
    if (!activeChar) return;
    const { catalogItem, quantity, charges, alsoSaveToDepot } = result;
    const existing = activeChar.inventory || [];

    if (alsoSaveToDepot) {
      await upsertCustomItem(catalogItem);
    }

    if (editingInventoryItem) {
      const updatedInvItem: CharacterInventoryItem = {
        ...editingInventoryItem,
        name: catalogItem.name,
        category: catalogItem.finalCategory,
        spaces: catalogItem.finalSpaces,
        details: catalogItem.details,
        itemType: catalogItem.itemType,
        isVestimenta: catalogItem.itemType === 'vestimenta',
        isUtensilio: catalogItem.itemType === 'utensilio',
        skillBonus: catalogItem.skillBonus,
        targetSkill: catalogItem.targetSkill,
        secondarySkill: catalogItem.secondarySkill,
        secondaryBonus: catalogItem.secondaryBonus,
        instrumentalSkill: catalogItem.instrumentalSkill,
        justification: catalogItem.justification,
        quantity,
        consumable: catalogItem.consumable,
        maxCharges: catalogItem.maxCharges,
        charges:
          catalogItem.maxCharges !== undefined
            ? Math.min(charges ?? catalogItem.maxCharges, catalogItem.maxCharges)
            : undefined,
        subCategoryGroup: catalogItem.subCategoryGroup,
        element: catalogItem.element,
        sourceEntityId: catalogItem.baseItemId,
        customItemId: alsoSaveToDepot ? catalogItem.id : editingInventoryItem.customItemId,
        linkMode: alsoSaveToDepot
          ? editingInventoryItem.linkMode || 'shared'
          : editingInventoryItem.linkMode,
        modifications: [...(catalogItem.modifications || [])],
        customModifications: catalogItem.customModifications
          ? catalogItem.customModifications.map((m) => ({ ...m }))
          : undefined,
        loadBonus: catalogItem.loadBonus,
        blockRdBonus: catalogItem.blockRdBonus,
        mechanics: (catalogItem.mechanics || []).map((m) => ({ ...m })),
      };
      const nextInv = existing.map((it) => (it.id === editingInventoryItem.id ? updatedInvItem : it));
      const protAffected =
        isProtectionInventoryEntry(editingInventoryItem) || isProtectionInventoryEntry(updatedInvItem);
      await updateActiveChar(
        protAffected ? buildProtectionPatchForInventory(nextInv) : { inventory: nextInv }
      );
    } else {
      const newItem: CharacterInventoryItem = {
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: catalogItem.name,
        category: catalogItem.finalCategory,
        spaces: catalogItem.finalSpaces,
        details: catalogItem.details,
        equipped: true,
        itemType: catalogItem.itemType,
        isVestimenta: catalogItem.itemType === 'vestimenta',
        isUtensilio: catalogItem.itemType === 'utensilio',
        skillBonus: catalogItem.skillBonus,
        targetSkill: catalogItem.targetSkill,
        secondarySkill: catalogItem.secondarySkill,
        secondaryBonus: catalogItem.secondaryBonus,
        instrumentalSkill: catalogItem.instrumentalSkill,
        justification: catalogItem.justification,
        quantity,
        charges,
        maxCharges: catalogItem.maxCharges,
        consumable: catalogItem.consumable,
        subCategoryGroup: catalogItem.subCategoryGroup,
        element: catalogItem.element,
        sourceEntityId: catalogItem.baseItemId,
        customItemId: alsoSaveToDepot ? catalogItem.id : undefined,
        linkMode: alsoSaveToDepot ? 'shared' : undefined,
        modifications: [...(catalogItem.modifications || [])],
        customModifications: catalogItem.customModifications
          ? catalogItem.customModifications.map((m) => ({ ...m }))
          : undefined,
        loadBonus: catalogItem.loadBonus,
        blockRdBonus: catalogItem.blockRdBonus,
        mechanics: (catalogItem.mechanics || []).map((m) => ({ ...m })),
      };
      const nextInv = [...existing, newItem];
      await updateActiveChar(
        isProtectionInventoryEntry(newItem)
          ? buildProtectionPatchForInventory(nextInv)
          : { inventory: nextInv }
      );
    }

    setItemEditorVisible(false);
    setEditingInventoryItem(null);
    setDraftCompendiumCatalogItem(null);
  };

  const handleConfirmImportDepotItem = async (mode: 'shared' | 'duplicate') => {
    if (!activeChar || !importChoiceItem) return;
    const item = importChoiceItem;
    setImportChoiceItem(null);
    await equipCatalogItemToCharacter(item, activeChar.id, { mode, quantity: 1 });
  };

  const isInventoryItemDepleted = (it: CharacterInventoryItem): boolean => {
    const qty = it.quantity !== undefined ? it.quantity : 1;
    if (qty <= 0) return true;
    if (it.maxCharges && it.maxCharges > 0 && (it.charges ?? it.maxCharges) <= 0 && qty <= 1) {
      return true;
    }
    return false;
  };

  const consumeInventoryItemUse = (
    inventory: CharacterInventoryItem[],
    itemId: string
  ): CharacterInventoryItem[] => {
    return inventory.map((it) => {
      if (it.id !== itemId) return it;
      const hasCharges = Boolean(it.maxCharges && it.maxCharges > 0);
      if (hasCharges) {
        const curCharges = it.charges ?? it.maxCharges ?? 0;
        const curQty = it.quantity ?? 1;
        if (curCharges > 1) {
          return { ...it, charges: curCharges - 1 };
        }
        if (curQty > 1) {
          return { ...it, quantity: curQty - 1, charges: it.maxCharges };
        }
        return { ...it, charges: 0 };
      }
      if (it.consumable) {
        const curQty = it.quantity ?? 1;
        return { ...it, quantity: Math.max(0, curQty - 1) };
      }
      return it;
    });
  };

  const handleAdjustItemQuantity = async (itemId: string, delta: number) => {
    if (!activeChar) return;
    const nextInv = (activeChar.inventory || []).map((it) => {
      if (it.id !== itemId) return it;
      const cur = it.quantity ?? 1;
      const next = Math.max(0, cur + delta);
      return {
        ...it,
        quantity: next,
        charges:
          next > 0 && cur === 0 && it.maxCharges && it.charges === 0
            ? it.maxCharges
            : it.charges,
      };
    });
    await updateActiveChar({ inventory: nextInv });
  };

  const handleRechargeInventoryItem = async (itemId: string) => {
    if (!activeChar) return;
    const nextInv = (activeChar.inventory || []).map((it) => {
      if (it.id !== itemId) return it;
      return {
        ...it,
        quantity: Math.max(1, it.quantity ?? 1),
        charges: it.maxCharges ? it.maxCharges : it.charges,
      };
    });
    await updateActiveChar({ inventory: nextInv });
  };

  const handleToggleInventoryReductionTag = async (
    itemId: string,
    tag: InventoryCategoryReductionTag
  ) => {
    if (!activeChar) return;
    const targetItem = (activeChar.inventory || []).find((it) => it.id === itemId);
    if (!targetItem) return;
    const isCurrentlyActive =
      targetItem.categoryReductionTag === tag ||
      (tag === 'criminoso_isento' && Boolean(targetItem.isPatentExempt));

    const nextInv = (activeChar.inventory || []).map((it) => {
      if (it.id === itemId) {
        if (isCurrentlyActive) {
          return {
            ...it,
            categoryReductionTag:
              it.categoryReductionTag === tag ? undefined : it.categoryReductionTag,
            ...(tag === 'criminoso_isento' ? { isPatentExempt: false } : {}),
          };
        }
        return {
          ...it,
          categoryReductionTag: tag,
          ...(tag === 'criminoso_isento'
            ? { isPatentExempt: true }
            : it.isPatentExempt
            ? { isPatentExempt: false }
            : {}),
        };
      }
      if (
        it.categoryReductionTag === tag ||
        (tag === 'criminoso_isento' && it.isPatentExempt)
      ) {
        return {
          ...it,
          categoryReductionTag:
            it.categoryReductionTag === tag ? undefined : it.categoryReductionTag,
          ...(tag === 'criminoso_isento' ? { isPatentExempt: false } : {}),
        };
      }
      return it;
    });
    await updateActiveChar({ inventory: nextInv });
  };

  const spendPeWithTempFirst = (peCost: number): Partial<CharacterSheet> => {
    if (!activeChar || peCost <= 0) {
      return activeChar?.useDeterminationPoints
        ? { pdCurrent: activeChar?.pdCurrent || 0, pdTemp: activeChar?.pdTemp || 0 }
        : { peCurrent: activeChar?.peCurrent || 0, peTemp: activeChar?.peTemp || 0 };
    }
    if (activeChar.useDeterminationPoints) {
      const curTemp = activeChar.pdTemp || 0;
      const fromTemp = Math.min(curTemp, peCost);
      const remCost = peCost - fromTemp;
      return {
        pdTemp: curTemp - fromTemp,
        pdCurrent: Math.max(0, (activeChar.pdCurrent || 0) - remCost),
      };
    }
    const curTemp = activeChar.peTemp || 0;
    const fromTemp = Math.min(curTemp, peCost);
    const remCost = peCost - fromTemp;
    return {
      peTemp: curTemp - fromTemp,
      peCurrent: Math.max(0, (activeChar.peCurrent || 0) - remCost),
    };
  };

  const handleExecuteItemMechanic = async (
    item: CharacterInventoryItem,
    mechanic: ItemMechanic,
    targetMode?: 'self' | 'ally'
  ) => {
    if (!activeChar) return;
    if (isInventoryItemDepleted(item)) {
      showAlert('Item Esgotado', `"${item.name}" está com 0 usos. Recarregue ou reponha para usar novamente.`);
      return;
    }

    const isPd = Boolean(activeChar.useDeterminationPoints);
    const effortLabel = isPd ? 'PD' : 'PE';
    const hasFerramentasParanormais = getCharacterInventoryReductionCapabilities(
      activeChar,
      getEntityById
    ).hasFerramentasParanormais;
    const rawPeCost = mechanic.peCost || 0;
    const baseItemPeCost =
      hasFerramentasParanormais && isParanormalInventoryItem(item) ? 0 : rawPeCost;
    const itemCondDelta = summarizeActiveConditions(activeChar.activeConditions).peCostDelta;
    const peCost = baseItemPeCost > 0 ? baseItemPeCost + itemCondDelta : 0;
    const totalAvailablePe = isPd
      ? (activeChar.pdCurrent || 0) + (activeChar.pdTemp || 0)
      : (activeChar.peCurrent || 0) + (activeChar.peTemp || 0);
    if (peCost > 0 && totalAvailablePe < peCost) {
      showAlert(`${effortLabel} Insuficiente`, `São necessários ${peCost} ${effortLabel} para ativar "${item.name}".`);
      return;
    }

    const isHealingOrTemp =
      mechanic.type === 'heal_pv' ||
      mechanic.type === 'heal_pe' ||
      mechanic.type === 'heal_san' ||
      mechanic.type === 'heal_all' ||
      mechanic.type === 'temp_pv' ||
      mechanic.type === 'temp_pe';

    if (isHealingOrTemp && !targetMode) {
      setHealChoiceModal({ item, mechanic });
      return;
    }

    const normalizeHealText = (s?: string) =>
      (s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/_/g, ' ');
    const originEntForHeal = activeChar.originId ? getEntityById(activeChar.originId) : undefined;
    const hasTecnicaMedicinal =
      normalizeHealText(activeChar.originId).includes('agente de saude') ||
      normalizeHealText(originEntForHeal?.name).includes('agente de saude') ||
      normalizeHealText(originEntForHeal?.powerName).includes('tecnica medicinal') ||
      (activeChar.abilities || []).some((ab) =>
        normalizeHealText(ab.name).includes('tecnica medicinal')
      ) ||
      (activeChar.entityIds || []).some((eid) => {
        const ent = getEntityById(eid);
        return normalizeHealText(ent?.name || eid).includes('tecnica medicinal');
      });
    const hasDoutorEmEmergencias =
      (activeChar.abilities || []).some((ab) =>
        normalizeHealText(ab.name).includes('doutor em emergencias')
      ) ||
      (activeChar.entityIds || []).some((eid) => {
        const ent = getEntityById(eid);
        return normalizeHealText(ent?.name || eid).includes('doutor em emergencias');
      });
    const isPvHealMechanic = mechanic.type === 'heal_pv' || mechanic.type === 'heal_all';
    const isDoutorHealMechanic = isPvHealMechanic || mechanic.type === 'temp_pv';
    const effectiveIntForHeal =
      effectiveStats?.effectiveAttributes.INT ?? activeChar.attributes?.INT ?? 0;
    const tecnicaMedicinalBonus =
      hasTecnicaMedicinal && isPvHealMechanic ? Math.max(0, effectiveIntForHeal) : 0;

    const applyDoutorEmEmergenciasBonus = (rawFormula: string): string => {
      const trimmed = rawFormula.trim();
      const d8Match = trimmed.match(/^(\d+)d8(.*)$/i);
      if (d8Match) {
        const count = parseInt(d8Match[1], 10) || 0;
        return `${count + 1}d8${d8Match[2]}`;
      }
      const dicePlusFlat = trimmed.match(/^(.+?d\d+)\s*([+\-]\s*\d+)?$/i);
      if (dicePlusFlat) {
        const dicePart = dicePlusFlat[1].replace(/\s+/g, '');
        const flatPart = dicePlusFlat[2] ? dicePlusFlat[2].replace(/\s+/g, '') : '';
        return `${dicePart}+1d8${flatPart}`;
      }
      return `${trimmed}+1d8`;
    };

    const applyFlatBonusToHealFormula = (rawFormula: string, bonus: number): string => {
      if (bonus === 0) return rawFormula;
      const trimmed = rawFormula.trim();
      const m = trimmed.match(/^(.+?d\d+(?:\+\d+d\d+)*)\s*([+\-]\s*\d+)?$/i);
      if (m) {
        const dicePart = m[1].replace(/\s+/g, '');
        const existingFlat = m[2] ? parseInt(m[2].replace(/\s+/g, ''), 10) : 0;
        const totalFlat = existingFlat + bonus;
        return totalFlat > 0
          ? `${dicePart}+${totalFlat}`
          : totalFlat < 0
          ? `${dicePart}${totalFlat}`
          : dicePart;
      }
      return `${trimmed}${bonus > 0 ? `+${bonus}` : bonus}`;
    };

    const resolveMechanicFormulaForItem = (
      targetItem: CharacterInventoryItem,
      rawFormula?: string
    ): string => {
      if (!rawFormula) return '';
      const normItName = (targetItem.name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const isTaser =
        targetItem.sourceEntityId === 'item__livro_base__taser' || normItName.includes('taser');
      const hasBateriaPotente = (targetItem.modifications || []).some(
        (m) => resolveCatalogModOrCurseId(m) === 'mod_acc_bateria_potente'
      );
      if (isTaser && hasBateriaPotente) {
        return rawFormula.replace(/\b1d6\b/i, '1d8');
      }
      return rawFormula;
    };

    const resolvedBaseFormula = resolveMechanicFormulaForItem(item, mechanic.formula);
    let rolledTotal =
      (mechanic.flatValue || 0) + (resolvedBaseFormula.trim() ? 0 : tecnicaMedicinalBonus);
    if (resolvedBaseFormula && resolvedBaseFormula.trim()) {
      const dtInfo = mechanic.dtFormula
        ? calculateItemSaveDt(activeChar, mechanic.dtFormula, getEntityById, item)
        : null;
      const withDoutorFormula =
        hasDoutorEmEmergencias && isDoutorHealMechanic
          ? applyDoutorEmEmergenciasBonus(resolvedBaseFormula)
          : resolvedBaseFormula;
      const effectiveFormula = applyFlatBonusToHealFormula(
        withDoutorFormula,
        tecnicaMedicinalBonus
      );
      const medSuffix =
        tecnicaMedicinalBonus > 0 ? ` • Técnica Medicinal (+${tecnicaMedicinalBonus})` : '';
      const doutorSuffix =
        hasDoutorEmEmergencias && isDoutorHealMechanic
          ? ' • Doutor em Emergências (+1d8)'
          : '';
      const rollLabel = `${item.name}: ${mechanic.label}${dtInfo ? ` (${dtInfo.label})` : ''}${medSuffix}${doutorSuffix}${
        targetMode === 'ally' ? ' [Aliado]' : ''
      }`;
      const res = rollFormula(effectiveFormula, rollLabel);
      rolledTotal = res.total;
    }

    const patch: Partial<CharacterSheet> = {};
    if (peCost > 0) {
      Object.assign(patch, spendPeWithTempFirst(peCost));
    }

    if (targetMode === 'self' && rolledTotal > 0) {
      const basePeAfterCost = patch.peCurrent ?? activeChar.peCurrent;
      const basePdAfterCost = patch.pdCurrent ?? (activeChar.pdCurrent || 0);
      const pvMaxVal = effectiveStats?.effectivePvMax ?? activeChar.pvMax;
      const peMaxVal = effectiveStats?.effectivePeMax ?? activeChar.peMax;
      const sanMaxVal = effectiveStats?.effectiveSanMax ?? activeChar.sanMax;
      const pdMaxVal = effectiveStats?.effectivePdMax ?? (activeChar.pdMax || 1);
      if (mechanic.type === 'heal_pv') {
        patch.pvCurrent = Math.min(pvMaxVal, activeChar.pvCurrent + rolledTotal);
      } else if (mechanic.type === 'heal_pe') {
        if (isPd) {
          patch.pdCurrent = Math.min(pdMaxVal, basePdAfterCost + rolledTotal);
        } else {
          patch.peCurrent = Math.min(peMaxVal, basePeAfterCost + rolledTotal);
        }
      } else if (mechanic.type === 'heal_san') {
        if (isPd) {
          patch.pdCurrent = Math.min(pdMaxVal, basePdAfterCost + rolledTotal);
        } else {
          patch.sanCurrent = Math.min(sanMaxVal, activeChar.sanCurrent + rolledTotal);
        }
      } else if (mechanic.type === 'heal_all') {
        patch.pvCurrent = Math.min(pvMaxVal, activeChar.pvCurrent + rolledTotal);
        if (isPd) {
          patch.pdCurrent = Math.min(pdMaxVal, basePdAfterCost + rolledTotal);
        } else {
          patch.peCurrent = Math.min(peMaxVal, basePeAfterCost + rolledTotal);
          patch.sanCurrent = Math.min(sanMaxVal, activeChar.sanCurrent + rolledTotal);
        }
      } else if (mechanic.type === 'temp_pv') {
        patch.pvTemp = (activeChar.pvTemp || 0) + rolledTotal;
      } else if (mechanic.type === 'temp_pe') {
        if (isPd) {
          patch.pdTemp = (patch.pdTemp ?? activeChar.pdTemp ?? 0) + rolledTotal;
        } else {
          patch.peTemp = (patch.peTemp ?? activeChar.peTemp ?? 0) + rolledTotal;
        }
      }
    }

    if (item.consumable || (item.maxCharges && item.maxCharges > 0)) {
      patch.inventory = consumeInventoryItemUse(activeChar.inventory || [], item.id);
    }

    if (Object.keys(patch).length > 0) {
      await updateActiveChar(patch);
    }

    if (mechanic.type === 'pe_activation' && !mechanic.formula) {
      showAlert(
        `${item.name} Ativado`,
        `-${peCost} ${effortLabel} aplicados para "${mechanic.label}".${mechanic.notes ? `\n\n${mechanic.notes}` : ''}`
      );
    } else if (isHealingOrTemp && targetMode === 'self' && !mechanic.formula) {
      showAlert(
        `${item.name} Aplicado`,
        `+${rolledTotal} aplicado em ${activeChar.name}.`
      );
    } else if (!mechanic.formula) {
      const dtInfo = mechanic.dtFormula
        ? calculateItemSaveDt(activeChar, mechanic.dtFormula, getEntityById, item)
        : null;
      const infoLines = [
        peCost > 0 ? `-${peCost} ${effortLabel} gastos.` : '',
        mechanic.actionCost ? `Ação: ${mechanic.actionCost}` : '',
        dtInfo ? dtInfo.label : '',
        mechanic.notes || item.details || '',
      ]
        .filter(Boolean)
        .join('\n');
      showAlert(`${item.name} — ${mechanic.label}`, infoLines || 'Efeito ativado!');
    }
  };

  // Protection Assistant action
  const handleApplyProtections = async (payload: ProtectionApplyPayload) => {
    if (!activeChar) return;

    const existingInventory = activeChar.inventory || [];
    const shouldReplace = payload.replaceExisting !== false;
    const managedIds = new Set(
      payload.equippedItems
        .map((it) => it.sourceInventoryId)
        .filter((id): id is string => Boolean(id))
    );

    // 1. Substituir proteções anteriores ou preservá-las na mochila como desequipadas
    const baseInventory = shouldReplace
      ? existingInventory.filter((item) => !isProtectionInventoryEntry(item))
      : existingInventory
          .filter((item) => !managedIds.has(item.id))
          .map((item) =>
            isProtectionInventoryEntry(item) ? { ...item, equipped: false } : item
          );

    // 2. Criar novos itens de inventário para as proteções configuradas (ativas ou na mochila)
    const newInventoryItems: CharacterInventoryItem[] = payload.equippedItems.map(
      (item, idx) => {
        const modsAndCurses = [
          ...(item.modifications || []),
          ...(item.curses || []),
        ];
        return {
          id: item.sourceInventoryId || `inv_prot_${Date.now()}_${idx}`,
          name: item.name,
          category: item.category,
          spaces: item.spaces,
          details: item.details,
          equipped: item.equipped !== false,
          itemType: item.itemType,
          ...(modsAndCurses.length > 0 ? { modifications: modsAndCurses } : {}),
        };
      }
    );

    const updatedInventory = [...baseInventory, ...newInventoryItems];

    // 3. Atualizar ficha do personagem (preservando resistências manuais/de origem)
    await updateActiveChar({
      defenseEquip: payload.defenseEquip,
      defenseBonus: payload.defenseEquip + (activeChar.defenseOther || 0),
      protection: payload.protectionText,
      inventory: updatedInventory,
    });

    setProtectionModalVisible(false);
  };

  // Mascarados • Forma Suprema (Arquivos Secretos #02 p. 96-97)
  const buildFullMaskConfig = (
    prev?: CharacterMaskConfig | null,
    patch: Partial<CharacterMaskConfig> = {}
  ): CharacterMaskConfig => ({
    enabled: prev?.enabled ?? false,
    maskName: prev?.maskName || 'Máscara da Seita',
    isActive: prev?.isActive ?? false,
    activeRounds: prev?.activeRounds ?? 0,
    grantBonusDiceDamage: prev?.grantBonusDiceDamage ?? true,
    grantBonusTests: prev?.grantBonusTests ?? true,
    grantBonusDt: prev?.grantBonusDt ?? true,
    freeAdvancedRituals: prev?.freeAdvancedRituals ?? false,
    ...(prev?.customUltimateAbility ? { customUltimateAbility: prev.customUltimateAbility } : {}),
    ...patch,
  });

  const handleToggleMaskSupport = async () => {
    if (!activeChar) return;
    const prev = activeChar.maskConfig;
    const nextEnabled = !prev?.enabled;
    if (!nextEnabled && prev?.isActive) {
      const nextDefenseOther = (activeChar.defenseOther || 0) - 10;
      const isPd = Boolean(activeChar.useDeterminationPoints);
      await updateActiveChar({
        pvMax: Math.max(1, (activeChar.pvMax || 20) - 20),
        pvCurrent: Math.max(0, (activeChar.pvCurrent || 0) - 20),
        ...(isPd
          ? {
              pdMax: Math.max(1, (activeChar.pdMax || 10) - 10),
              pdCurrent: Math.max(0, (activeChar.pdCurrent || 0) - 10),
            }
          : {
              peMax: Math.max(1, (activeChar.peMax || 10) - 10),
              peCurrent: Math.max(0, (activeChar.peCurrent || 0) - 10),
            }),
        defenseOther: nextDefenseOther,
        defenseBonus: (activeChar.defenseEquip || 0) + nextDefenseOther,
        maskConfig: buildFullMaskConfig(prev, {
          enabled: false,
          isActive: false,
          activeRounds: 0,
        }),
      });
      return;
    }
    await updateActiveChar({
      maskConfig: buildFullMaskConfig(prev, {
        enabled: nextEnabled,
        isActive: nextEnabled ? Boolean(prev?.isActive) : false,
      }),
    });
  };

  const handleToggleMaskOption = async (
    key: 'grantBonusTests' | 'grantBonusDt' | 'grantBonusDiceDamage' | 'freeAdvancedRituals'
  ) => {
    if (!activeChar) return;
    const base = buildFullMaskConfig(activeChar.maskConfig, { enabled: true });
    await updateActiveChar({
      maskConfig: {
        ...base,
        [key]: !base[key],
      },
    });
  };

  const handleActivateSupremeMask = async () => {
    if (!activeChar) return;
    if (activeChar.maskConfig?.isActive) return;
    const isPd = Boolean(activeChar.useDeterminationPoints);
    const nextSan = Math.max(0, (activeChar.sanCurrent || 0) - 6);
    const nextPdAfterCost = Math.max(0, (activeChar.pdCurrent || 0) - 6);
    const nextDefenseOther = (activeChar.defenseOther || 0) + 10;
    await updateActiveChar({
      ...(isPd
        ? {
            pdMax: (activeChar.pdMax || 0) + 10,
            pdCurrent: nextPdAfterCost + 10,
          }
        : {
            sanCurrent: nextSan,
            peMax: (activeChar.peMax || 0) + 10,
            peCurrent: (activeChar.peCurrent || 0) + 10,
          }),
      pvMax: (activeChar.pvMax || 0) + 20,
      pvCurrent: (activeChar.pvCurrent || 0) + 20,
      defenseOther: nextDefenseOther,
      defenseBonus: (activeChar.defenseEquip || 0) + nextDefenseOther,
      maskConfig: buildFullMaskConfig(activeChar.maskConfig, {
        enabled: true,
        isActive: true,
        activeRounds: 1,
      }),
    });
    if (!isPd && nextSan === 0) {
      showAlert('Sanidade Zerada!', 'Ativar a Forma Suprema (-6 SAN) reduziu a Sanidade para 0.');
    }
  };

  const handleMaskRoundUpkeep = async () => {
    if (!activeChar || !activeChar.maskConfig?.isActive) return;
    const isPd = Boolean(activeChar.useDeterminationPoints);
    if (isPd) {
      const nextPd = Math.max(0, (activeChar.pdCurrent || 0) - 2);
      await updateActiveChar({
        pdCurrent: nextPd,
        maskConfig: buildFullMaskConfig(activeChar.maskConfig, {
          activeRounds: (activeChar.maskConfig.activeRounds || 0) + 1,
        }),
      });
      if (nextPd === 0) {
        showAlert('Determinação Zerada!', 'O custo de -2 PD por rodada da Máscara reduziu seus PD para 0.');
      }
      return;
    }
    const nextSan = Math.max(0, (activeChar.sanCurrent || 0) - 2);
    await updateActiveChar({
      sanCurrent: nextSan,
      maskConfig: buildFullMaskConfig(activeChar.maskConfig, {
        activeRounds: (activeChar.maskConfig.activeRounds || 0) + 1,
      }),
    });
    if (nextSan === 0) {
      showAlert('Sanidade Zerada!', 'O custo de -2 SAN por rodada da Máscara reduziu a Sanidade para 0.');
    }
  };

  const handleDeactivateSupremeMask = async () => {
    if (!activeChar || !activeChar.maskConfig?.isActive) return;
    const isPd = Boolean(activeChar.useDeterminationPoints);
    const nextPvCurrentRaw = (activeChar.pvCurrent || 0) - 20;
    const nextPvCurrent = Math.max(0, nextPvCurrentRaw);
    const nextDefenseOther = (activeChar.defenseOther || 0) - 10;
    await updateActiveChar({
      pvMax: Math.max(1, (activeChar.pvMax || 20) - 20),
      pvCurrent: nextPvCurrent,
      ...(isPd
        ? {
            pdMax: Math.max(1, (activeChar.pdMax || 10) - 10),
            pdCurrent: Math.max(0, (activeChar.pdCurrent || 0) - 10),
          }
        : {
            peMax: Math.max(1, (activeChar.peMax || 10) - 10),
            peCurrent: Math.max(0, (activeChar.peCurrent || 0) - 10),
          }),
      defenseOther: nextDefenseOther,
      defenseBonus: (activeChar.defenseEquip || 0) + nextDefenseOther,
      maskConfig: buildFullMaskConfig(activeChar.maskConfig, {
        isActive: false,
        activeRounds: 0,
      }),
    });
    if (nextPvCurrentRaw <= 0) {
      showAlert(
        'Agente Morrendo!',
        'Ao desativar a Forma Suprema e perder os +20 PV máximos e atuais da Máscara, o agente caiu a 0 PV e entrou em estado Morrendo.'
      );
    }
  };

  // Carga Calculation (derivada do motor compartilhado)
  const maxLoad = effectiveStats?.maxLoad ?? 2;
  const currentLoad = effectiveStats?.currentLoad ?? inventorySummary.totalSpacesUsed;

  // Total Defense Calculation (derivada do motor compartilhado)
  const totalDefense = effectiveStats?.totalDef ?? 10;

  const activeMaskTestBonus =
    activeChar?.maskConfig?.enabled &&
    activeChar?.maskConfig?.isActive &&
    activeChar?.maskConfig?.grantBonusTests !== false
      ? 5
      : 0;

  // Reações de Defesa de Ordem Paranormal (Esquiva = Defesa + Reflexos; Bloqueio RD = Fortitude; Contra-ataque = Luta)
  const reflexosEntry = activeChar?.skills?.['Reflexos'] || { degree: 0, bonus: 0 };
  const reflexosItemBonusInfo = itemSkillBonuses.effectiveBonuses['Reflexos'];
  const reflexosPassiveOrSaved = mergePassiveSkillBonus(
    reflexosEntry.bonus || 0,
    passiveAbilityBonuses.skillBonuses['Reflexos'] || 0
  );
  const reflexosBonus =
    (reflexosEntry.degree || 0) +
    reflexosPassiveOrSaved +
    (reflexosItemBonusInfo?.bonus || 0) +
    activeMaskTestBonus;
  const esquivaWeaponBonus = effectiveStats?.weaponReactionBonuses.esquivaBonus || 0;
  const esquivaTotal = totalDefense + reflexosBonus + esquivaWeaponBonus;

  const fortitudeEntry = activeChar?.skills?.['Fortitude'] || { degree: 0, bonus: 0 };
  const fortitudeItemBonusInfo = itemSkillBonuses.effectiveBonuses['Fortitude'];
  const fortitudePassiveOrSaved = mergePassiveSkillBonus(
    fortitudeEntry.bonus || 0,
    passiveAbilityBonuses.skillBonuses['Fortitude'] || 0
  );
  const cascaGrossaBlockRd = passiveAbilityBonuses.hasCascaGrossa
    ? Math.max(
        0,
        (activeChar?.attributes.VIG || 0) + inventorySummary.attributeBonusesFromItems.VIG
      )
    : 0;
  const monstruosoEnergiaBlockRd = passiveAbilityBonuses.hasMonstruosoEnergiaBlockRd
    ? Math.max(
        0,
        effectiveStats?.effectiveAttributes.AGI ??
          (activeChar?.attributes.AGI || 0) + inventorySummary.attributeBonusesFromItems.AGI
      )
    : 0;
  const bloqueioWeaponBonus = effectiveStats?.weaponReactionBonuses.bloqueioRdBonus || 0;
  const bloqueioRD =
    (fortitudeEntry.degree || 0) +
    fortitudePassiveOrSaved +
    (fortitudeItemBonusInfo?.bonus || 0) +
    inventorySummary.totalBlockRdBonus +
    cascaGrossaBlockRd +
    monstruosoEnergiaBlockRd +
    bloqueioWeaponBonus;

  const lutaEntry = activeChar?.skills?.['Luta'] || { degree: 0, bonus: 0 };
  const lutaItemBonusInfo = itemSkillBonuses.effectiveBonuses['Luta'];
  const lutaPassiveOrSaved = mergePassiveSkillBonus(
    lutaEntry.bonus || 0,
    passiveAbilityBonuses.skillBonuses['Luta'] || 0
  );
  const contraAtaqueWeaponBonus = effectiveStats?.weaponReactionBonuses.contraAtaqueBonus || 0;
  const contraAtaqueBonus =
    (lutaEntry.degree || 0) +
    lutaPassiveOrSaved +
    (lutaItemBonusInfo?.bonus || 0) +
    activeMaskTestBonus +
    contraAtaqueWeaponBonus;

  if (!activeChar) {
    return (
      <View style={styles.container}>
        <AtmosphericBackground />
        <ScrollView contentContainerStyle={[styles.listContent, { paddingBottom: 90 + bottomInset }]}>
          <View style={styles.topRow}>
            <View style={{ flex: 1, minWidth: 160, marginRight: 8 }}>
              <Text style={styles.heading}>Fichas de Agentes</Text>
              <Text style={styles.subHeading}>
                Ficha completa de Ordem Paranormal: Livro Base & Sobrevivendo ao Horror.
              </Text>
            </View>
            {characters.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  style={[
                    styles.newBtn,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={handleCreateNewAgent}
                >
                  <Ionicons name="create-outline" size={18} color={colors.text} />
                  <Text style={[styles.newBtnText, { color: colors.text }]}>Criar Manual</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.newBtn}
                  onPress={() => setCreateAgentModalVisible(true)}
                >
                  <Ionicons name="sparkles" size={18} color={visualStyle.surfaces.onPrimary} />
                  <Text style={styles.newBtnText}>Criar Assistido</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {characters.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="person-add-outline" size={48} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>Nenhum agente cadastrado</Text>
              <Text style={styles.emptySub}>
                Escolha como prefere criar seu agente da Ordem Paranormal:
              </Text>

              <View style={styles.emptyActionsGrid}>
                <TouchableOpacity
                  style={styles.emptyActionCard}
                  onPress={handleCreateNewAgent}
                >
                  <View style={[styles.emptyActionIconCircle, { backgroundColor: colors.surfaceHighlight }]}>
                    <Ionicons name="create-outline" size={24} color={colors.text} />
                  </View>
                  <Text style={styles.emptyActionTitle}>Criar Agente Manual</Text>
                  <Text style={styles.emptyActionDesc}>
                    Crie a ficha imediatamente com total liberdade para editar tudo: atributos, perícias e os valores máximos de PV, PE e Sanidade.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.emptyActionCard, { borderColor: colors.primary }]}
                  onPress={() => setCreateAgentModalVisible(true)}
                >
                  <View style={[styles.emptyActionIconCircle, { backgroundColor: colors.primarySoft }]}>
                    <Ionicons name="sparkles" size={24} color={colors.primary} />
                  </View>
                  <Text style={[styles.emptyActionTitle, { color: colors.primary }]}>
                    Criar Agente Assistido
                  </Text>
                  <Text style={styles.emptyActionDesc}>
                    Guia passo a passo pelas regras oficiais: Origem, Classe, Atributos (4 pontos livres), Perícias e Habilidades de 5% NEX.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID="load-demo-agent-btn"
                  style={[styles.emptyActionCard, { borderColor: '#10B981' }]}
                  onPress={handleLoadDemoAgent}
                >
                  <View style={[styles.emptyActionIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.16)' }]}>
                    <Ionicons name="flash-outline" size={24} color="#10B981" />
                  </View>
                  <Text style={[styles.emptyActionTitle, { color: '#10B981' }]}>
                    Explorar Agente de Demonstração
                  </Text>
                  <Text style={styles.emptyActionDesc}>
                    Carregue uma ficha pronta em 1 clique para testar rolagens, combate, inventário, temas e exportação PDF/PNG sem precisar importar PDFs.
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            characters.map((char) => {
              const cls = getEntityById(char.classId);
              const orig = getEntityById(char.originId);
              const trk = getEntityById(char.trackId);
              const origFallback =
                !orig && char.originId ? parseFallbackEntityRef(char.originId, catalogBooks) : null;
              const trkFallback =
                !trk && char.trackId ? parseFallbackEntityRef(char.trackId, catalogBooks) : null;
              const cardStats = resolveCharacterEffectiveStats(char, { getEntityById });
              const def = cardStats.totalDef;

              const openCharPreview = () =>
                openRecordPreview({
                  target: { kind: 'character', character: char },
                  primaryAction: {
                    label: 'Abrir Ficha Completa',
                    icon: 'open-outline',
                    onPress: () => {
                      setActiveCharId(char.id);
                      setActiveTab('geral');
                    },
                  },
                });

              return (
                <TouchableOpacity
                  key={char.id}
                  style={styles.charCard}
                  onPress={() => {
                    setActiveCharId(char.id);
                    setActiveTab('geral');
                  }}
                  onLongPress={openCharPreview}
                  delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                  testID={`char-card-${char.id}`}
                >
                  <View style={styles.charCardTop}>
                    <AgentAvatar
                      uri={char.avatarUri}
                      name={char.name}
                      size={44}
                      testID={`char-list-avatar-${char.id}`}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.charName}>{char.name}</Text>
                      <Text style={styles.charMeta}>
                        {char.nex === 0 && (char.survivorStage || isSurvivorClass(cls?.name || char.classId))
                          ? `NEX 0% • ${getSurvivorStage(char)}º Estágio`
                          : `NEX ${char.nex}%`} • {char.rank} • {cls?.name || 'Sem Classe'}{' '}
                        {trk ? `(${trk.name})` : trkFallback ? `(${trkFallback.displayName})` : ''} • {orig?.name || origFallback?.displayName || 'Sem Origem'}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <TouchableOpacity
                        style={styles.cardPrintBtn}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openCharPreview();
                        }}
                        accessibilityLabel="Inspecionar Ficha"
                        testID={`char-info-${char.id}`}
                      >
                        <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.cardPrintBtn}
                        onPress={() => {
                          setSharingChar(char);
                          setCopiedCodeToast(false);
                          setShareModalVisible(true);
                        }}
                        accessibilityLabel="Compartilhar Ficha com o Mestre"
                      >
                        <Ionicons name="share-social-outline" size={18} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.cardPrintBtn}
                        onPress={() => {
                          setPrintingChar(char);
                          setPrintModalVisible(true);
                        }}
                      >
                        <Ionicons name="print-outline" size={18} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          confirmAction({
                            title: 'Excluir Ficha?',
                            message: `Deseja excluir "${char.name}"?`,
                            confirmText: 'Excluir',
                            destructive: true,
                            onConfirm: () => deleteCharacter(char.id),
                          })
                        }
                      >
                        <Ionicons name="trash-outline" size={19} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.barsPreviewRow}>
                    <View style={[styles.barPill, { borderColor: '#EF4444' }]}>
                      <Text style={styles.barPillText}>
                        PV: {char.pvCurrent}/{cardStats.effectivePvMax}
                      </Text>
                    </View>
                    {char.useDeterminationPoints ? (
                      <View style={[styles.barPill, { borderColor: '#A855F7' }]}>
                        <Text style={styles.barPillText}>
                          PD: {char.pdCurrent ?? 0}/{cardStats.effectivePdMax}
                        </Text>
                      </View>
                    ) : (
                      <>
                        <View style={[styles.barPill, { borderColor: '#F59E0B' }]}>
                          <Text style={styles.barPillText}>
                            PE: {char.peCurrent}/{cardStats.effectivePeMax}
                          </Text>
                        </View>
                        <View style={[styles.barPill, { borderColor: '#38BDF8' }]}>
                          <Text style={styles.barPillText}>
                            SAN: {char.sanCurrent}/{cardStats.effectiveSanMax}
                          </Text>
                        </View>
                      </>
                    )}
                    <View style={[styles.barPill, { borderColor: '#10B981' }]}>
                      <Text style={styles.barPillText}>DEF: {def}</Text>
                    </View>
                    <View style={[styles.barPill, { borderColor: '#818CF8' }]}>
                      <Text style={styles.barPillText}>
                        Armas: {char.attacks?.length || 0}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>

        <PrintSheetModal
          visible={printModalVisible}
          character={printingChar}
          originEntity={getEntityById(printingChar?.originId || '')}
          classEntity={getEntityById(printingChar?.classId || '')}
          trackEntity={getEntityById(printingChar?.trackId || '')}
          onClose={() => {
            setPrintModalVisible(false);
            setPrintingChar(null);
          }}
        />

        {/* Modal de Compartilhamento de Ficha de Agente */}
        <Modal
          visible={shareModalVisible}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={() => setShareModalVisible(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 16 }}>
            <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12, maxHeight: '85%' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: colors.text }}>Compartilhar Agente</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    {sharingChar ? formatAgentSummary(sharingChar) : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShareModalVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18 }}>
                Envie este código para o Mestre da sua campanha. Ele poderá vincular sua ficha à mesa na <Text style={{ color: colors.primary, fontWeight: '800' }}>Aba de Mestre</Text> colando este código!
              </Text>

              <View style={{ backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
                <TextInput
                  style={{ color: colors.text, fontSize: 12, minHeight: 90, textAlignVertical: 'top' }}
                  multiline
                  editable={false}
                  selectTextOnFocus
                  value={sharingChar ? encodeAgentShareCode(sharingChar) : ''}
                />
              </View>

              {copiedCodeToast && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#10B98122', padding: 8, borderRadius: 8 }}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '800' }}>
                    Código copiado para a área de transferência!
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 }}
                  onPress={() => setShareModalVisible(false)}
                >
                  <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 13 }}>Fechar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}
                  onPress={async () => {
                    if (!sharingChar) return;
                    const code = encodeAgentShareCode(sharingChar);
                    await copyToClipboard(code, `Ficha de ${sharingChar.name}`);
                    setCopiedCodeToast(true);
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#FFF" />
                  <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Copiar Código</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <CreateAgentModal
          visible={createAgentModalVisible}
          onClose={() => setCreateAgentModalVisible(false)}
          onFinish={handleFinishAssistedAgent}
          userProfile={userProfile}
          originsList={originsList}
          classesList={classesList}
          ritualsList={ritualsList}
        />
      </View>
    );
  }

  const originObj = getEntityById(activeChar.originId);
  const classObj = getEntityById(activeChar.classId);
  const trackObj = getEntityById(activeChar.trackId);
  const originFallback =
    !originObj && activeChar.originId
      ? parseFallbackEntityRef(activeChar.originId, catalogBooks)
      : null;
  const trackFallback =
    !trackObj && activeChar.trackId
      ? parseFallbackEntityRef(activeChar.trackId, catalogBooks)
      : null;

  return (
    <View style={styles.container}>
      <AtmosphericBackground />
      {/* Top Bar */}
      <View style={styles.sheetTopBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setActiveCharId(null)}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
          <Text style={styles.backBtnText}>Todas as Fichas</Text>
        </TouchableOpacity>

        <HorizontalScrollView compact testID="character-topbar-actions-scroll" containerStyle={styles.topBarActionsScroll} contentContainerStyle={styles.topBarRightActions}>
          <TouchableOpacity
            style={[
              styles.recalcBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                borderWidth: 1,
              },
            ]}
            onPress={() => setLevelUpModalVisible(true)}
          >
            <Ionicons name="sparkles" size={16} color={colors.primary} />
            <Text style={[styles.recalcBtnText, { color: colors.primary, fontWeight: '800' }]}>
              {isSurvivorClass(classObj?.name || activeChar.classId) && activeChar.nex === 0
                ? (getSurvivorStage(activeChar) >= 5
                    ? 'Treinamento Especial (NEX 5%)'
                    : `Subir Estágio (${getSurvivorStage(activeChar)}º ➔ ${getSurvivorStage(activeChar) + 1}º)`)
                : '+5% NEX (Assistido)'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.recalcBtn,
              {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
                borderColor: '#10B981',
                borderWidth: 1,
              },
            ]}
            onPress={() => setInterludeModalVisible(true)}
            testID="btn-open-interlude"
          >
            <Ionicons name="bonfire-outline" size={16} color="#10B981" />
            <Text style={[styles.recalcBtnText, { color: isDark ? '#34D399' : '#047857', fontWeight: '800' }]}>
              Interlúdio
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.printHeaderBtn}
            onPress={() => {
              setPrintingChar(activeChar);
              setPrintModalVisible(true);
            }}
          >
            <Ionicons name="print-outline" size={16} color={visualStyle.surfaces.onPrimary} />
            <Text style={styles.printHeaderBtnText}>Imprimir Ficha</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.recalcBtn, { backgroundColor: colors.surfaceHighlight }]}
            onPress={() => {
              setSharingChar(activeChar);
              setCopiedCodeToast(false);
              setShareModalVisible(true);
            }}
          >
            <Ionicons name="share-social-outline" size={16} color={colors.primary} />
            <Text style={[styles.recalcBtnText, { color: colors.primary }]}>Compartilhar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.recalcBtn}
            onPress={() => setRecalculateModalVisible(true)}
            testID="btn-open-recalculate-modal"
          >
            <Ionicons name="calculator-outline" size={16} color={isDark ? '#FCA5A5' : colors.primary} />
            <Text style={styles.recalcBtnText}>Recalcular Status</Text>
          </TouchableOpacity>
        </HorizontalScrollView>
      </View>

      {/* Sub navigation bar for sections */}
      <View style={styles.tabNavWrap}>
        <HorizontalScrollView testID="character-tabs-scroll" indicatorPaddingHorizontal={14} contentContainerStyle={styles.tabNavContent}>
          {[
            { id: 'geral', label: 'Geral & Status', icon: 'person' },
            { id: 'ataques', label: `Ataques (${activeChar.attacks?.length || 0})`, icon: 'flash' },
            { id: 'pericias', label: 'Perícias (28)', icon: 'dice' },
            { id: 'habilidades', label: `Habilidades & Rituais (${activeChar.abilities?.length || 0})`, icon: 'sparkles' },
            { id: 'inventario', label: `Inventário (${activeChar.inventory?.length || 0})`, icon: 'briefcase' },
            { id: 'descricao', label: 'Histórico & Roleplay', icon: 'document-text' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.sheetTabPill, active && styles.sheetTabPillActive]}
                onPress={() => setActiveTab(tab.id as any)}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={14}
                  color={active ? visualStyle.surfaces.onPrimary : colors.textSecondary}
                />
                <Text style={[styles.sheetTabPillText, active && styles.sheetTabPillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </HorizontalScrollView>
      </View>

      <ScrollView contentContainerStyle={[styles.sheetScroll, { paddingBottom: 100 + bottomInset }]}>
        {/* ============================================================ */}
        {/* ABA 1: GERAL & STATUS VITALS                                 */}
        {/* ============================================================ */}
        {activeTab === 'geral' && (
          <>
            {/* Banner de Sincronização com a Mesa Virtual */}
            {tableStatus === 'connected' && virtualTable && (
              <View
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                  borderWidth: 1,
                  borderColor: '#10B981',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Ionicons name="radio" size={18} color="#10B981" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#10B981', fontWeight: '800', fontSize: 12 }}>
                      MESA VIRTUAL CONECTADA [{virtualTable.roomId}]
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                      Rolagens e alterações de PV/PE/SAN sincronizam ao vivo na mesa.
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={{
                    backgroundColor: '#10B981',
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    borderRadius: 6,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  onPress={() => {
                    const agi =
                      effectiveStats?.effectiveAttributes.AGI ??
                      (activeChar.attributes.AGI || 0) +
                        inventorySummary.attributeBonusesFromItems.AGI;
                    const initEntry = activeChar.skills['Iniciativa'] || { degree: 0, bonus: 0 };
                    const initPassiveOrSaved = mergePassiveSkillBonus(
                      initEntry.bonus || 0,
                      passiveAbilityBonuses.skillBonuses['Iniciativa'] || 0
                    );
                    const itemInitBonus = itemSkillBonuses.effectiveBonuses['Iniciativa']?.bonus || 0;
                    const bonus =
                      (initEntry.degree || 0) +
                      initPassiveOrSaved +
                      itemInitBonus +
                      activeMaskTestBonus;
                    const protPen = getProtectionDicePenalty(activeChar, 'AGI');
                    const effectiveAgi = protPen !== 0 ? agi + protPen : agi;
                    const preAppliedTags: string[] = [];
                    let label = `Iniciativa: ${activeChar.name}`;
                    if (itemInitBonus > 0) {
                      label += ` [Item: +${itemInitBonus} ${itemSkillBonuses.effectiveBonuses['Iniciativa']?.sourceItemName}]`;
                    }
                    if (protPen !== 0) {
                      label += ' [Penalidade de Proteção: -2d20]';
                      preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                    }
                    if (activeMaskTestBonus > 0) {
                      label += ' [Forma Suprema: +5]';
                    }
                    executeOrPromptPenaltyRoll({
                      title: `Iniciativa: ${activeChar.name}`,
                      attributeKey: 'AGI',
                      skillName: 'Iniciativa',
                      baseDice: effectiveAgi,
                      baseBonus: bonus,
                      baseLabel: label,
                      preAppliedTags,
                      onAfterExecute: (roll) => rollTableInitiative(roll.total, activeChar.name),
                    });
                  }}
                >
                  <Ionicons name="dice" size={14} color="#FFF" />
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>Iniciativa</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Cabeçalho do Personagem */}
            <View
              style={[
                styles.sectionCard,
                visualStyleId === 'arquivos_secretos' && {
                  borderTopWidth: 3,
                  borderTopColor: colors.primary,
                },
              ]}
            >
              {visualStyleId === 'arquivos_secretos' ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text
                    style={{
                      fontSize: 10,
                      color: colors.textMuted,
                      fontFamily: visualStyle.fonts.mono,
                      letterSpacing: 1,
                    }}
                  >
                    DOSSIÊ // {activeChar.rank?.toUpperCase() || 'AGENTE'}
                  </Text>
                  <OrdoClassifiedStamp label="ATIVO // ORDO" compact />
                </View>
              ) : null}
              {/* Retrato do Agente (<= 40KB) */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 10,
                  paddingBottom: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <AgentAvatar
                  uri={activeChar.avatarUri}
                  name={activeChar.name}
                  size={56}
                  testID="sheet-agent-avatar"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.fieldLabel}>
                    Retrato do Agente{' '}
                    {activeChar.avatarUri ? `(${formatAvatarSizeKb(activeChar.avatarUri)})` : '(Opcional)'}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 7,
                        backgroundColor: colors.primarySoft,
                        borderWidth: 1,
                        borderColor: colors.primary,
                      }}
                      onPress={async () => {
                        const res = await pickAgentAvatar();
                        if (res.cancelled) return;
                        if (!res.ok || !res.dataUri) {
                          showAlert('Retrato do Agente', res.reason || 'Não foi possível carregar o retrato.');
                          return;
                        }
                        await updateActiveChar({ avatarUri: res.dataUri });
                      }}
                      testID="btn-pick-agent-avatar"
                    >
                      <Ionicons name="image-outline" size={14} color={colors.primary} />
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                        {activeChar.avatarUri ? 'Trocar Retrato' : 'Escolher Retrato'}
                      </Text>
                    </TouchableOpacity>

                    {activeChar.avatarUri ? (
                      <TouchableOpacity
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 9,
                          paddingVertical: 6,
                          borderRadius: 7,
                          borderWidth: 1,
                          borderColor: '#EF4444',
                        }}
                        onPress={() => updateActiveChar({ avatarUri: undefined })}
                        testID="btn-remove-agent-avatar"
                      >
                        <Ionicons name="trash-outline" size={13} color="#EF4444" />
                        <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '700' }}>
                          Remover
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={styles.row}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.fieldLabel}>Nome do Personagem</Text>
                  <TextInput
                    style={styles.input}
                    value={activeChar.name}
                    onChangeText={(v) => updateActiveChar({ name: v })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={styles.fieldLabel}>Jogador</Text>
                    {!!userProfile?.playerName && !activeChar.player && (
                      <TouchableOpacity
                        onPress={() => updateActiveChar({ player: userProfile.playerName })}
                        style={{ paddingHorizontal: 2 }}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Text style={{ fontSize: 9, color: colors.primary, fontWeight: '700' }}>
                          Usar Perfil
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder={userProfile?.playerName || 'Nome do Jogador'}
                    placeholderTextColor={colors.textMuted}
                    value={activeChar.player || ''}
                    onChangeText={(v) => updateActiveChar({ player: v })}
                  />
                </View>
              </View>

              <View style={[styles.row, { marginTop: 8 }]}>
                <View style={{ flex: 1.2 }}>
                  <Text style={styles.fieldLabel}>
                    {isSurvivorClass(classObj?.name || activeChar.classId) && activeChar.nex === 0
                      ? `NEX (%) • ${getSurvivorStage(activeChar)}º Estágio`
                      : 'NEX (%)'}
                  </Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={String(activeChar.nex)}
                    onChangeText={(v) => {
                      const n = Math.min(99, Math.max(0, parseInt(v, 10) || 0));
                      const vMods = detectVitalsModifiers(activeChar, getEntityById);
                      const isSurv = isSurvivorClass(classObj?.name || activeChar.classId) && n === 0;
                      const prevCanonicalPeR = isSurvivorClass(classObj?.name || activeChar.classId) && activeChar.nex === 0
                        ? 1
                        : getPeRoundLimit(activeChar.nex ?? 5);
                      const peRoundBonus = Math.max(0, (activeChar.peRound || prevCanonicalPeR) - prevCanonicalPeR);
                      const peRBase = isSurv ? 1 : getPeRoundLimit(n);
                      const peR = peRBase + peRoundBonus;
                      const dtAttr =
                        vMods.hasMonstruosoDtSwap && vMods.monstruosoPeAttrKey
                          ? vMods.monstruosoPeAttrKey
                          : 'PRE';
                      const dt = 10 + peRBase + (activeChar.attributes[dtAttr] || 0);
                      updateActiveChar({ nex: n, peRound: peR, dtRituals: dt });
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>PE / Rodada</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={String(activeChar.peRound || 1)}
                    onChangeText={(v) =>
                      updateActiveChar({ peRound: parseInt(v, 10) || 1 })
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>DESL (Desloc.)</Text>
                  <TextInput
                    style={styles.input}
                    value={activeChar.displacement || '9m'}
                    onChangeText={(v) => updateActiveChar({ displacement: v })}
                  />
                  {effectiveStats && (
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color:
                          effectiveStats.displacementDelta < 0
                            ? '#EF4444'
                            : effectiveStats.displacementDelta > 0
                            ? '#10B981'
                            : colors.textMuted,
                        marginTop: 3,
                      }}
                      testID="sheet-effective-displacement"
                    >
                      Efetivo: {effectiveStats.effectiveDisplacement}
                      {effectiveStats.displacementSources.length > 0
                        ? ` (${effectiveStats.displacementSources.join(', ')})`
                        : ''}
                    </Text>
                  )}
                </View>
              </View>

              {/* Regra Caseira da Ficha: Transcender a cada 5% de NEX */}
              <View style={{ marginTop: 10, padding: 12, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="bonfire" size={16} color="#8B5CF6" />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                        Regra Caseira: Transcender a cada 5% de NEX
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, lineHeight: 15 }}>
                      Regra opcional de mesa: em qualquer avanço de NEX (+5%), além dos benefícios normais, o agente pode opcionalmente Transcender (escolher 1 poder paranormal adicional) ao custo de não receber Sanidade naquele avanço.
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(activeChar.transcendEvery5Nex ?? userProfile?.transcendEvery5Nex)}
                    onValueChange={(val: boolean) => updateActiveChar({ transcendEvery5Nex: val })}
                    trackColor={{ false: colors.border, true: '#8B5CF6' }}
                    thumbColor={Boolean(activeChar.transcendEvery5Nex ?? userProfile?.transcendEvery5Nex) ? '#FFF' : colors.textSecondary}
                  />
                </View>
              </View>

              {/* Patente & Afinidade */}
              <View style={{ marginTop: 10 }}>
                <Text style={styles.fieldLabel}>Patente (Define Limite de Itens)</Text>
                <HorizontalScrollView compact contentContainerStyle={{ gap: 6, marginTop: 4 }}>
                  {RANKS.map((rk) => {
                    const active = activeChar.rank === rk;
                    return (
                      <TouchableOpacity
                        key={rk}
                        style={[styles.rankPill, active && styles.rankPillActive]}
                        onPress={() => handleRankChange(rk)}
                      >
                        <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>{rk}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </HorizontalScrollView>
              </View>

              <View style={{ marginTop: 10 }}>
                <Text style={styles.fieldLabel}>Afinidade Paranormal</Text>
                <HorizontalScrollView compact contentContainerStyle={{ gap: 6, marginTop: 4 }}>
                  {AFFINITIES.map((aff) => {
                    const active = (activeChar.affinity || 'Nenhum') === aff;
                    return (
                      <TouchableOpacity
                        key={aff}
                        style={[styles.rankPill, active && styles.rankPillActive]}
                        onPress={() => updateActiveChar({ affinity: aff })}
                      >
                        <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>{aff}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </HorizontalScrollView>
              </View>

              {/* Origem, Classe e Trilha */}
              <View style={[styles.selectorsGrid, { marginTop: 12 }]}>
                <TouchableOpacity
                  style={styles.selectorBox}
                  onPress={() => {
                    setPickerSearch('');
                    setPickerModalType('origin');
                  }}
                  onLongPress={() => {
                    if (originObj) {
                      openEntityPreview(originObj, {
                        primaryAction: {
                          label: 'Trocar Origem',
                          icon: 'swap-horizontal-outline',
                          onPress: () => {
                            setPickerSearch('');
                            setPickerModalType('origin');
                          },
                        },
                      });
                    }
                  }}
                  delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                >
                  <Text style={styles.fieldLabel}>Origem</Text>
                  <Text style={styles.selectorValue}>
                    {originObj?.name || originFallback?.displayName || 'Escolher Origem'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.selectorBox}
                  onPress={() => {
                    setPickerSearch('');
                    setPickerModalType('class');
                  }}
                  onLongPress={() => {
                    if (classObj) {
                      openEntityPreview(classObj, {
                        primaryAction: {
                          label: 'Trocar Classe',
                          icon: 'swap-horizontal-outline',
                          onPress: () => {
                            setPickerSearch('');
                            setPickerModalType('class');
                          },
                        },
                      });
                    }
                  }}
                  delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                >
                  <Text style={styles.fieldLabel}>Classe</Text>
                  <Text style={styles.selectorValue}>{classObj?.name || 'Escolher Classe'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.selectorBox}
                  onPress={() => {
                    setPickerSearch('');
                    setPickerModalType('track');
                  }}
                  onLongPress={() => {
                    if (trackObj) {
                      openEntityPreview(trackObj, {
                        primaryAction: {
                          label: 'Trocar Trilha',
                          icon: 'swap-horizontal-outline',
                          onPress: () => {
                            setPickerSearch('');
                            setPickerModalType('track');
                          },
                        },
                      });
                    }
                  }}
                  delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                >
                  <Text style={styles.fieldLabel}>Trilha</Text>
                  <Text style={styles.selectorValue}>
                    {trackObj?.name || trackFallback?.displayName || 'Escolher Trilha'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Atributos */}
            <View style={styles.sectionCard}>
              <OrdoSectionBanner
                title="Atributos"
                subtitle="Toque em Rolar para testar"
                rightSlot={
                  <TouchableOpacity
                    onPress={() =>
                      setAttrLayoutOverride(showPentagram ? 'grid' : 'pentagram')
                    }
                    testID="btn-toggle-attr-layout"
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPentagram
                        ? 'Alternar atributos para grade'
                        : 'Alternar atributos para pentagrama'
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: visualStyle.radii.button,
                      borderWidth: 1,
                      borderColor:
                        visualStyleId === 'dossie'
                          ? visualStyle.surfaces.inkBarText
                          : colors.border,
                      backgroundColor:
                        visualStyleId === 'dossie'
                          ? 'transparent'
                          : colors.surfaceElevated,
                    }}
                  >
                    <Ionicons
                      name={showPentagram ? 'grid-outline' : 'aperture-outline'}
                      size={12}
                      color={
                        visualStyleId === 'dossie'
                          ? visualStyle.surfaces.inkBarText
                          : colors.textSecondary
                      }
                    />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color:
                          visualStyleId === 'dossie'
                            ? visualStyle.surfaces.inkBarText
                            : colors.textSecondary,
                        fontFamily: visualStyle.fonts.mono,
                      }}
                    >
                      {showPentagram ? 'Grade' : 'Pentagrama'}
                    </Text>
                  </TouchableOpacity>
                }
              />
              {showPentagram ? (
                <AttributePentagramView
                  nexLabel={`NEX ${activeChar.nex}%`}
                  items={(['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((attr) => {
                    const val = activeChar.attributes[attr];
                    const itemAttrBonus = inventorySummary.attributeBonusesFromItems[attr] || 0;
                    const effectiveVal = effectiveStats?.effectiveAttributes[attr] ?? val + itemAttrBonus;
                    return {
                      key: attr,
                      label: attr,
                      baseValue: val,
                      effectiveValue: effectiveVal,
                      itemBonus: itemAttrBonus,
                      onDecrement: () => {
                        const nextVal = Math.max(-1, val - 1);
                        const patch: Partial<CharacterSheet> = {
                          attributes: { ...activeChar.attributes, [attr]: nextVal },
                        };
                        const vMods = detectVitalsModifiers(activeChar, getEntityById);
                        const dtAttr =
                          vMods.hasMonstruosoDtSwap && vMods.monstruosoPeAttrKey
                            ? vMods.monstruosoPeAttrKey
                            : 'PRE';
                        if (attr === dtAttr && activeChar.dtRituals) {
                          const basePeR = isSurvivorClass(classObj?.name || activeChar.classId) && activeChar.nex === 0
                            ? 1
                            : getPeRoundLimit(activeChar.nex ?? 5);
                          patch.dtRituals = Math.max(0, activeChar.dtRituals + (nextVal - val));
                          void basePeR;
                        }
                        updateActiveChar(patch);
                      },
                      onIncrement: () => {
                        const nextVal = Math.min(10, val + 1);
                        const patch: Partial<CharacterSheet> = {
                          attributes: { ...activeChar.attributes, [attr]: nextVal },
                        };
                        const vMods = detectVitalsModifiers(activeChar, getEntityById);
                        const dtAttr =
                          vMods.hasMonstruosoDtSwap && vMods.monstruosoPeAttrKey
                            ? vMods.monstruosoPeAttrKey
                            : 'PRE';
                        if (attr === dtAttr && activeChar.dtRituals) {
                          patch.dtRituals = Math.max(0, activeChar.dtRituals + (nextVal - val));
                        }
                        updateActiveChar(patch);
                      },
                      onRoll: () => {
                        const attrKey = attr as 'FOR' | 'AGI' | 'INT' | 'PRE' | 'VIG';
                        const protPen = activeChar ? getProtectionDicePenalty(activeChar, attrKey) : 0;
                        const effectiveAttrDice = protPen !== 0 ? effectiveVal + protPen : effectiveVal;
                        const preAppliedTags: string[] = [];
                        let baseLabel = `Atributo ${attr}`;
                        if (itemAttrBonus !== 0) {
                          baseLabel += ` [Item: ${itemAttrBonus > 0 ? `+${itemAttrBonus}` : itemAttrBonus} ${attr}]`;
                        }
                        if (protPen !== 0) {
                          baseLabel += ' [Penalidade de Proteção: -2d20]';
                          preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                        }
                        const label =
                          activeMaskTestBonus > 0
                            ? `${baseLabel} [Forma Suprema: +5]`
                            : baseLabel;
                        executeOrPromptPenaltyRoll({
                          title: `Atributo ${attr}`,
                          attributeKey: attrKey,
                          baseDice: effectiveAttrDice,
                          baseBonus: activeMaskTestBonus,
                          baseLabel: label,
                          preAppliedTags,
                        });
                      },
                    };
                  })}
                />
              ) : (
                <View style={styles.attrsGrid}>
                  {(['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((attr) => {
                    const val = activeChar.attributes[attr];
                    const itemAttrBonus = inventorySummary.attributeBonusesFromItems[attr] || 0;
                    const effectiveVal = effectiveStats?.effectiveAttributes[attr] ?? val + itemAttrBonus;
                    return (
                      <View key={attr} style={styles.attrControlCard}>
                        <Text style={styles.attrCode}>{attr}</Text>
                        <View style={styles.attrStepper}>
                          <TouchableOpacity
                            onPress={() => {
                              const nextVal = Math.max(-1, val - 1);
                              const patch: Partial<CharacterSheet> = {
                                attributes: { ...activeChar.attributes, [attr]: nextVal },
                              };
                              const vMods = detectVitalsModifiers(activeChar, getEntityById);
                              const dtAttr =
                                vMods.hasMonstruosoDtSwap && vMods.monstruosoPeAttrKey
                                  ? vMods.monstruosoPeAttrKey
                                  : 'PRE';
                              if (attr === dtAttr && activeChar.dtRituals) {
                                patch.dtRituals = Math.max(0, activeChar.dtRituals + (nextVal - val));
                              }
                              updateActiveChar(patch);
                            }}
                          >
                            <Ionicons name="remove-circle-outline" size={20} color={colors.textSecondary} />
                          </TouchableOpacity>
                          <Text style={styles.attrNumber} testID={`sheet-attr-value-${attr}`}>
                            {effectiveVal}
                          </Text>
                          <TouchableOpacity
                            onPress={() => {
                              const nextVal = Math.min(10, val + 1);
                              const patch: Partial<CharacterSheet> = {
                                attributes: { ...activeChar.attributes, [attr]: nextVal },
                              };
                              const vMods = detectVitalsModifiers(activeChar, getEntityById);
                              const dtAttr =
                                vMods.hasMonstruosoDtSwap && vMods.monstruosoPeAttrKey
                                  ? vMods.monstruosoPeAttrKey
                                  : 'PRE';
                              if (attr === dtAttr && activeChar.dtRituals) {
                                patch.dtRituals = Math.max(0, activeChar.dtRituals + (nextVal - val));
                              }
                              updateActiveChar(patch);
                            }}
                          >
                            <Ionicons name="add-circle-outline" size={20} color={colors.textSecondary} />
                          </TouchableOpacity>
                        </View>
                        {itemAttrBonus !== 0 ? (
                          <Text
                            style={{
                              fontSize: 9,
                              color: '#10B981',
                              fontWeight: '700',
                              marginTop: -2,
                              marginBottom: 2,
                            }}
                            testID={`sheet-attr-base-${attr}`}
                          >
                            Base {val} ({itemAttrBonus > 0 ? `+${itemAttrBonus}` : itemAttrBonus})
                          </Text>
                        ) : null}
                        <TouchableOpacity
                          style={styles.attrRollBtn}
                          testID={`btn-roll-attr-${attr}`}
                          onPress={() => {
                            const attrKey = attr as 'FOR' | 'AGI' | 'INT' | 'PRE' | 'VIG';
                            const protPen = activeChar ? getProtectionDicePenalty(activeChar, attrKey) : 0;
                            const effectiveAttrDice = protPen !== 0 ? effectiveVal + protPen : effectiveVal;
                            const preAppliedTags: string[] = [];
                            let baseLabel = `Atributo ${attr}`;
                            if (itemAttrBonus !== 0) {
                              baseLabel += ` [Item: ${itemAttrBonus > 0 ? `+${itemAttrBonus}` : itemAttrBonus} ${attr}]`;
                            }
                            if (protPen !== 0) {
                              baseLabel += ' [Penalidade de Proteção: -2d20]';
                              preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                            }
                            const label =
                              activeMaskTestBonus > 0
                                ? `${baseLabel} [Forma Suprema: +5]`
                                : baseLabel;
                            executeOrPromptPenaltyRoll({
                              title: `Atributo ${attr}`,
                              attributeKey: attrKey,
                              baseDice: effectiveAttrDice,
                              baseBonus: activeMaskTestBonus,
                              baseLabel: label,
                              preAppliedTags,
                            });
                          }}
                        >
                          <Ionicons name="dice-outline" size={13} color={isDark ? '#FCA5A5' : colors.primary} />
                          <Text style={styles.attrRollText}>Rolar</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Status Vital: PV, PE, SAN (ou PV & PD no modo Sobrevivendo ao Horror) */}
            <View style={styles.sectionCard}>
              <OrdoSectionBanner
                title={activeChar.useDeterminationPoints ? 'Status Vital (PV & PD)' : 'Status Vital (PV, PE & Sanidade)'}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {vitalUndoStack.length > 0 && (
                    <TouchableOpacity
                      onPress={handleUndoVitals}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: '#38BDF8',
                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                      }}
                      testID="btn-vitals-undo"
                    >
                      <Ionicons name="arrow-undo-outline" size={12} color="#38BDF8" />
                      <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#7DD3FC' : '#0369A1' }}>
                        Desfazer ({vitalUndoStack.length})
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => setRecalculateModalVisible(true)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: 'rgba(252, 165, 165, 0.5)',
                      backgroundColor: isDark
                        ? 'rgba(239, 68, 68, 0.14)'
                        : 'rgba(239, 68, 68, 0.08)',
                    }}
                    testID="btn-status-vital-recalculate"
                  >
                    <Ionicons
                      name="calculator-outline"
                      size={12}
                      color={isDark ? '#FCA5A5' : '#B91C1C'}
                    />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: isDark ? '#FCA5A5' : '#B91C1C',
                      }}
                    >
                      Recalcular
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleToggleDeterminationMode}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: activeChar.useDeterminationPoints ? '#A855F7' : colors.border,
                      backgroundColor: activeChar.useDeterminationPoints
                        ? 'rgba(168, 85, 247, 0.14)'
                        : colors.surface,
                    }}
                    testID="btn-toggle-pd-mode"
                  >
                    <Ionicons
                      name="shield-half-outline"
                      size={12}
                      color={activeChar.useDeterminationPoints ? '#A855F7' : colors.textSecondary}
                    />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: activeChar.useDeterminationPoints
                          ? isDark
                            ? '#C084FC'
                            : '#7E22CE'
                          : colors.textSecondary,
                      }}
                    >
                      {activeChar.useDeterminationPoints ? 'Modo PD (SH)' : 'Usar PD (SH)'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View
                style={
                  visualStyle.flags.useBracketVitals
                    ? {
                        borderLeftWidth: 2.5,
                        borderRightWidth: 2.5,
                        borderColor: visualStyle.surfaces.borderStrong,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        gap: 6,
                      }
                    : { gap: 4 }
                }
              >
              <StatCounterRow
                label="PV (Vida)"
                color="#EF4444"
                current={activeChar.pvCurrent}
                max={effectiveStats?.effectivePvMax ?? activeChar.pvMax}
                onChangeCurrent={(v) => {
                  const delta = v - activeChar.pvCurrent;
                  if (delta < 0) {
                    applyPvDamageWithMassiveCheck(-delta);
                    return;
                  }
                  updateVitalsWithUndo({ pvCurrent: Math.max(0, v) }, 'Ajuste PV');
                }}
                onChangeMax={(v) =>
                  updateActiveChar({
                    pvMax: Math.max(1, v - (effectiveStats?.itemPvBonusTotal || 0)),
                  })
                }
              />
              {activeChar.useDeterminationPoints ? (
                <StatCounterRow
                  label="PD (Determinação)"
                  color="#A855F7"
                  current={activeChar.pdCurrent ?? 0}
                  max={effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1)}
                  onChangeCurrent={(v) => {
                    const curPd = activeChar.pdCurrent ?? 0;
                    const delta = v - curPd;
                    if (delta < 0 && (activeChar.pdTemp || 0) > 0) {
                      const spent = -delta;
                      const curTemp = activeChar.pdTemp || 0;
                      const fromTemp = Math.min(curTemp, spent);
                      const remSpent = spent - fromTemp;
                      updateVitalsWithUndo(
                        {
                          pdTemp: curTemp - fromTemp,
                          pdCurrent: Math.max(0, curPd - remSpent),
                        },
                        'Ajuste PD'
                      );
                      return;
                    }
                    updateVitalsWithUndo({ pdCurrent: Math.max(0, v) }, 'Ajuste PD');
                  }}
                  onChangeMax={(v) =>
                    updateActiveChar({
                      pdMax: Math.max(1, v - (effectiveStats?.itemPdBonusTotal || 0)),
                    })
                  }
                />
              ) : (
                <>
                  <StatCounterRow
                    label="PE (Esforço)"
                    color="#F59E0B"
                    current={activeChar.peCurrent}
                    max={effectiveStats?.effectivePeMax ?? activeChar.peMax}
                    onChangeCurrent={(v) => {
                      const delta = v - activeChar.peCurrent;
                      if (delta < 0 && (activeChar.peTemp || 0) > 0) {
                        const spent = -delta;
                        const curTemp = activeChar.peTemp || 0;
                        const fromTemp = Math.min(curTemp, spent);
                        const remSpent = spent - fromTemp;
                        updateVitalsWithUndo(
                          {
                            peTemp: curTemp - fromTemp,
                            peCurrent: Math.max(0, activeChar.peCurrent - remSpent),
                          },
                          'Ajuste PE'
                        );
                        return;
                      }
                      updateVitalsWithUndo({ peCurrent: Math.max(0, v) }, 'Ajuste PE');
                    }}
                    onChangeMax={(v) =>
                      updateActiveChar({
                        peMax: Math.max(1, v - (effectiveStats?.itemPeBonusTotal || 0)),
                      })
                    }
                  />
                  <StatCounterRow
                    label="SAN (Sanidade)"
                    color="#38BDF8"
                    current={activeChar.sanCurrent}
                    max={effectiveStats?.effectiveSanMax ?? activeChar.sanMax}
                    onChangeCurrent={(v) =>
                      updateVitalsWithUndo({ sanCurrent: Math.max(0, v) }, 'Ajuste SAN')
                    }
                    onChangeMax={(v) =>
                      updateActiveChar({
                        sanMax: Math.max(0, v - (effectiveStats?.itemSanBonusTotal || 0)),
                      })
                    }
                  />
                </>
              )}
              </View>

              {/* Faixa rápida de Dano / Cura / Dano Mental (calcula Dano Massivo automático) */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginTop: 4,
                  padding: 8,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceElevated,
                }}
                testID="quick-vital-adjust-row"
              >
                <TextInput
                  style={{
                    width: 68,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 7,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    color: colors.text,
                    fontSize: 13,
                    fontWeight: '800',
                    textAlign: 'center',
                  }}
                  keyboardType="numeric"
                  placeholder="Qtd"
                  placeholderTextColor={colors.textMuted}
                  value={quickDamageInput}
                  onChangeText={setQuickDamageInput}
                  testID="input-quick-vital-amount"
                />
                <TouchableOpacity
                  style={{
                    backgroundColor: '#DC2626',
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 7,
                  }}
                  onPress={() => {
                    const amt = parseInt(quickDamageInput, 10) || 0;
                    if (amt <= 0) return;
                    applyPvDamageWithMassiveCheck(amt);
                    setQuickDamageInput('');
                  }}
                  testID="btn-apply-pv-damage"
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>Dano PV</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#10B981',
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 7,
                  }}
                  onPress={() => {
                    const amt = parseInt(quickDamageInput, 10) || 0;
                    if (amt <= 0) return;
                    const maxPv = effectiveStats?.effectivePvMax ?? activeChar.pvMax;
                    updateVitalsWithUndo(
                      { pvCurrent: Math.min(maxPv, activeChar.pvCurrent + amt) },
                      `Cura +${amt} PV`
                    );
                    setQuickDamageInput('');
                  }}
                  testID="btn-apply-pv-heal"
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>Cura PV</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: activeChar.useDeterminationPoints ? '#7C3AED' : '#0284C7',
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 7,
                  }}
                  onPress={() => {
                    const amt = parseInt(quickDamageInput, 10) || 0;
                    if (amt <= 0) return;
                    if (activeChar.useDeterminationPoints) {
                      const curTemp = activeChar.pdTemp || 0;
                      const fromTemp = Math.min(curTemp, amt);
                      const rem = amt - fromTemp;
                      updateVitalsWithUndo(
                        {
                          pdTemp: curTemp - fromTemp,
                          pdCurrent: Math.max(0, (activeChar.pdCurrent ?? 0) - rem),
                        },
                        `Dano Mental -${amt} PD`
                      );
                    } else {
                      updateVitalsWithUndo(
                        { sanCurrent: Math.max(0, activeChar.sanCurrent - amt) },
                        `Dano Mental -${amt} SAN`
                      );
                    }
                    setQuickDamageInput('');
                  }}
                  testID="btn-apply-mental-damage"
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                    {activeChar.useDeterminationPoints ? 'Dano PD' : 'Dano Mental'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Alerta Automático de Dano Massivo (LB p. 98 + SH p. 106) */}
              {massiveDamageAlert?.triggered && (
                <View
                  style={{
                    backgroundColor: 'rgba(220, 38, 38, 0.16)',
                    borderWidth: 1.5,
                    borderColor: '#EF4444',
                    borderRadius: 10,
                    padding: 10,
                    marginTop: 8,
                    gap: 8,
                  }}
                  testID="massive-damage-alert"
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#EF4444', fontWeight: '900', fontSize: 12 }}>
                        💥 DANO MASSIVO! ({massiveDamageAlert.damageTaken} PV ≥ {massiveDamageAlert.threshold} PV máx./2)
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 11, fontWeight: '600', marginTop: 2 }}>
                        Faça teste de Fortitude (DT {massiveDamageAlert.dt}) ou caia para 0 PV (Inconsciente/Morrendo). Em regras de Sobrevivendo ao Horror, falha pode gerar Ferimento Debilitante (1d6).
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setMassiveDamageAlert(null)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#EF4444',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 7,
                      }}
                      onPress={() => {
                        const fortEntry = activeChar.skills['Fortitude'] || { degree: 0, bonus: 0 };
                        const fortItem = itemSkillBonuses.effectiveBonuses['Fortitude'];
                        const fortPassive = mergePassiveSkillBonus(
                          fortEntry.bonus || 0,
                          passiveAbilityBonuses.skillBonuses['Fortitude'] || 0
                        );
                        const fortBonus =
                          (fortEntry.degree || 0) +
                          fortPassive +
                          (fortItem?.bonus || 0) +
                          activeMaskTestBonus;
                        executeOrPromptPenaltyRoll({
                          title: `Fortitude vs Dano Massivo (DT ${massiveDamageAlert.dt})`,
                          attributeKey: 'VIG',
                          skillName: 'Fortitude',
                          baseDice:
                            effectiveStats?.effectiveAttributes.VIG ??
                            activeChar.attributes.VIG + inventorySummary.attributeBonusesFromItems.VIG,
                          baseBonus: fortBonus,
                          baseLabel: `Fortitude vs Dano Massivo (DT ${massiveDamageAlert.dt})`,
                        });
                      }}
                      testID="btn-massive-damage-roll-fort"
                    >
                      <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                        Rolar Fortitude (DT {massiveDamageAlert.dt})
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: '#EF4444',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 7,
                      }}
                      onPress={() => {
                        updateVitalsWithUndo({ pvCurrent: 0 }, 'Falha Dano Massivo → 0 PV');
                        setMassiveDamageAlert(null);
                      }}
                      testID="btn-massive-damage-fail"
                    >
                      <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: '800' }}>
                        Falhou → 0 PV
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Badges & Controles de PV / PE Temporários */}
              <View style={styles.tempStatsRow} testID="status-vital-temp-badges">
                <View style={[styles.tempStatBadge, { borderColor: 'rgba(16, 185, 129, 0.45)', backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.tempStatLabel, { color: isDark ? '#34D399' : '#047857' }]}>PV TEMPORÁRIOS</Text>
                    <Text style={styles.tempStatVal} testID="pv-temp-value">
                      +{activeChar.pvTemp || 0} PV Temp
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.tempMiniBtn}
                    onPress={() =>
                      updateVitalsWithUndo(
                        { pvTemp: Math.max(0, (activeChar.pvTemp || 0) - 1) },
                        'PV Temp -1'
                      )
                    }
                  >
                    <Text style={styles.tempMiniBtnText}>-1</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.tempMiniBtn}
                    onPress={() =>
                      updateVitalsWithUndo({ pvTemp: (activeChar.pvTemp || 0) + 1 }, 'PV Temp +1')
                    }
                  >
                    <Text style={styles.tempMiniBtnText}>+1</Text>
                  </TouchableOpacity>
                  {(activeChar.pvTemp || 0) > 0 ? (
                    <TouchableOpacity
                      style={[styles.tempMiniBtn, { borderColor: '#EF4444' }]}
                      onPress={() => updateVitalsWithUndo({ pvTemp: 0 }, 'Zerar PV Temp')}
                    >
                      <Ionicons name="close" size={12} color="#EF4444" />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {activeChar.useDeterminationPoints ? (
                  <View style={[styles.tempStatBadge, { borderColor: 'rgba(168, 85, 247, 0.45)', backgroundColor: 'rgba(168, 85, 247, 0.1)' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tempStatLabel, { color: isDark ? '#C084FC' : '#7E22CE' }]}>PD TEMPORÁRIOS</Text>
                      <Text style={styles.tempStatVal} testID="pd-temp-value">
                        +{activeChar.pdTemp || 0} PD Temp
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() =>
                        updateVitalsWithUndo(
                          { pdTemp: Math.max(0, (activeChar.pdTemp || 0) - 1) },
                          'PD Temp -1'
                        )
                      }
                    >
                      <Text style={styles.tempMiniBtnText}>-1</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() =>
                        updateVitalsWithUndo({ pdTemp: (activeChar.pdTemp || 0) + 1 }, 'PD Temp +1')
                      }
                    >
                      <Text style={styles.tempMiniBtnText}>+1</Text>
                    </TouchableOpacity>
                    {(activeChar.pdTemp || 0) > 0 ? (
                      <TouchableOpacity
                        style={[styles.tempMiniBtn, { borderColor: '#EF4444' }]}
                        onPress={() => updateVitalsWithUndo({ pdTemp: 0 }, 'Zerar PD Temp')}
                      >
                        <Ionicons name="close" size={12} color="#EF4444" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : (
                  <View style={[styles.tempStatBadge, { borderColor: 'rgba(245, 158, 11, 0.45)', backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tempStatLabel, { color: isDark ? '#FBBF24' : '#B45309' }]}>PE TEMPORÁRIOS</Text>
                      <Text style={styles.tempStatVal} testID="pe-temp-value">
                        +{activeChar.peTemp || 0} PE Temp
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() =>
                        updateVitalsWithUndo(
                          { peTemp: Math.max(0, (activeChar.peTemp || 0) - 1) },
                          'PE Temp -1'
                        )
                      }
                    >
                      <Text style={styles.tempMiniBtnText}>-1</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() =>
                        updateVitalsWithUndo({ peTemp: (activeChar.peTemp || 0) + 1 }, 'PE Temp +1')
                      }
                    >
                      <Text style={styles.tempMiniBtnText}>+1</Text>
                    </TouchableOpacity>
                    {(activeChar.peTemp || 0) > 0 ? (
                      <TouchableOpacity
                        style={[styles.tempMiniBtn, { borderColor: '#EF4444' }]}
                        onPress={() => updateVitalsWithUndo({ peTemp: 0 }, 'Zerar PE Temp')}
                      >
                        <Ionicons name="close" size={12} color="#EF4444" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>

              {/* Possuído (SaH p. 29): Pontos de Possessão (PP = 3 + 2 * poderes Transcender) */}
              {(() => {
                const possuidoMaxPp = getPossuidoMaxPp(activeChar, trackObj?.name);
                if (possuidoMaxPp <= 0) return null;
                const currentPp = activeChar.ppCurrent ?? possuidoMaxPp;
                const ppTurnLimit = Math.max(
                  1,
                  effectiveStats?.effectiveAttributes.PRE ?? activeChar.attributes.PRE
                );
                return (
                  <View
                    style={[
                      styles.tempStatBadge,
                      {
                        marginTop: 8,
                        borderColor: 'rgba(139, 92, 246, 0.45)',
                        backgroundColor: 'rgba(139, 92, 246, 0.1)',
                      },
                    ]}
                    testID="sheet-possuido-pp-card"
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tempStatLabel, { color: isDark ? '#A78BFA' : '#6D28D9' }]}>
                        PONTOS DE POSSESSÃO (PP)
                      </Text>
                      <Text style={styles.tempStatVal} testID="sheet-possuido-pp-value">
                        {currentPp} / {possuidoMaxPp} PP (Limite/turno: {ppTurnLimit})
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() => updateActiveChar({ ppCurrent: Math.max(0, currentPp - 1) })}
                      testID="btn-pp-decrement"
                    >
                      <Text style={styles.tempMiniBtnText}>-</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.tempMiniBtn}
                      onPress={() =>
                        updateActiveChar({ ppCurrent: Math.min(possuidoMaxPp, currentPp + 1) })
                      }
                      testID="btn-pp-increment"
                    >
                      <Text style={styles.tempMiniBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                );
              })()}

              {/* Chef do Outro Lado (SaH): Fome do Outro Lado — Prato Paranormal (-1 SAN / +3% NEX) */}
              {(() => {
                const isChef =
                  (activeChar.originId || '').toLowerCase().includes('chef_do_outro_lado') ||
                  (originObj?.name || '').toLowerCase().includes('chef do outro lado') ||
                  (activeChar.abilities || []).some((ab) => /fome do outro lado/i.test(ab.name));
                if (!isChef) return null;
                const isPdChef = Boolean(activeChar.useDeterminationPoints);
                const chefEffortLabel = isPdChef ? 'PD' : 'SAN';
                return (
                  <View
                    style={[
                      styles.tempStatBadge,
                      {
                        marginTop: 8,
                        borderColor: 'rgba(239, 68, 68, 0.45)',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        gap: 8,
                      },
                    ]}
                    testID="sheet-chef-fome-card"
                  >
                    <View>
                      <Text style={[styles.tempStatLabel, { color: isDark ? '#F87171' : '#B91C1C' }]}>
                        FOME DO OUTRO LADO — PRATO PARANORMAL
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 2 }}>
                        Fome do Outro Lado — Prato Paranormal (-1 {chefEffortLabel} / +3% NEX)
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      <TouchableOpacity
                        style={styles.tempMiniBtn}
                        onPress={() =>
                          updateActiveChar(
                            isPdChef
                              ? {
                                  pdMax: Math.max(0, (activeChar.pdMax ?? 1) - 1),
                                  pdCurrent: Math.max(0, (activeChar.pdCurrent ?? 0) - 1),
                                }
                              : {
                                  sanMax: Math.max(0, (activeChar.sanMax || 0) - 1),
                                  sanCurrent: Math.max(0, (activeChar.sanCurrent || 0) - 1),
                                }
                          )
                        }
                        testID="btn-chef-apply-san"
                      >
                        <Text style={styles.tempMiniBtnText}>-1 {chefEffortLabel} Permanente</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.tempMiniBtn}
                        onPress={() =>
                          updateActiveChar({
                            nex: Math.min(99, (activeChar.nex || 0) + 3),
                          })
                        }
                        testID="btn-chef-apply-nex"
                      >
                        <Text style={styles.tempMiniBtnText}>+3% NEX</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.tempMiniBtn, { borderColor: '#EF4444' }]}
                        onPress={() =>
                          updateActiveChar(
                            isPdChef
                              ? {
                                  pdMax: Math.max(0, (activeChar.pdMax ?? 1) - 1),
                                  pdCurrent: Math.max(0, (activeChar.pdCurrent ?? 0) - 1),
                                  nex: Math.min(99, (activeChar.nex || 0) + 3),
                                }
                              : {
                                  sanMax: Math.max(0, (activeChar.sanMax || 0) - 1),
                                  sanCurrent: Math.max(0, (activeChar.sanCurrent || 0) - 1),
                                  nex: Math.min(99, (activeChar.nex || 0) + 3),
                                }
                          )
                        }
                        testID="btn-chef-apply-both"
                      >
                        <Text style={[styles.tempMiniBtnText, { color: isDark ? '#F87171' : '#B91C1C' }]}>
                          Aplicar Prato (-1 {chefEffortLabel} / +3% NEX)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })()}

              {/* Bônus Acumulados de Interlúdio (Exercitar-se / Ler) */}
              {((activeChar.interludeExerciseBonusCount || 0) > 0 ||
                (activeChar.interludeReadBonusCount || 0) > 0) && (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 8,
                  }}
                  testID="interlude-bonuses-row"
                >
                  {(activeChar.interludeExerciseBonusCount || 0) > 0 && (
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#10B981',
                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      }}
                      onPress={() => {
                        const nextCount = Math.max(0, (activeChar.interludeExerciseBonusCount || 0) - 1);
                        const hasTreinamento = (activeChar.abilities || []).some((a) =>
                          a.name.toLowerCase().includes('treinamento militarizado')
                        );
                        const dieFormula = hasTreinamento ? '1d8' : '1d6';
                        rollFormula(dieFormula, `Bônus Interlúdio — Exercitar-se (${dieFormula})`);
                        updateActiveChar({ interludeExerciseBonusCount: nextCount });
                      }}
                      testID="btn-use-interlude-exercise"
                    >
                      <Ionicons name="barbell-outline" size={14} color="#10B981" />
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                        Exercício ({activeChar.interludeExerciseBonusCount}×) — Usar
                      </Text>
                    </TouchableOpacity>
                  )}
                  {(activeChar.interludeReadBonusCount || 0) > 0 && (
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#38BDF8',
                        backgroundColor: 'rgba(56, 189, 248, 0.12)',
                      }}
                      onPress={() => {
                        const nextCount = Math.max(0, (activeChar.interludeReadBonusCount || 0) - 1);
                        rollFormula('1d6', 'Bônus Interlúdio — Ler (1d6)');
                        updateActiveChar({ interludeReadBonusCount: nextCount });
                      }}
                      testID="btn-use-interlude-read"
                    >
                      <Ionicons name="book-outline" size={14} color="#38BDF8" />
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                        Leitura +1d6 ({activeChar.interludeReadBonusCount}×) — Usar
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Avisos de Condições Vitais de Ordem Paranormal */}
              {activeChar.pvCurrent <= 0 && (() => {
                const dyingTurns = Math.min(3, Math.max(0, activeChar.dyingTurns || 0));
                const medDt = getStabilizeDt(activeChar.dyingStabilizeCount);
                return (
                  <View
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.15)',
                      borderWidth: 1,
                      borderColor: '#EF4444',
                      borderRadius: 8,
                      padding: 10,
                      marginTop: 8,
                      gap: 8,
                    }}
                    testID="tracker-morrendo"
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#EF4444', fontWeight: '900', fontSize: 12 }}>
                          {dyingTurns >= 3 ? '💀 MORTE (3/3 TURNOS MORRENDO)' : '⚠️ MORRENDO (0 PV)'}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
                          Inconsciente! Se iniciar 3 turnos morrendo na cena, morre. Medicina (DT {medDt}) encerra a condição.
                        </Text>
                      </View>
                      <Text
                        style={{ color: '#EF4444', fontWeight: '900', fontSize: 14 }}
                        testID="morrendo-turns-count"
                      >
                        {dyingTurns}/3
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      {[1, 2, 3].map((pip) => {
                        const filled = dyingTurns >= pip;
                        return (
                          <TouchableOpacity
                            key={pip}
                            onPress={() =>
                              updateActiveChar({ dyingTurns: dyingTurns === pip ? pip - 1 : pip })
                            }
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 13,
                              borderWidth: 1.5,
                              borderColor: '#EF4444',
                              backgroundColor: filled ? '#EF4444' : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            testID={`morrendo-pip-${pip}`}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '900', color: filled ? '#FFF' : '#EF4444' }}>
                              {pip}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      <TouchableOpacity
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: '#EF4444',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() =>
                          updateActiveChar({ dyingTurns: Math.min(3, dyingTurns + 1) })
                        }
                        testID="btn-morrendo-inc"
                      >
                        <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: '800' }}>+1 Turno</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#EF4444',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() => {
                          const medEntry = activeChar.skills['Medicina'] || { degree: 0, bonus: 0 };
                          const medItem = itemSkillBonuses.effectiveBonuses['Medicina'];
                          const medPassive = mergePassiveSkillBonus(
                            medEntry.bonus || 0,
                            passiveAbilityBonuses.skillBonuses['Medicina'] || 0
                          );
                          const medBonus =
                            (medEntry.degree || 0) +
                            medPassive +
                            (medItem?.bonus || 0) +
                            activeMaskTestBonus;
                          const medAttr = passiveAbilityBonuses.skillAttributeOverrides?.['Medicina'] || 'INT';
                          executeOrPromptPenaltyRoll({
                            title: `Medicina (Estabilizar Morrendo • DT ${medDt})`,
                            attributeKey: medAttr,
                            skillName: 'Medicina',
                            baseDice:
                              effectiveStats?.effectiveAttributes[medAttr] ??
                              activeChar.attributes[medAttr] + inventorySummary.attributeBonusesFromItems[medAttr],
                            baseBonus: medBonus,
                            baseLabel: `Medicina (Estabilizar Morrendo • DT ${medDt})`,
                          });
                        }}
                        testID="btn-morrendo-medicina"
                      >
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                          Medicina (DT {medDt})
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#10B981',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() => {
                          const maxPv = effectiveStats?.effectivePvMax ?? activeChar.pvMax;
                          updateVitalsWithUndo(
                            {
                              pvCurrent: Math.min(maxPv, Math.max(1, activeChar.pvCurrent)),
                              dyingTurns: 0,
                              dyingStabilizeCount: (activeChar.dyingStabilizeCount || 0) + 1,
                            },
                            'Estabilizar Morrendo'
                          );
                        }}
                        testID="btn-morrendo-stabilize"
                      >
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                          Estabilizar (+1 PV)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })()}

              {activeChar.pvCurrent > 0 &&
                activeChar.pvCurrent <= Math.floor((effectiveStats?.effectivePvMax ?? activeChar.pvMax) / 2) && (
                  <View
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      borderWidth: 1,
                      borderColor: '#F59E0B',
                      borderRadius: 8,
                      padding: 8,
                      marginTop: 8,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Ionicons name="water" size={16} color="#F59E0B" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#F59E0B', fontWeight: '800', fontSize: 12 }}>
                        MACHUCADO (PV ≤ {Math.floor((effectiveStats?.effectivePvMax ?? activeChar.pvMax) / 2)})
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                        Menos da metade da vida. Habilidades de Sangue ativadas.
                      </Text>
                    </View>
                  </View>
                )}

              {activeChar.useDeterminationPoints &&
                (activeChar.pdCurrent ?? 0) < (effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1)) / 2 && (
                <View
                  style={{
                    backgroundColor: 'rgba(168, 85, 247, 0.14)',
                    borderWidth: 1,
                    borderColor: '#A855F7',
                    borderRadius: 8,
                    padding: 10,
                    marginTop: 8,
                    gap: 8,
                  }}
                  testID={(activeChar.pdCurrent ?? 0) <= 0 ? 'tracker-enlouquecendo' : undefined}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: isDark ? '#C084FC' : '#7E22CE', fontWeight: '800', fontSize: 12 }}>
                        {(activeChar.pdCurrent ?? 0) <= 0
                          ? (activeChar.insaneTurns || 0) >= 3
                            ? '🧠 INSANO / NPC (3/3 TURNOS ENLOUQUECENDO)'
                            : '🧠 DETERMINAÇÃO ZERADA (0 PD)'
                          : `🧠 DETERMINAÇÃO BAIXA (PD < ${Math.ceil((effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1)) / 2)})`}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
                        {(activeChar.pdCurrent ?? 0) <= 0
                          ? 'Se causada por dano mental, o agente fica Enlouquecendo (ou sofre Efeito de Medo). Gastar PD em habilidades não causa loucura.'
                          : 'Se causada por dano mental, o agente fica Perturbado. Gastar PD para pagar custos não causa Perturbado.'}
                      </Text>
                    </View>
                    {(activeChar.pdCurrent ?? 0) <= 0 && (
                      <Text
                        style={{ color: isDark ? '#C084FC' : '#7E22CE', fontWeight: '900', fontSize: 14 }}
                        testID="enlouquecendo-turns-count"
                      >
                        {Math.min(3, Math.max(0, activeChar.insaneTurns || 0))}/3
                      </Text>
                    )}
                  </View>

                  {(activeChar.pdCurrent ?? 0) <= 0 && (() => {
                    const insaneTurns = Math.min(3, Math.max(0, activeChar.insaneTurns || 0));
                    const calmDt = getCalmDownDt(activeChar.insaneCalmCount);
                    return (
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        {[1, 2, 3].map((pip) => {
                          const filled = insaneTurns >= pip;
                          return (
                            <TouchableOpacity
                              key={pip}
                              onPress={() =>
                                updateActiveChar({ insaneTurns: insaneTurns === pip ? pip - 1 : pip })
                              }
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: 13,
                                borderWidth: 1.5,
                                borderColor: '#A855F7',
                                backgroundColor: filled ? '#A855F7' : 'transparent',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                              testID={`enlouquecendo-pip-${pip}`}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '900', color: filled ? '#FFF' : '#A855F7' }}>
                                {pip}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                        <TouchableOpacity
                          style={{
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: '#A855F7',
                            paddingHorizontal: 8,
                            paddingVertical: 5,
                            borderRadius: 6,
                          }}
                          onPress={() => updateActiveChar({ insaneTurns: Math.min(3, insaneTurns + 1) })}
                          testID="btn-enlouquecendo-inc"
                        >
                          <Text style={{ color: isDark ? '#C084FC' : '#7E22CE', fontSize: 11, fontWeight: '800' }}>
                            +1 Turno
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#A855F7',
                            paddingHorizontal: 8,
                            paddingVertical: 5,
                            borderRadius: 6,
                          }}
                          onPress={() => {
                            const dipEntry = activeChar.skills['Diplomacia'] || { degree: 0, bonus: 0 };
                            const dipItem = itemSkillBonuses.effectiveBonuses['Diplomacia'];
                            const dipPassive = mergePassiveSkillBonus(
                              dipEntry.bonus || 0,
                              passiveAbilityBonuses.skillBonuses['Diplomacia'] || 0
                            );
                            const dipBonus =
                              (dipEntry.degree || 0) +
                              dipPassive +
                              (dipItem?.bonus || 0) +
                              activeMaskTestBonus;
                            const dipAttr = passiveAbilityBonuses.skillAttributeOverrides?.['Diplomacia'] || 'PRE';
                            executeOrPromptPenaltyRoll({
                              title: `Diplomacia (Acalmar • DT ${calmDt})`,
                              attributeKey: dipAttr,
                              skillName: 'Diplomacia',
                              baseDice:
                                effectiveStats?.effectiveAttributes[dipAttr] ??
                                activeChar.attributes[dipAttr] + inventorySummary.attributeBonusesFromItems[dipAttr],
                              baseBonus: dipBonus,
                              baseLabel: `Diplomacia (Acalmar • DT ${calmDt})`,
                            });
                          }}
                          testID="btn-enlouquecendo-diplomacia"
                        >
                          <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                            Diplomacia (DT {calmDt})
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#10B981',
                            paddingHorizontal: 8,
                            paddingVertical: 5,
                            borderRadius: 6,
                          }}
                          onPress={() => {
                            const maxPd = effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1);
                            updateVitalsWithUndo(
                              {
                                pdCurrent: Math.min(maxPd, Math.max(1, activeChar.pdCurrent ?? 0)),
                                insaneTurns: 0,
                                insaneCalmCount: (activeChar.insaneCalmCount || 0) + 1,
                              },
                              'Acalmar (PD)'
                            );
                          }}
                          testID="btn-enlouquecendo-calm"
                        >
                          <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                            Acalmar (+1 PD)
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })()}
                </View>
              )}

              {!activeChar.useDeterminationPoints && activeChar.sanCurrent <= 0 && (() => {
                const insaneTurns = Math.min(3, Math.max(0, activeChar.insaneTurns || 0));
                const calmDt = getCalmDownDt(activeChar.insaneCalmCount);
                return (
                  <View
                    style={{
                      backgroundColor: 'rgba(56, 189, 248, 0.15)',
                      borderWidth: 1,
                      borderColor: '#38BDF8',
                      borderRadius: 8,
                      padding: 10,
                      marginTop: 8,
                      gap: 8,
                    }}
                    testID="tracker-enlouquecendo"
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#38BDF8', fontWeight: '900', fontSize: 12 }}>
                          {insaneTurns >= 3
                            ? '🧠 INSANO / NPC (3/3 TURNOS ENLOUQUECENDO)'
                            : '🧠 ENLOUQUECENDO (0 SAN)'}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
                          Sanidade zerada! Se iniciar 3 turnos enlouquecendo na cena, torna-se NPC. Diplomacia (DT {calmDt}) acalma.
                        </Text>
                      </View>
                      <Text
                        style={{ color: '#38BDF8', fontWeight: '900', fontSize: 14 }}
                        testID="enlouquecendo-turns-count"
                      >
                        {insaneTurns}/3
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      {[1, 2, 3].map((pip) => {
                        const filled = insaneTurns >= pip;
                        return (
                          <TouchableOpacity
                            key={pip}
                            onPress={() =>
                              updateActiveChar({ insaneTurns: insaneTurns === pip ? pip - 1 : pip })
                            }
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 13,
                              borderWidth: 1.5,
                              borderColor: '#38BDF8',
                              backgroundColor: filled ? '#38BDF8' : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            testID={`enlouquecendo-pip-${pip}`}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '900', color: filled ? '#000' : '#38BDF8' }}>
                              {pip}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      <TouchableOpacity
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: '#38BDF8',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() => updateActiveChar({ insaneTurns: Math.min(3, insaneTurns + 1) })}
                        testID="btn-enlouquecendo-inc"
                      >
                        <Text style={{ color: '#38BDF8', fontSize: 11, fontWeight: '800' }}>+1 Turno</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#38BDF8',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() => {
                          const dipEntry = activeChar.skills['Diplomacia'] || { degree: 0, bonus: 0 };
                          const dipItem = itemSkillBonuses.effectiveBonuses['Diplomacia'];
                          const dipPassive = mergePassiveSkillBonus(
                            dipEntry.bonus || 0,
                            passiveAbilityBonuses.skillBonuses['Diplomacia'] || 0
                          );
                          const dipBonus =
                            (dipEntry.degree || 0) +
                            dipPassive +
                            (dipItem?.bonus || 0) +
                            activeMaskTestBonus;
                          const dipAttr = passiveAbilityBonuses.skillAttributeOverrides?.['Diplomacia'] || 'PRE';
                          executeOrPromptPenaltyRoll({
                            title: `Diplomacia (Acalmar • DT ${calmDt})`,
                            attributeKey: dipAttr,
                            skillName: 'Diplomacia',
                            baseDice:
                              effectiveStats?.effectiveAttributes[dipAttr] ??
                              activeChar.attributes[dipAttr] + inventorySummary.attributeBonusesFromItems[dipAttr],
                            baseBonus: dipBonus,
                            baseLabel: `Diplomacia (Acalmar • DT ${calmDt})`,
                          });
                        }}
                        testID="btn-enlouquecendo-diplomacia"
                      >
                        <Text style={{ color: '#000', fontSize: 11, fontWeight: '800' }}>
                          Diplomacia (DT {calmDt})
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#10B981',
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                        onPress={() => {
                          const maxSan = effectiveStats?.effectiveSanMax ?? activeChar.sanMax;
                          updateVitalsWithUndo(
                            {
                              sanCurrent: Math.min(maxSan, Math.max(1, activeChar.sanCurrent)),
                              insaneTurns: 0,
                              insaneCalmCount: (activeChar.insaneCalmCount || 0) + 1,
                            },
                            'Acalmar (SAN)'
                          );
                        }}
                        testID="btn-enlouquecendo-calm"
                      >
                        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>
                          Acalmar (+1 SAN)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })()}

              {/* Seletor de Condições Ativas da Ficha */}
              <View
                style={{
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor:
                    (effectiveStats?.activeConditionsSummary.directIds.length || 0) > 0
                      ? 'rgba(239, 68, 68, 0.5)'
                      : colors.border,
                  backgroundColor: colors.surfaceElevated,
                  gap: 8,
                }}
                testID="active-conditions-section"
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                    Condições Ativas ({effectiveStats?.activeConditionsSummary.directIds.length || 0})
                  </Text>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: colors.primarySoft,
                      borderWidth: 1,
                      borderColor: colors.primary,
                      borderRadius: 7,
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                    }}
                    onPress={() => setConditionsModalVisible(true)}
                    testID="btn-open-conditions-modal"
                  >
                    <Ionicons name="medkit-outline" size={13} color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                      + Condições
                    </Text>
                  </TouchableOpacity>
                </View>

                {(effectiveStats?.activeConditionsSummary.directIds.length || 0) > 0 ? (
                  <>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {effectiveStats!.activeConditionsSummary.directIds.map((cId) => {
                        const def = getConditionDef(cId);
                        return (
                          <TouchableOpacity
                            key={cId}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 7,
                              borderWidth: 1,
                              borderColor: '#EF4444',
                              backgroundColor: 'rgba(239, 68, 68, 0.14)',
                            }}
                            onPress={() =>
                              updateActiveChar({
                                activeConditions: toggleOrEscalateCondition(
                                  activeChar.activeConditions,
                                  cId,
                                  'toggle'
                                ),
                              })
                            }
                            testID={`active-condition-chip-${cId}`}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#FCA5A5' : '#B91C1C' }}>
                              {def?.name || cId}
                            </Text>
                            <Ionicons name="close-circle" size={13} color="#EF4444" />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {effectiveStats!.activeConditionsSummary.summaryTags.length > 0 && (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary }}>
                        Efeitos: {effectiveStats!.activeConditionsSummary.summaryTags.join(' • ')}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    Nenhuma condição ativa no momento.
                  </Text>
                )}
              </View>
            </View>

            {/* Defesa, Proteção & Resistências (Da ficha oficial) */}
            <View style={styles.sectionCard}>
              <View style={[styles.cardHeaderRow, { marginBottom: 10, flexWrap: 'wrap', gap: 8 }]}>
                <Text style={[styles.sectionTitle, { flexShrink: 1 }]}>Defesa, Proteção & Resistências</Text>
                <TouchableOpacity
                  style={styles.defenseAssistantBtn}
                  onPress={() => setProtectionModalVisible(true)}
                  testID="btn-open-protection-assistant"
                >
                  <Ionicons name="shield-checkmark-outline" size={16} color="#38BDF8" />
                  <Text style={styles.defenseAssistantBtnText}>Assistente de Proteções</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.defenseCardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Bônus Equipamento</Text>
                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      onPress={() => {
                        const next = Math.max(-5, (activeChar.defenseEquip || 0) - 1);
                        updateActiveChar({
                          defenseEquip: next,
                          defenseBonus: next + (activeChar.defenseOther || 0),
                        });
                      }}
                    >
                      <Ionicons name="remove-circle-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                    <Text style={styles.defenseBonusNum}>+{activeChar.defenseEquip || 0}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        const next = Math.min(30, (activeChar.defenseEquip || 0) + 1);
                        updateActiveChar({
                          defenseEquip: next,
                          defenseBonus: next + (activeChar.defenseOther || 0),
                        });
                      }}
                    >
                      <Ionicons name="add-circle-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Bônus Outros</Text>
                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      onPress={() => {
                        const next = Math.max(-5, (activeChar.defenseOther || 0) - 1);
                        updateActiveChar({
                          defenseOther: next,
                          defenseBonus: (activeChar.defenseEquip || 0) + next,
                        });
                      }}
                    >
                      <Ionicons name="remove-circle-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                    <Text style={styles.defenseBonusNum}>+{activeChar.defenseOther || 0}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        const next = Math.min(30, (activeChar.defenseOther || 0) + 1);
                        updateActiveChar({
                          defenseOther: next,
                          defenseBonus: (activeChar.defenseEquip || 0) + next,
                        });
                      }}
                    >
                      <Ionicons name="add-circle-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.totalDefenseBadge}>
                  <Text style={styles.totalDefLabel}>DEFESA TOTAL</Text>
                  <Text style={styles.totalDefVal}>{totalDefense}</Text>
                  <Text style={styles.totalDefFormula}>
                    10 + AGI ({effectiveStats?.effectiveAttributes.AGI ?? activeChar.attributes.AGI}) + Equip ({effectiveStats?.effectiveDefenseEquip ?? (activeChar.defenseEquip || 0)}) + Outros ({activeChar.defenseOther || 0})
                    {inventorySummary.totalDefenseBonusFromItems > 0
                      ? ` + Itens (${inventorySummary.totalDefenseBonusFromItems})`
                      : ''}
                    {passiveAbilityBonuses.defenseOtherBonus > 0
                      ? ` + Poderes (${passiveAbilityBonuses.defenseOtherBonus})`
                      : ''}
                    {activeChar.performaticoRitmoContagianteActive &&
                    ((activeChar.trackId || '').toLowerCase().includes('performatico') ||
                      (trackObj?.name || '')
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .includes('performatico')) &&
                    (activeChar.nex ?? 5) >= 99
                      ? ' + Ritmo Contagiante (5)'
                      : ''}
                    {(effectiveStats?.weaponReactionBonuses.defenseBonus || 0) > 0
                      ? ` + Arma (${effectiveStats?.weaponReactionBonuses.defenseBonus})`
                      : ''}
                    {(effectiveStats?.conditionDefensePenalty || 0) !== 0
                      ? ` ${effectiveStats!.conditionDefensePenalty}`
                      : ''}
                    {effectiveStats?.activeConditionsSummary.defenseNotes.length
                      ? ` • ${effectiveStats.activeConditionsSummary.defenseNotes.join(', ')}`
                      : ''}
                  </Text>
                </View>
              </View>

              {/* Reações de Defesa de Ordem Paranormal */}
              <View
                style={{
                  flexDirection: 'row',
                  gap: 8,
                  marginTop: 10,
                  flexWrap: 'wrap',
                }}
              >
                {/* Esquiva */}
                <TouchableOpacity
                  style={{
                    flex: 1,
                    minWidth: 95,
                    backgroundColor: colors.surfaceElevated,
                    borderRadius: 8,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: '#38BDF8',
                    alignItems: 'center',
                  }}
                  testID="btn-reaction-esquiva"
                  onPress={() => {
                    const effectiveAgiVal =
                      effectiveStats?.effectiveAttributes.AGI ??
                      activeChar.attributes.AGI + inventorySummary.attributeBonusesFromItems.AGI;
                    const protPen = activeChar ? getProtectionDicePenalty(activeChar, 'AGI') : 0;
                    const effectiveAgi = protPen !== 0 ? effectiveAgiVal + protPen : effectiveAgiVal;
                    const preAppliedTags: string[] = [];
                    let label = 'Teste de Reflexos (Esquiva)';
                    if (protPen !== 0) {
                      label += ' [Penalidade de Proteção: -2d20]';
                      preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                    }
                    if (reflexosItemBonusInfo) {
                      label += ` [Item: +${reflexosItemBonusInfo.bonus} ${reflexosItemBonusInfo.sourceItemName}]`;
                    }
                    if (activeMaskTestBonus > 0) {
                      label += ' [Forma Suprema: +5]';
                    }
                    executeOrPromptPenaltyRoll({
                      title: 'Reflexos (Esquiva)',
                      attributeKey: 'AGI',
                      skillName: 'Reflexos',
                      baseDice: effectiveAgi,
                      baseBonus: reflexosBonus,
                      baseLabel: label,
                      preAppliedTags,
                    });
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#38BDF8', textTransform: 'uppercase' }}>
                    Esquiva
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text, marginVertical: 2 }}>
                    {esquivaTotal}
                  </Text>
                  <Text style={{ fontSize: 9, color: colors.textSecondary }}>
                    Defesa + Reflexos (+{reflexosBonus})
                  </Text>
                </TouchableOpacity>

                {/* Bloqueio */}
                <TouchableOpacity
                  style={{
                    flex: 1,
                    minWidth: 95,
                    backgroundColor: colors.surfaceElevated,
                    borderRadius: 8,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: '#F59E0B',
                    alignItems: 'center',
                  }}
                  testID="btn-reaction-bloqueio"
                  onPress={() => {
                    const effectiveVigVal =
                      effectiveStats?.effectiveAttributes.VIG ??
                      activeChar.attributes.VIG + inventorySummary.attributeBonusesFromItems.VIG;
                    const fortitudeTestBonus =
                      (fortitudeEntry.degree || 0) +
                      fortitudePassiveOrSaved +
                      (fortitudeItemBonusInfo?.bonus || 0) +
                      activeMaskTestBonus;
                    executeOrPromptPenaltyRoll({
                      title: 'Fortitude (Bloqueio / RD)',
                      attributeKey: 'VIG',
                      skillName: 'Fortitude',
                      baseDice: effectiveVigVal,
                      baseBonus: fortitudeTestBonus,
                      baseLabel: `Teste de Fortitude (Bloqueio • RD ${bloqueioRD})${
                        fortitudeItemBonusInfo
                          ? ` [Item: +${fortitudeItemBonusInfo.bonus} ${fortitudeItemBonusInfo.sourceItemName}]`
                          : ''
                      }${activeMaskTestBonus > 0 ? ' [Forma Suprema: +5]' : ''}`,
                    });
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#F59E0B', textTransform: 'uppercase' }}>
                    Bloqueio (RD)
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text, marginVertical: 2 }}>
                    RD {bloqueioRD}
                  </Text>
                  <Text style={{ fontSize: 9, color: colors.textSecondary }}>
                    Fortitude + Itens (+{bloqueioRD})
                  </Text>
                </TouchableOpacity>

                {/* Contra-ataque */}
                <TouchableOpacity
                  style={{
                    flex: 1,
                    minWidth: 95,
                    backgroundColor: colors.surfaceElevated,
                    borderRadius: 8,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: '#EF4444',
                    alignItems: 'center',
                  }}
                  testID="btn-reaction-contra-ataque"
                  onPress={() => {
                    const effectiveForVal =
                      effectiveStats?.effectiveAttributes.FOR ??
                      activeChar.attributes.FOR + inventorySummary.attributeBonusesFromItems.FOR;
                    const protPen = activeChar ? getProtectionDicePenalty(activeChar, 'FOR') : 0;
                    const effectiveFor = protPen !== 0 ? effectiveForVal + protPen : effectiveForVal;
                    const preAppliedTags: string[] = [];
                    let label = 'Teste de Luta (Contra-ataque)';
                    if (protPen !== 0) {
                      label += ' [Penalidade de Proteção: -2d20]';
                      preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                    }
                    if (lutaItemBonusInfo) {
                      label += ` [Item: +${lutaItemBonusInfo.bonus} ${lutaItemBonusInfo.sourceItemName}]`;
                    }
                    if (activeMaskTestBonus > 0) {
                      label += ' [Forma Suprema: +5]';
                    }
                    executeOrPromptPenaltyRoll({
                      title: 'Luta (Contra-ataque)',
                      attributeKey: 'FOR',
                      skillName: 'Luta',
                      baseDice: effectiveFor,
                      baseBonus: contraAtaqueBonus,
                      baseLabel: label,
                      preAppliedTags,
                    });
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#EF4444', textTransform: 'uppercase' }}>
                    Contra-ataque
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text, marginVertical: 2 }}>
                    +{contraAtaqueBonus}
                  </Text>
                  <Text style={{ fontSize: 9, color: colors.textSecondary }}>
                    Teste oposto de Luta
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Performático (Ensaio / Ritmo Contagiante +5 Defesa) e Repulsora (+5 Bloqueio) */}
              {(() => {
                const trackNorm = `${activeChar.trackId || ''} ${trackObj?.name || ''}`
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase();
                const isPerformatico = trackNorm.includes('performatico');
                const nexVal = activeChar.nex ?? 5;
                const ensaioMargin =
                  nexVal >= 99 ? 4 : nexVal >= 65 ? 3 : nexVal >= 40 ? 2 : 1;

                const hasRepulsoraWeapon =
                  (activeChar.attacks || []).some((atk) => {
                    const cw = atk.customWeaponId
                      ? customWeapons.find((w) => w.id === atk.customWeaponId)
                      : undefined;
                    const txt = `${atk.name || ''} ${atk.special || ''} ${(cw?.modifications || []).join(' ')}`.toLowerCase();
                    return txt.includes('repulsora');
                  }) ||
                  (activeChar.inventory || []).some(
                    (it) =>
                      it.equipped !== false &&
                      (it.quantity ?? 1) > 0 &&
                      `${it.name || ''} ${it.details || ''} ${(it.modifications || []).join(' ')}`
                        .toLowerCase()
                        .includes('repulsora')
                  );

                if ((!isPerformatico || nexVal < 10) && !hasRepulsoraWeapon) return null;

                return (
                  <View
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceElevated,
                      gap: 8,
                    }}
                    testID="sheet-defense-situational-toggles"
                  >
                    {isPerformatico && nexVal >= 10 && (
                      <View style={{ gap: 6 }} testID="sheet-performatico-card">
                        <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                          PERFORMÁTICO — TOGGLES DE COMBATE
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          <TouchableOpacity
                            style={[
                              styles.invMechBtn,
                              {
                                borderColor: activeChar.performaticoEnsaioActive
                                  ? colors.primary
                                  : colors.border,
                                backgroundColor: activeChar.performaticoEnsaioActive
                                  ? colors.primarySoft
                                  : colors.surface,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                              },
                            ]}
                            onPress={() =>
                              updateActiveChar({
                                performaticoEnsaioActive: !activeChar.performaticoEnsaioActive,
                              })
                            }
                            testID="btn-performatico-ensaio"
                          >
                            <Ionicons
                              name={
                                activeChar.performaticoEnsaioActive ? 'checkbox' : 'square-outline'
                              }
                              size={15}
                              color={
                                activeChar.performaticoEnsaioActive
                                  ? colors.primary
                                  : colors.textSecondary
                              }
                            />
                            <Text style={styles.invMechBtnText}>
                              Ensaio (+{ensaioMargin} margem)
                            </Text>
                          </TouchableOpacity>

                          {nexVal >= 99 && (
                            <TouchableOpacity
                              style={[
                                styles.invMechBtn,
                                {
                                  borderColor: activeChar.performaticoRitmoContagianteActive
                                    ? colors.primary
                                    : colors.border,
                                  backgroundColor: activeChar.performaticoRitmoContagianteActive
                                    ? colors.primarySoft
                                    : colors.surface,
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                },
                              ]}
                              onPress={() =>
                                updateActiveChar({
                                  performaticoRitmoContagianteActive:
                                    !activeChar.performaticoRitmoContagianteActive,
                                })
                              }
                              testID="btn-performatico-ritmo"
                            >
                              <Ionicons
                                name={
                                  activeChar.performaticoRitmoContagianteActive
                                    ? 'checkbox'
                                    : 'square-outline'
                                }
                                size={15}
                                color={
                                  activeChar.performaticoRitmoContagianteActive
                                    ? colors.primary
                                    : colors.textSecondary
                                }
                              />
                              <Text style={styles.invMechBtnText}>
                                Ritmo Contagiante (+5 Defesa)
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    )}

                    {hasRepulsoraWeapon && (
                      <TouchableOpacity
                        style={[
                          styles.invMechBtn,
                          {
                            alignSelf: 'flex-start',
                            borderColor: activeChar.repulsoraBlockActive
                              ? '#38BDF8'
                              : colors.border,
                            backgroundColor: activeChar.repulsoraBlockActive
                              ? 'rgba(56, 189, 248, 0.14)'
                              : colors.surface,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                          },
                        ]}
                        onPress={() =>
                          updateActiveChar({
                            repulsoraBlockActive: !activeChar.repulsoraBlockActive,
                          })
                        }
                        testID="btn-repulsora-block"
                      >
                        <Ionicons
                          name={activeChar.repulsoraBlockActive ? 'checkbox' : 'square-outline'}
                          size={15}
                          color={activeChar.repulsoraBlockActive ? '#38BDF8' : colors.textSecondary}
                        />
                        <Text style={styles.invMechBtnText}>
                          Repulsora — Bloqueio (+5 Defesa • 2 PE)
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()}

              <View style={[styles.row, { marginTop: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Proteção (Armadura / Colete / Escudo)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Proteção Leve (+5 Defesa)"
                    placeholderTextColor={colors.textMuted}
                    value={activeChar.protection || ''}
                    onChangeText={(v) => updateActiveChar({ protection: v })}
                  />
                </View>
              </View>

              <View style={[styles.row, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Resistências a Dano</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Balística 2, Corte 2, Sangue 5"
                    placeholderTextColor={colors.textMuted}
                    value={activeChar.resistances || ''}
                    onChangeText={(v) => updateActiveChar({ resistances: v })}
                  />
                  {Boolean(effectiveStats?.effectiveResistancesText) && (
                    <View
                      style={{
                        marginTop: 6,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor: colors.surfaceElevated,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                      testID="sheet-effective-resistances"
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textMuted }}>
                        RESISTÊNCIAS ATIVAS (TOTAL)
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 2 }}>
                        {effectiveStats?.effectiveResistancesText}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Alerta de Falta de Proficiência em Proteção */}
              {activeChar && getProtectionDicePenalty(activeChar, 'FOR') !== 0 && (
                <View
                  style={styles.protectionPenaltyWarningBox}
                  testID="sheet-protection-non-proficient-warning"
                >
                  <Ionicons name="warning" size={16} color="#EF4444" />
                  <Text style={styles.protectionPenaltyWarningText}>
                    ⚠️ Proteção sem Proficiência: -2d20 em testes de Força e Agilidade
                  </Text>
                </View>
              )}

              {Boolean(
                activeChar.protection &&
                  activeChar.protection.toLowerCase().includes('pesada')
              ) && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    padding: 8,
                    borderRadius: 6,
                    marginTop: 8,
                  }}
                >
                  <Ionicons name="warning-outline" size={14} color="#EF4444" />
                  <Text style={{ fontSize: 11, color: '#EF4444', fontWeight: '600', flex: 1 }}>
                    Penalidade de Carga: –5 em Acrobacia, Crime e Furtividade (Proteção Pesada).
                  </Text>
                </View>
              )}
            </View>

            {/* MASCARADOS & FORMA SUPREMA (ARQUIVOS SECRETOS #02) */}
            <View style={styles.maskCard} testID="mask-supreme-card">
              <View style={styles.cardHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Máscara & Forma Suprema (Mascarados)</Text>
                  <Text style={styles.subHeading}>
                    AS#02 p. 96-97 • -6 SAN ativar (+20 PV, +10 PE, +10 Def, +5 Testes/DT, +2d Dano)
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.maskToggleBtn,
                    activeChar.maskConfig?.enabled && styles.maskToggleBtnActive,
                  ]}
                  onPress={handleToggleMaskSupport}
                  testID="btn-toggle-mask-enabled"
                >
                  <Text
                    style={[
                      styles.maskToggleBtnText,
                      activeChar.maskConfig?.enabled && styles.maskToggleBtnTextActive,
                    ]}
                  >
                    {activeChar.maskConfig?.enabled ? 'Habilitada' : 'Habilitar'}
                  </Text>
                </TouchableOpacity>
              </View>

              {activeChar.maskConfig?.enabled ? (
                <View style={{ gap: 10 }}>
                  <View style={styles.maskPillRow}>
                    <TouchableOpacity
                      style={[
                        styles.maskOptionPill,
                        activeChar.maskConfig?.grantBonusTests !== false && styles.maskOptionPillActive,
                      ]}
                      onPress={() => handleToggleMaskOption('grantBonusTests')}
                      testID="mask-toggle-tests"
                    >
                      <Text style={styles.maskOptionPillText}>+5 em Testes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.maskOptionPill,
                        activeChar.maskConfig?.grantBonusDt !== false && styles.maskOptionPillActive,
                      ]}
                      onPress={() => handleToggleMaskOption('grantBonusDt')}
                      testID="mask-toggle-dt"
                    >
                      <Text style={styles.maskOptionPillText}>+5 DT Rituais</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.maskOptionPill,
                        activeChar.maskConfig?.grantBonusDiceDamage !== false && styles.maskOptionPillActive,
                      ]}
                      onPress={() => handleToggleMaskOption('grantBonusDiceDamage')}
                      testID="mask-toggle-damage"
                    >
                      <Text style={styles.maskOptionPillText}>+2d Dano (Arma/Ritual)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.maskOptionPill,
                        Boolean(activeChar.maskConfig?.freeAdvancedRituals) && styles.maskOptionPillActive,
                      ]}
                      onPress={() => handleToggleMaskOption('freeAdvancedRituals')}
                      testID="mask-toggle-free-rituals"
                    >
                      <Text style={styles.maskOptionPillText}>Discente/Verdadeiro Livre</Text>
                    </TouchableOpacity>
                  </View>

                  {!activeChar.maskConfig?.isActive ? (
                    <TouchableOpacity
                      style={styles.maskActivateBtn}
                      onPress={handleActivateSupremeMask}
                      testID="btn-mask-activate"
                    >
                      <Ionicons name="flash" size={16} color="#FFF" />
                      <Text style={styles.maskActivateBtnText}>
                        Vestir Máscara (-6 SAN • +20 PV • +10 PE • +10 Def)
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.maskActiveActionsRow}>
                      <TouchableOpacity
                        style={styles.maskRoundBtn}
                        onPress={handleMaskRoundUpkeep}
                        testID="btn-mask-round"
                      >
                        <Ionicons name="time-outline" size={15} color={colors.elements.Conhecimento.text} />
                        <Text style={styles.maskRoundBtnText}>
                          Rodada {activeChar.maskConfig?.activeRounds || 1} (+1 / -2 SAN)
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.maskDeactivateBtn}
                        onPress={handleDeactivateSupremeMask}
                        testID="btn-mask-deactivate"
                      >
                        <Ionicons name="close-circle-outline" size={15} color="#FFF" />
                        <Text style={styles.maskDeactivateBtnText}>Desativar Máscara</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : null}
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* ABA 2: ATAQUES & ARMAS (A Tabela ATAQUES da Ficha)           */}
        {/* ============================================================ */}
        {activeTab === 'ataques' && (
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Tabela de Ataques & Armas</Text>
                <Text style={styles.subHeading}>
                  Role testes de ataque, dano normal e dano crítico com 1 toque.
                </Text>
              </View>
            </View>

            {/* Botoes de Adicionar Ataque */}
            <View style={styles.addAttackButtonsRow}>
              <TouchableOpacity
                style={styles.addAtkBtnPrimary}
                onPress={() => {
                  setPickerSearch('');
                  setPickerModalType('add_weapon_armaria');
                }}
              >
                <Ionicons name="construct" size={15} color="#FFF" />
                <Text style={styles.addAtkBtnText}>Vincular da Armaria</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addAtkBtnSecondary}
                onPress={() => {
                  setPickerSearch('');
                  setPickerModalType('add_weapon_compendium');
                }}
              >
                <Ionicons name="book-outline" size={15} color="#FFF" />
                <Text style={styles.addAtkBtnText}>Do Compêndio</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addAtkBtnGhost}
                onPress={openNewAttackModal}
                testID="btn-add-weapon-new"
              >
                <Ionicons name="add" size={15} color={colors.text} />
                <Text style={styles.addAtkBtnGhostText}>Nova Arma</Text>
              </TouchableOpacity>
            </View>

            {(activeChar.attacks || []).some((a) => {
              const cw = a.customWeaponId
                ? customWeapons.find((w) => w.id === a.customWeaponId)
                : undefined;
              return attackUsesAmmo(a, cw);
            }) && (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  alignSelf: 'flex-start',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceElevated,
                  marginBottom: 10,
                }}
                onPress={() => {
                  const nextMap: Record<string, SceneAmmoTracker> = {};
                  for (const atkItem of activeChar.attacks || []) {
                    const cw = atkItem.customWeaponId
                      ? customWeapons.find((w) => w.id === atkItem.customWeaponId)
                      : undefined;
                    if (!attackUsesAmmo(atkItem, cw)) continue;
                    const cur = getAttackAmmoTracker(atkItem);
                    nextMap[atkItem.id] = {
                      ...cur,
                      sceneLoaded: false,
                      shotsUsed: 0,
                    };
                  }
                  updateActiveChar({ sceneAmmoByAttackId: nextMap });
                }}
                testID="btn-reset-scene-ammo"
              >
                <Ionicons name="refresh-outline" size={14} color={colors.primary} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                  Nova Cena (Resetar Munição)
                </Text>
              </TouchableOpacity>
            )}

            {isLaminaMalditaActive && (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 8,
                  marginBottom: 10,
                  borderWidth: 1,
                  borderColor: effectiveLaminaOcultismo ? '#A855F7' : colors.border,
                  backgroundColor: effectiveLaminaOcultismo
                    ? 'rgba(168, 85, 247, 0.14)'
                    : colors.surfaceElevated,
                }}
                onPress={() => setUseLaminaOcultismo((prev) => !prev)}
                testID="btn-toggle-lamina-ocultismo"
              >
                <Ionicons
                  name={effectiveLaminaOcultismo ? 'checkbox' : 'square-outline'}
                  size={17}
                  color={effectiveLaminaOcultismo ? '#A855F7' : colors.textSecondary}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: effectiveLaminaOcultismo
                      ? isDark
                        ? '#C084FC'
                        : '#7E22CE'
                      : colors.text,
                    flex: 1,
                  }}
                >
                  Lâmina Maldita — Usar Ocultismo ({effectiveLaminaOcultismo ? 'Ativo' : 'Desativado'})
                </Text>
              </TouchableOpacity>
            )}

            {(!activeChar.attacks || activeChar.attacks.length === 0) ? (
              <View style={styles.emptyAttackBox}>
                <Ionicons name="flash-outline" size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Nenhum ataque cadastrado</Text>
                <Text style={styles.emptySub}>
                  Toque em "Vincular da Armaria" para escolher uma arma criada/modificada, ou "Do Compêndio" para adicionar uma arma oficial.
                </Text>
              </View>
            ) : (
              activeChar.attacks.map((atk) => {
                const linkedWeapon = atk.customWeaponId
                  ? customWeapons.find((w) => w.id === atk.customWeaponId)
                  : undefined;
                const linkedInvItem = (activeChar.inventory || []).find(
                  (it) =>
                    !it.isAmmoForWeaponId &&
                    (it.linkedAttackId === atk.id ||
                      (atk.customWeaponId && it.customWeaponId === atk.customWeaponId))
                );
                const resolvedWeaponCat = linkedWeapon
                  ? linkedWeapon.finalCategory ||
                    calculateWeaponStats(
                      {
                        damage: linkedWeapon.baseDamage,
                        critical: linkedWeapon.baseCritical,
                        range: linkedWeapon.baseRange,
                        spaces: linkedWeapon.baseSpaces,
                        category: linkedWeapon.baseCategory,
                        damageType: linkedWeapon.baseDamageType,
                        element: linkedWeapon.element,
                        weaponType: linkedWeapon.weaponType,
                        ammoType: linkedWeapon.ammoType,
                        baseWeaponName: linkedWeapon.baseWeaponName,
                      },
                      linkedWeapon.modifications || [],
                      linkedWeapon.customModifications || []
                    ).finalCategory
                  : undefined;
                const attackCategory = linkedInvItem
                  ? resolveEffectiveItemCategoryAndLoad(linkedInvItem, activeChar, getEntityById)
                      .effectiveCategory
                  : resolvedWeaponCat;
                const rawDmgForSplit = linkedWeapon?.baseDamage || atk.damage || '';
                const versatileParts = rawDmgForSplit.includes('/')
                  ? rawDmgForSplit
                      .split('/')
                      .map((p) => p.trim())
                      .filter(Boolean)
                  : [];
                const activeVersatileMode: 0 | 1 = versatileModes[atk.id] === 1 ? 1 : 0;
                const isDoubleBarrel =
                  (atk.name || '').toLowerCase().includes('cano duplo') ||
                  (atk.name || '').toLowerCase().includes('espingarda');
                const selectedBasePart =
                  versatileParts.length >= 2
                    ? versatileParts[activeVersatileMode] || versatileParts[0]
                    : atk.damage;
                const resolvedAttack = resolveAttackForActiveChar(atk);
                const effectiveDamageText = resolvedAttack
                  ? resolvedAttack.displayDamage
                  : selectedBasePart;
                const effectiveCritText = resolvedAttack ? resolvedAttack.formattedCritical : atk.critical;
                const passiveBadgeComponents = (resolvedAttack?.breakdown || []).filter(
                  (b) => b.source !== 'Base da Arma'
                );

                const openAttackPreview = () =>
                  openRecordPreview({
                    target: {
                      kind: 'character_attack',
                      attack: atk,
                      customWeapon: linkedWeapon,
                      character: activeChar,
                      resolvedDamage: resolvedAttack,
                    },
                  });
                return (
                  <TouchableOpacity
                    key={atk.id}
                    style={styles.attackCard}
                    activeOpacity={0.92}
                    onLongPress={openAttackPreview}
                    delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                    testID={`sheet-attack-${atk.id}`}
                  >
                    <View style={styles.attackCardHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={styles.attackCardName}>{atk.name}</Text>
                          {attackCategory ? (
                            <View
                              style={styles.attackCategoryBadge}
                              testID={`attack-category-badge-${atk.id}`}
                            >
                              <Text style={styles.attackCategoryBadgeText}>
                                Cat. {attackCategory}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.attackCardSub} testID={`sheet-attack-test-${atk.id}`}>
                          Teste:{' '}
                          {effectiveStats
                            ? resolveAttackTestMeta(activeChar, atk, effectiveStats, {
                                useLaminaOcultismo: effectiveLaminaOcultismo,
                              }).displayLabel
                            : atk.test}{' '}
                          • Alcance: {atk.range}
                        </Text>
                        {(() => {
                          const wInfo = getAttackWeaponInfo(atk);
                          const profCheck = characterProficiencies
                            ? checkWeaponProficiency(wInfo, characterProficiencies)
                            : { isProficient: true };
                          if (!profCheck.isProficient) {
                            return (
                              <View
                                style={styles.nonProficientBadge}
                                testID={`sheet-attack-non-proficient-${atk.id}`}
                              >
                                <Ionicons name="warning" size={12} color="#EF4444" />
                                <Text style={styles.nonProficientBadgeText}>
                                  ⚠️ Não Proficiente (-2d20)
                                </Text>
                              </View>
                            );
                          }
                          return null;
                        })()}
                        {passiveBadgeComponents.length > 0 ? (
                          <View
                            style={styles.attackBadgesRow}
                            testID={`sheet-attack-badges-${atk.id}`}
                          >
                            {passiveBadgeComponents.map((comp, bIdx) => (
                              <View key={`${comp.source}_${bIdx}`} style={styles.attackModBadge}>
                                <Text style={styles.attackModBadgeText}>
                                  {comp.source} ({comp.expression})
                                </Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openEditAttackModal(atk);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          testID={`sheet-attack-edit-${atk.id}`}
                          accessibilityLabel={`Editar arma ${atk.name}`}
                        >
                          <Ionicons name="pencil-outline" size={18} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openAttackPreview();
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          testID={`sheet-attack-info-${atk.id}`}
                        >
                          <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setDeleteAttackChoice(atk)}
                          testID={`sheet-attack-delete-${atk.id}`}
                          accessibilityLabel={`Remover arma ${atk.name}`}
                        >
                          <Ionicons name="trash-outline" size={18} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {versatileParts.length >= 2 && (
                      <View
                        style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}
                        testID={`sheet-attack-versatile-${atk.id}`}
                      >
                        {([0, 1] as const).map((mIdx) => {
                          const isModeActive = activeVersatileMode === mIdx;
                          const mLabel =
                            mIdx === 0
                              ? isDoubleBarrel
                                ? `1 Cano (${versatileParts[0]})`
                                : `1 Mão (${versatileParts[0]})`
                              : isDoubleBarrel
                              ? `Ambos os Canos (${versatileParts[1]})`
                              : `2 Mãos (${versatileParts[1]})`;
                          return (
                            <TouchableOpacity
                              key={mIdx}
                              style={[
                                styles.invMechBtn,
                                {
                                  borderColor: isModeActive ? colors.primary : colors.border,
                                  backgroundColor: isModeActive
                                    ? colors.primarySoft
                                    : colors.surfaceElevated,
                                  paddingHorizontal: 10,
                                  paddingVertical: 5,
                                },
                              ]}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                setVersatileModes((prev) => ({
                                  ...prev,
                                  [atk.id]: mIdx,
                                }));
                              }}
                              testID={`sheet-attack-versatile-${atk.id}-${mIdx}`}
                            >
                              <Text
                                style={[
                                  styles.invMechBtnText,
                                  {
                                    color: isModeActive ? colors.primary : colors.textSecondary,
                                    fontWeight: isModeActive ? '800' : '600',
                                  },
                                ]}
                              >
                                {mLabel}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}

                    <View style={styles.attackStatsRow}>
                      <View style={styles.statPill}>
                        <Text style={styles.statLabel}>DANO</Text>
                        <Text
                          style={styles.statValue}
                          testID={`sheet-attack-effective-damage-${atk.id}`}
                        >
                          {effectiveDamageText}
                        </Text>
                        {effectiveDamageText !== selectedBasePart ? (
                          <Text
                            style={styles.statBaseSub}
                            testID={`sheet-attack-base-damage-${atk.id}`}
                          >
                            Base: {selectedBasePart}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.statPill}>
                        <Text style={styles.statLabel}>CRÍTICO</Text>
                        <Text style={styles.statValue}>{effectiveCritText}</Text>
                      </View>
                      <View style={styles.statPill}>
                        <Text style={styles.statLabel}>ALCANCE</Text>
                        <Text style={styles.statValue}>{atk.range}</Text>
                      </View>
                    </View>

                    {atk.special ? (
                      <Text style={styles.attackSpecialText}>
                        Especial: {atk.special}
                      </Text>
                    ) : null}

                    {attackUsesAmmo(atk, linkedWeapon) && (() => {
                      const ammoTracker = getAttackAmmoTracker(atk);
                      const updateAmmo = (patchTracker: Partial<SceneAmmoTracker>) => {
                        updateActiveChar({
                          sceneAmmoByAttackId: {
                            ...(activeChar.sceneAmmoByAttackId || {}),
                            [atk.id]: {
                              ...ammoTracker,
                              ...patchTracker,
                            },
                          },
                        });
                      };
                      return (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 8,
                            marginBottom: 8,
                            padding: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: ammoTracker.sceneLoaded ? '#10B981' : colors.border,
                            backgroundColor: ammoTracker.sceneLoaded
                              ? 'rgba(16, 185, 129, 0.1)'
                              : colors.surfaceElevated,
                          }}
                          testID={`sheet-attack-ammo-${atk.id}`}
                        >
                          <TouchableOpacity
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                            onPress={(e) => {
                              e.stopPropagation?.();
                              updateAmmo({ sceneLoaded: !ammoTracker.sceneLoaded });
                            }}
                          >
                            <Ionicons
                              name={ammoTracker.sceneLoaded ? 'checkmark-circle' : 'ellipse-outline'}
                              size={15}
                              color={ammoTracker.sceneLoaded ? '#10B981' : '#F59E0B'}
                            />
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: ammoTracker.sceneLoaded ? '#10B981' : '#F59E0B',
                              }}
                            >
                              {ammoTracker.sceneLoaded ? 'Cena Carregada ✓' : 'Carregar Cena'}
                            </Text>
                          </TouchableOpacity>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <TouchableOpacity
                              style={styles.tempMiniBtn}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                updateAmmo({
                                  packsRemaining: Math.max(0, ammoTracker.packsRemaining - 1),
                                });
                              }}
                            >
                              <Text style={styles.tempMiniBtnText}>-</Text>
                            </TouchableOpacity>
                            <Text
                              style={{ fontSize: 11, fontWeight: '800', color: colors.text }}
                              testID={`sheet-attack-ammo-count-${atk.id}`}
                            >
                              {ammoTracker.packsRemaining} pac.
                            </Text>
                            <TouchableOpacity
                              style={styles.tempMiniBtn}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                updateAmmo({
                                  packsRemaining: ammoTracker.packsRemaining + 1,
                                });
                              }}
                            >
                              <Text style={styles.tempMiniBtnText}>+</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={{
                                backgroundColor:
                                  ammoTracker.packsRemaining > 0 ? colors.primary : colors.border,
                                borderRadius: 6,
                                paddingHorizontal: 8,
                                paddingVertical: 4,
                              }}
                              disabled={ammoTracker.packsRemaining <= 0}
                              onPress={(e) => {
                                e.stopPropagation?.();
                                if (ammoTracker.packsRemaining <= 0) return;
                                updateAmmo({
                                  packsRemaining: ammoTracker.packsRemaining - 1,
                                  sceneLoaded: true,
                                });
                              }}
                              testID={`btn-ammo-use-scene-${atk.id}`}
                            >
                              <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '800' }}>
                                Usar 1 Pacote (Cena)
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })()}

                    <TouchableOpacity
                      style={styles.prepareAttackBtn}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        setPrepModalAttack(atk);
                      }}
                      testID={`sheet-attack-prepare-${atk.id}`}
                      accessibilityLabel={`Preparar golpe tático com ${atk.name}`}
                    >
                      <Ionicons name="options-outline" size={15} color="#A855F7" />
                      <Text style={styles.prepareAttackBtnText}>Preparar Golpe Tático</Text>
                    </TouchableOpacity>

                    {/* Rolagens do Ataque */}
                    <View style={styles.attackRollsRow}>
                      <TouchableOpacity
                        style={styles.rollAttackBtn}
                        onPress={() => handleRollAttackTest(atk, resolvedAttack)}
                        testID={`sheet-attack-roll-test-${atk.id}`}
                      >
                        <Ionicons name="dice" size={15} color="#FFF" />
                        <Text style={styles.rollAttackBtnText}>Testar Ataque</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rollDamageBtn}
                        onPress={() =>
                          handleRollAttackDamage(atk, false, undefined, false, resolvedAttack)
                        }
                        testID={`sheet-attack-roll-damage-${atk.id}`}
                      >
                        <Ionicons name="flash-outline" size={14} color="#FFF" />
                        <Text style={styles.rollDamageBtnText}>
                          Dano ({effectiveDamageText})
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rollCritBtn}
                        onPress={() =>
                          handleRollAttackDamage(atk, true, undefined, false, resolvedAttack)
                        }
                        testID={`sheet-attack-roll-crit-${atk.id}`}
                      >
                        <Ionicons name="flame" size={14} color="#FFF" />
                        <Text style={styles.rollCritBtnText}>
                          Crítico ({effectiveCritText})
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rollCritMaxBtn}
                        onPress={() =>
                          handleRollAttackDamage(atk, true, undefined, true, resolvedAttack)
                        }
                        testID={`sheet-attack-roll-crit-max-${atk.id}`}
                      >
                        <Ionicons name="flash" size={14} color="#FDE047" />
                        <Text style={styles.rollCritMaxBtnText}>Crítico Máx</Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        {/* ============================================================ */}
        {/* ABA 3: PERÍCIAS (28 Perícias Oficiais)                       */}
        {/* ============================================================ */}
        {activeTab === 'pericias' && (
          <View style={styles.sectionCard}>
            <View>
              <Text style={styles.sectionTitle}>Perícias de Ordem Paranormal</Text>
              <Text style={styles.subHeading}>
                Toque no grau de treino (+0, +5, +10, +15) e ajuste bônus de equipamentos (+/-). Segure na perícia para ver detalhes.
              </Text>
            </View>

            {/* Ação rápida: Perito (Especialista) */}
            {(() => {
              const isEsp =
                (activeChar.classId || '').toLowerCase().includes('especialista') ||
                (classObj?.name || '').toLowerCase().includes('especialista') ||
                (activeChar.abilities || []).some((ab) => /perito/i.test(ab.name));
              if (!isEsp) return null;

              const nexVal = activeChar.nex ?? 5;
              const peritoDie =
                nexVal >= 85 ? '1d12' : nexVal >= 55 ? '1d10' : nexVal >= 25 ? '1d8' : '1d6';
              const baseCost =
                nexVal >= 85 ? 5 : nexVal >= 55 ? 4 : nexVal >= 25 ? 3 : 2;
              const hasExEspertoDiscount =
                (activeChar.abilities || []).some((ab) =>
                  /esperto|reduz o custo de perito/i.test(`${ab.name} ${ab.description || ''}`)
                ) || /esperto|reduz o custo de perito/i.test(activeChar.notes || '');
              const peCost = Math.max(1, baseCost - (hasExEspertoDiscount ? 1 : 0));
              const effortLabel = activeChar.useDeterminationPoints ? 'PD' : 'PE';

              return (
                <TouchableOpacity
                  style={[
                    styles.invMechBtn,
                    {
                      alignSelf: 'flex-start',
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      marginBottom: 4,
                    },
                  ]}
                  onPress={async () => {
                    const spendPatch = spendPeWithTempFirst(peCost);
                    await updateActiveChar(spendPatch);
                    rollFormula(
                      peritoDie,
                      `Perito (+${peritoDie}) • -${peCost} ${effortLabel}`
                    );
                  }}
                  testID="btn-use-perito"
                >
                  <Ionicons name="sparkles" size={14} color={colors.primary} />
                  <Text style={[styles.invMechBtnText, { color: colors.primary, fontWeight: '800' }]}>
                    Perito +{peritoDie} ({peCost} {effortLabel})
                  </Text>
                </TouchableOpacity>
              );
            })()}

            {/* Ação rápida: Origens com Troca de Perícia */}
            {originSkillSwapConfig && (() => {
              const effortLabel = activeChar.useDeterminationPoints ? 'PD' : 'PE';
              const targetSkillDef = OFFICIAL_SKILLS_LIST.find(
                (s) => s.name === originSkillSwapConfig.targetSkill
              );
              const targetEntry = activeChar.skills[originSkillSwapConfig.targetSkill] || {
                degree: 0,
                bonus: 0,
              };
              const targetDegree = targetEntry.degree || 0;
              const targetBonus = mergePassiveSkillBonus(
                targetEntry.bonus || 0,
                passiveAbilityBonuses.skillBonuses[originSkillSwapConfig.targetSkill] || 0
              );
              const targetItemBonus =
                itemSkillBonuses.effectiveBonuses[originSkillSwapConfig.targetSkill]?.bonus || 0;
              const targetItemPenalty =
                itemSkillBonuses.skillPenalties?.[originSkillSwapConfig.targetSkill]?.penalty || 0;
              const targetMaskBonus =
                activeChar.maskConfig?.enabled &&
                activeChar.maskConfig?.isActive &&
                activeChar.maskConfig?.grantBonusTests !== false
                  ? 5
                  : 0;
              const targetTotalBonus =
                targetDegree + targetBonus + targetItemBonus + targetItemPenalty + targetMaskBonus;
              const targetAttrKey =
                passiveAbilityBonuses.skillAttributeOverrides?.[
                  originSkillSwapConfig.targetSkill
                ] ||
                targetSkillDef?.attr ||
                'INT';
              const targetAttrVal =
                effectiveStats?.effectiveAttributes[targetAttrKey] ??
                activeChar.attributes[targetAttrKey] +
                  (inventorySummary.attributeBonusesFromItems[targetAttrKey] || 0);

              return (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                    padding: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: originSkillSwapActive ? colors.primary : colors.border,
                    backgroundColor: originSkillSwapActive
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                  }}
                  testID="sheet-origin-skill-swap-card"
                >
                  <TouchableOpacity
                    style={[
                      styles.invMechBtn,
                      {
                        flex: 1,
                        borderColor: originSkillSwapActive ? colors.primary : colors.border,
                        backgroundColor: originSkillSwapActive
                          ? colors.primarySoft
                          : colors.surface,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                      },
                    ]}
                    onPress={() => setOriginSkillSwapActive((prev) => !prev)}
                    testID="btn-origin-skill-swap-toggle"
                  >
                    <Ionicons
                      name={originSkillSwapActive ? 'swap-horizontal' : 'swap-horizontal-outline'}
                      size={15}
                      color={originSkillSwapActive ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.invMechBtnText,
                        {
                          color: originSkillSwapActive ? colors.primary : colors.text,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {originSkillSwapConfig.label}
                      {originSkillSwapActive ? ' (Ativo)' : ''}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.invMechBtn,
                      {
                        borderColor: colors.primary,
                        backgroundColor: colors.primary,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                      },
                    ]}
                    onPress={() => {
                      const peCost = originSkillSwapConfig.peCost;
                      const protPen = activeChar
                        ? getProtectionDicePenalty(activeChar, targetAttrKey)
                        : 0;
                      const effectiveDice =
                        protPen !== 0 ? targetAttrVal + protPen : targetAttrVal;
                      const rollLabel = `${originSkillSwapConfig.targetSkill} (${effectiveDice}d20${
                        targetTotalBonus >= 0 ? `+${targetTotalBonus}` : targetTotalBonus
                      })${peCost > 0 ? ` • -${peCost} ${effortLabel}` : ''}`;
                      executeOrPromptPenaltyRoll({
                        title: originSkillSwapConfig.label,
                        attributeKey: targetAttrKey,
                        skillName: originSkillSwapConfig.targetSkill,
                        baseDice: effectiveDice,
                        baseBonus: targetTotalBonus,
                        baseLabel: rollLabel,
                        onBeforeExecute:
                          peCost > 0
                            ? async () => {
                                await updateActiveChar(spendPeWithTempFirst(peCost));
                              }
                            : undefined,
                        onAfterExecute: () => setOriginSkillSwapActive(false),
                      });
                    }}
                    testID="btn-origin-skill-swap-roll"
                  >
                    <Ionicons name="dice" size={14} color="#FFF" />
                    <Text style={[styles.invMechBtnText, { color: '#FFF', fontWeight: '800' }]}>
                      Rolar {originSkillSwapConfig.targetSkill}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })()}

            {OFFICIAL_SKILLS_LIST.map((sk) => {
              const entry = activeChar.skills[sk.name] || { degree: 0, bonus: 0 };
              const degree = entry.degree || 0;
              const bonus = mergePassiveSkillBonus(
                entry.bonus || 0,
                passiveAbilityBonuses.skillBonuses[sk.name] || 0
              );
              const itemBonusInfo = itemSkillBonuses.effectiveBonuses[sk.name];
              const itemBonus = itemBonusInfo ? itemBonusInfo.bonus : 0;
              const itemPenaltyInfo = itemSkillBonuses.skillPenalties?.[sk.name];
              const itemPenalty = itemPenaltyInfo ? itemPenaltyInfo.penalty : 0;
              const maskTestBonus =
                activeChar.maskConfig?.enabled &&
                activeChar.maskConfig?.isActive &&
                activeChar.maskConfig?.grantBonusTests !== false
                  ? 5
                  : 0;
              const totalBonus = degree + bonus + itemBonus + itemPenalty + maskTestBonus;
              const effectiveAttrKey =
                passiveAbilityBonuses.skillAttributeOverrides?.[sk.name] || sk.attr;
              const attrVal =
                effectiveStats?.effectiveAttributes[effectiveAttrKey] ??
                activeChar.attributes[effectiveAttrKey] +
                  (inventorySummary.attributeBonusesFromItems[effectiveAttrKey] || 0);

              const protPen = activeChar ? getProtectionDicePenalty(activeChar, effectiveAttrKey) : 0;
              const hasExperimentoDiplomaciaPen =
                sk.name === 'Diplomacia' && Boolean(effectiveStats?.passiveBonuses.hasExperimento);
              const rawDiceCount = attrVal + protPen - (hasExperimentoDiplomaciaPen ? 1 : 0);
              const effectiveAttrDice =
                protPen !== 0 || hasExperimentoDiplomaciaPen ? Math.max(-5, rawDiceCount) : attrVal;

              return (
                <TouchableOpacity
                  key={sk.name}
                  style={styles.skillOfficialRow}
                  activeOpacity={0.85}
                  onLongPress={() => openSkillPreview(sk)}
                  delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                  testID={`char-skill-row-${sk.name}`}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Text style={styles.skillOfficialName}>
                        {sk.name}
                        {sk.trainedOnly ? '*' : ''}
                        {sk.armorPenalty ? '+' : ''}
                        <Text style={styles.skillAttr}> ({effectiveAttrKey})</Text>
                      </Text>
                      <TouchableOpacity
                        onPress={() => openSkillPreview(sk)}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`sheet-skill-info-${sk.name}`}
                      >
                        <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                    {itemBonusInfo ? (
                      <View style={styles.itemSkillBonusBadge} testID={`sheet-skill-item-bonus-${sk.name}`}>
                        <Text style={styles.itemSkillBonusBadgeText}>
                          +{itemBonusInfo.bonus} (
                          {itemBonusInfo.itemType === 'vestimenta'
                            ? 'Vestimenta'
                            : itemBonusInfo.itemType === 'protecao'
                            ? 'Proteção'
                            : itemBonusInfo.itemType === 'geral'
                            ? 'Item'
                            : 'Utensílio'}
                          : {itemBonusInfo.sourceItemName})
                        </Text>
                      </View>
                    ) : null}
                    {itemPenaltyInfo ? (
                      <View
                        style={[
                          styles.itemSkillBonusBadge,
                          { borderColor: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.12)' },
                        ]}
                        testID={`sheet-skill-item-penalty-${sk.name}`}
                      >
                        <Text style={[styles.itemSkillBonusBadgeText, { color: isDark ? '#FCA5A5' : '#B91C1C' }]}>
                          {itemPenaltyInfo.penalty} ({itemPenaltyInfo.sourceItemName})
                        </Text>
                      </View>
                    ) : null}
                    {sk.name === 'Profissão' ? (
                      <TextInput
                        style={styles.skillCustomInput}
                        placeholder="Ex: Jornalista, TI, Militar"
                        placeholderTextColor={colors.textMuted}
                        value={entry.customName || ''}
                        onChangeText={(v) =>
                          updateActiveChar({
                            skills: {
                              ...activeChar.skills,
                              [sk.name]: { ...entry, customName: v },
                            },
                          })
                        }
                      />
                    ) : null}
                  </View>

                  {/* Grau de treino */}
                  <TouchableOpacity
                    style={[
                      styles.degreeBadge,
                      degree > 0 && {
                        borderColor: colors.primary,
                        backgroundColor: colors.primarySoft,
                      },
                    ]}
                    onPress={() => cycleSkillDegree(sk.name)}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    accessibilityLabel={`Grau de treino de ${sk.name}: +${degree}`}
                  >
                    <Text style={styles.degreeText}>+{degree}</Text>
                  </TouchableOpacity>

                  {/* Outros bônus (+/-) */}
                  <View style={styles.skillOtherBonusStepper}>
                    <TouchableOpacity
                      onPress={() => updateSkillOtherBonus(sk.name, -1)}
                      hitSlop={{ top: 12, bottom: 12, left: 10, right: 6 }}
                      style={{ padding: 4 }}
                      accessibilityLabel="Diminuir bônus"
                    >
                      <Ionicons name="remove-circle-outline" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                    <Text style={styles.skillOtherBonusText}>
                      {bonus >= 0 ? `+${bonus}` : bonus}
                    </Text>
                    <TouchableOpacity
                      onPress={() => updateSkillOtherBonus(sk.name, 1)}
                      hitSlop={{ top: 12, bottom: 12, left: 6, right: 10 }}
                      style={{ padding: 4 }}
                      accessibilityLabel="Aumentar bônus"
                    >
                      <Ionicons name="add-circle-outline" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* Botão de rolagem */}
                  {(() => {
                    const diceDesc =
                      effectiveAttrDice <= 0
                        ? `${2 + Math.abs(effectiveAttrDice)}d20 (menor)`
                        : `${effectiveAttrDice}d20`;
                    const displayBadge =
                      totalBonus !== 0 || itemPenalty !== 0
                        ? `${diceDesc}${totalBonus >= 0 ? `+${totalBonus}` : totalBonus}`
                        : diceDesc;

                    const rollSkillDice =
                      (protPen !== 0 ? attrVal + protPen : attrVal) -
                      (hasExperimentoDiplomaciaPen ? 1 : 0);
                    const preAppliedTags: string[] = [];
                    let rollLabel = `${sk.name} (${displayBadge})`;
                    if (itemBonusInfo) {
                      rollLabel += ` [Item: +${itemBonusInfo.bonus} ${itemBonusInfo.sourceItemName}]`;
                    }
                    if (itemPenaltyInfo) {
                      rollLabel += ` [${itemPenaltyInfo.sourceItemName}: ${itemPenaltyInfo.penalty}]`;
                    }
                    if (maskTestBonus > 0) {
                      rollLabel += ` [Forma Suprema: +5]`;
                    }
                    if (protPen !== 0) {
                      rollLabel += ` [Penalidade de Proteção: -2d20]`;
                      preAppliedTags.push('Proteção s/ Proficiência: -2d20');
                    }
                    if (hasExperimentoDiplomaciaPen) {
                      rollLabel += ` [Experimento: -1d20]`;
                      preAppliedTags.push('Experimento: -1d20');
                    }

                    return (
                      <TouchableOpacity
                        style={styles.skillRollBtn}
                        onPress={() => {
                          if (originSkillSwapActive && originSkillSwapConfig) {
                            const subName = originSkillSwapConfig.targetSkill;
                            const subDef = OFFICIAL_SKILLS_LIST.find((s) => s.name === subName);
                            const subEntry = activeChar.skills[subName] || {
                              degree: 0,
                              bonus: 0,
                            };
                            const subBonus =
                              (subEntry.degree || 0) +
                              mergePassiveSkillBonus(
                                subEntry.bonus || 0,
                                passiveAbilityBonuses.skillBonuses[subName] || 0
                              ) +
                              (itemSkillBonuses.effectiveBonuses[subName]?.bonus || 0) +
                              (itemSkillBonuses.skillPenalties?.[subName]?.penalty || 0) +
                              maskTestBonus;
                            const subAttrKey =
                              passiveAbilityBonuses.skillAttributeOverrides?.[subName] ||
                              subDef?.attr ||
                              effectiveAttrKey;
                            const subAttrVal =
                              effectiveStats?.effectiveAttributes[subAttrKey] ??
                              activeChar.attributes[subAttrKey] +
                                (inventorySummary.attributeBonusesFromItems[subAttrKey] || 0);
                            const subProtPen = activeChar
                              ? getProtectionDicePenalty(activeChar, subAttrKey)
                              : 0;
                            const subDice =
                              subProtPen !== 0 ? subAttrVal + subProtPen : subAttrVal;
                            const subDiceLabel =
                              subDice <= 0
                                ? `${2 + Math.abs(subDice)}d20 (menor)`
                                : `${subDice}d20`;
                            const peCost = originSkillSwapConfig.peCost;
                            const isPd = Boolean(activeChar.useDeterminationPoints);
                            const effortLabel = isPd ? 'PD' : 'PE';
                            const availableEffort = isPd
                              ? (activeChar.pdCurrent || 0) + (activeChar.pdTemp || 0)
                              : (activeChar.peCurrent || 0) + (activeChar.peTemp || 0);
                            if (peCost > 0 && availableEffort < peCost) {
                              showAlert(
                                `${effortLabel} Insuficiente`,
                                `São necessários ${peCost} ${effortLabel} para substituir ${sk.name} por ${subName}.`
                              );
                              return;
                            }
                            const swapPreTags =
                              subProtPen !== 0 ? ['Proteção s/ Proficiência: -2d20'] : [];
                            executeOrPromptPenaltyRoll({
                              title: `${sk.name} → ${subName}`,
                              attributeKey: subAttrKey,
                              skillName: subName,
                              baseDice: subDice,
                              baseBonus: subBonus,
                              preAppliedTags: swapPreTags,
                              baseLabel: `${sk.name} substituída por ${subName} (${subDiceLabel}${
                                subBonus >= 0 ? `+${subBonus}` : subBonus
                              })${peCost > 0 ? ` • -${peCost} ${effortLabel}` : ''}`,
                              onBeforeExecute:
                                peCost > 0
                                  ? async () => {
                                      await updateActiveChar(spendPeWithTempFirst(peCost));
                                    }
                                  : undefined,
                              onAfterExecute: () => setOriginSkillSwapActive(false),
                            });
                            return;
                          }
                          executeOrPromptPenaltyRoll({
                            title: sk.name,
                            attributeKey: effectiveAttrKey,
                            skillName: sk.name,
                            baseDice: rollSkillDice,
                            baseBonus: totalBonus,
                            baseLabel: rollLabel,
                            preAppliedTags,
                          });
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`btn-roll-skill-${sk.name}`}
                      >
                        <Ionicons name="dice" size={14} color="#FFF" />
                        <Text style={styles.skillRollText} numberOfLines={1} adjustsFontSizeToFit>
                          {displayBadge}
                        </Text>
                      </TouchableOpacity>
                    );
                  })()}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ============================================================ */}
        {/* ABA 4: HABILIDADES & RITUAIS                                 */}
        {/* ============================================================ */}
        {activeTab === 'habilidades' && (
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Habilidades & Rituais</Text>
                <Text style={styles.subHeading}>
                  Poderes de classe, origem, trilha e rituais com custo de PE.
                </Text>
              </View>
            </View>

            {/* DT de Rituais */}
            <View style={styles.dtRitualRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>DT de Rituais (10 + PE/Rodada + PRE)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={String(activeChar.dtRituals || 10 + (activeChar.peRound || 1) + activeChar.attributes.PRE)}
                  onChangeText={(v) =>
                    updateActiveChar({ dtRituals: parseInt(v, 10) || 10 })
                  }
                />
              </View>
              <View style={styles.dtRitualBadge}>
                <Text style={styles.dtRitualBadgeLabel}>DT RITUAL</Text>
                <Text style={styles.dtRitualBadgeVal} testID="sheet-effective-dt-ritual">
                  {effectiveStats?.effectiveDtRitual ??
                    (activeChar.dtRituals || 10 + (activeChar.peRound || 1) + activeChar.attributes.PRE) +
                      inventorySummary.totalDtBonusFromItems +
                      (activeChar.maskConfig?.enabled &&
                      activeChar.maskConfig?.isActive &&
                      activeChar.maskConfig?.grantBonusDt !== false
                        ? 5
                        : 0)}
                </Text>
                {activeChar.maskConfig?.enabled &&
                activeChar.maskConfig?.isActive &&
                activeChar.maskConfig?.grantBonusDt !== false ? (
                  <Text style={styles.dtRitualMaskSub}>+5 Máscara</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.addAttackButtonsRow}>
              <TouchableOpacity
                style={styles.addAtkBtnPrimary}
                onPress={() => {
                  setPickerSearch('');
                  setPickerModalType('link_compendium');
                }}
              >
                <Ionicons name="book-outline" size={15} color="#FFF" />
                <Text style={styles.addAtkBtnText}>Vincular do Compêndio</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addAtkBtnGhost}
                onPress={() => {
                  setAbName('');
                  setAbCost('1 PE');
                  setAbOrigin('');
                  setAbDesc('');
                  setAbType('habilidade');
                  setAbilityModalVisible(true);
                }}
              >
                <Ionicons name="add" size={15} color={colors.text} />
                <Text style={styles.addAtkBtnGhostText}>Criar Manual</Text>
              </TouchableOpacity>
            </View>

            {(() => {
              const allAbs = activeChar.abilities || [];
              const allEids = activeChar.entityIds || [];
              const unresolvedRefs = findUnresolvedCharacterEntityRefs(
                activeChar,
                getEntityById,
                catalogBooks
              );

              if (allAbs.length === 0 && allEids.length === 0 && unresolvedRefs.totalMissingCount === 0) {
                return (
                  <Text style={styles.emptyHint}>
                    Nenhuma habilidade ou ritual adicionado ainda. Toque em "Vincular do Compêndio" ou "Criar Manual".
                  </Text>
                );
              }

              // Separar itens por categoria oficial
              type UnifiedAbility = {
                id: string;
                name: string;
                originText: string;
                cost?: string;
                description: string;
                isEntity: boolean;
                isFromEntityIds: boolean;
                isPendingPack?: boolean;
                categoryGroup: 'class_power' | 'paranormal_power' | 'ritual' | 'general';
                element?: string;
                ritualEntity?: Partial<CompendiumEntity> & {
                  name: string;
                  description?: string;
                  cost?: string;
                };
              };

              const unifiedList: UnifiedAbility[] = [];
              const seenIds = new Set<string>();
              const seenNames = new Set<string>();
              const normUnifiedKey = (s?: string) =>
                (s || '')
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase()
                  .trim();

              allEids.forEach((eid) => {
                if (!eid || seenIds.has(eid)) return;
                const ent = getEntityById(eid);
                if (!ent) {
                  const fallbackRef = parseFallbackEntityRef(eid, catalogBooks);
                  seenIds.add(eid);
                  const fallbackNameKey = normUnifiedKey(fallbackRef.displayName);
                  if (fallbackNameKey) seenNames.add(fallbackNameKey);
                  unifiedList.push({
                    id: eid,
                    name: fallbackRef.displayName,
                    originText: `Pack pendente • ${fallbackRef.bookTitle}`,
                    description: `Esta habilidade está salva na ficha, mas o pack curado de ${fallbackRef.bookTitle} ainda não foi sincronizado neste aparelho. Sincronize o pack para restaurar a descrição completa e os bônus automáticos.`,
                    isEntity: false,
                    isFromEntityIds: true,
                    isPendingPack: true,
                    categoryGroup: fallbackRef.categoryGroup,
                  });
                  return;
                }
                seenIds.add(eid);
                const nameKey = normUnifiedKey(ent.name);
                if (nameKey) seenNames.add(nameKey);
                const sub = (ent.subCategory || '').toLowerCase();
                const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
                const isParanormal = sub.includes('paranormal') || (!isClass && ent.element && ent.element !== 'Nenhum');

                let group: 'class_power' | 'paranormal_power' | 'ritual' | 'general' = 'general';
                if (ent.category === 'ritual') {
                  group = 'ritual';
                } else if (ent.category === 'power' && isClass) {
                  group = 'class_power';
                } else if (ent.category === 'power' && isParanormal) {
                  group = 'paranormal_power';
                }

                unifiedList.push({
                  id: eid,
                  name: ent.name,
                  originText: `${ent.subCategory} • ${ent.bookTitle}`,
                  description: ent.summary || ent.description,
                  isEntity: true,
                  isFromEntityIds: true,
                  categoryGroup: group,
                  element: ent.element,
                  ritualEntity: ent.category === 'ritual' ? ent : undefined,
                });
              });

              allAbs.forEach((ab) => {
                const abNameKey = normUnifiedKey(ab.name);
                if (seenIds.has(ab.id) || (abNameKey && seenNames.has(abNameKey))) {
                  return;
                }
                seenIds.add(ab.id);
                const orig = (ab.originPage || '').toLowerCase();
                const nm = ab.name.toLowerCase();
                let group: 'class_power' | 'paranormal_power' | 'ritual' | 'general' = 'general';

                if (ab.type === 'ritual' || orig.includes('ritual')) {
                  group = 'ritual';
                } else if (
                  orig.includes('paranormal') ||
                  orig.includes('sangue') ||
                  orig.includes('morte') ||
                  orig.includes('conhecimento') ||
                  orig.includes('energia') ||
                  nm.includes('transcender')
                ) {
                  group = 'paranormal_power';
                } else if (
                  ab.type === 'poder' &&
                  (orig.includes('combatente') || orig.includes('especialista') || orig.includes('ocultista') || orig.includes('classe'))
                ) {
                  group = 'class_power';
                }

                const extractedElem = (
                  (ab.originPage || '').match(/Sangue|Morte|Conhecimento|Energia|Medo/i)?.[0] ||
                  (ab.description || '').match(/Sangue|Morte|Conhecimento|Energia|Medo/i)?.[0]
                ) as ParanormalElement | undefined;
                const matchedEnt = getEntityById(ab.id);

                unifiedList.push({
                  id: ab.id,
                  name: ab.name,
                  originText: ab.originPage || ab.type,
                  cost: ab.cost,
                  description: ab.description,
                  isEntity: Boolean(matchedEnt),
                  isFromEntityIds: false,
                  categoryGroup: group,
                  element: matchedEnt?.element || extractedElem,
                  ritualEntity:
                    group === 'ritual'
                      ? matchedEnt || {
                          id: ab.id,
                          name: ab.name,
                          description: ab.description,
                          cost: ab.cost,
                          element: extractedElem,
                        }
                      : undefined,
                });
              });

              const classPowers = unifiedList.filter((x) => x.categoryGroup === 'class_power');
              const paranormalPowers = unifiedList.filter((x) => x.categoryGroup === 'paranormal_power');
              const rituals = unifiedList.filter((x) => x.categoryGroup === 'ritual');
              const generalAbilities = unifiedList.filter((x) => x.categoryGroup === 'general');

              const renderCard = (item: UnifiedAbility) => {
                const openAbilityPreview = () => {
                  if (item.isPendingPack) {
                    openPdfAccessModal();
                    return;
                  }
                  if (item.isEntity) {
                    openEntityPreview(item.id);
                  } else {
                    openRecordPreview({
                      target: {
                        kind: 'character_ability',
                        ability: {
                          id: item.id,
                          name: item.name,
                          cost: item.cost || '',
                          originPage: item.originText,
                          description: item.description,
                          type:
                            item.categoryGroup === 'ritual'
                              ? 'ritual'
                              : item.categoryGroup === 'general'
                              ? 'habilidade'
                              : 'poder',
                        },
                      },
                    });
                  }
                };

                const selectedTier = ritualTierById[item.id] || 'padrao';
                const resolvedRitual =
                  item.categoryGroup === 'ritual' && item.ritualEntity
                    ? resolveAgentRitualDamage({
                        ritual: item.ritualEntity,
                        character: activeChar,
                        tier: selectedTier,
                        profile: agentDamageProfile || undefined,
                        getEntityById,
                      })
                    : null;

                const ritualPowerBadges = (resolvedRitual?.breakdown || []).filter(
                  (b) => !b.source.startsWith('Ritual (') && b.source !== 'Bônus Base do Ritual'
                );

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.abilityCard}
                    activeOpacity={0.85}
                    onLongPress={openAbilityPreview}
                    delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                    testID={`sheet-ability-${item.id}`}
                  >
                    <View style={styles.abilityCardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.abilityCardName}>{item.name}</Text>
                        <Text style={styles.abilityCardOrigin}>
                          {item.originText}{item.element && item.element !== 'Nenhum' ? ` • ${item.element}` : ''}
                        </Text>
                      </View>
                      {item.cost && !resolvedRitual ? (
                        <TouchableOpacity
                          style={styles.spendPeBtn}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleSpendAbilityPE(item.cost!, item.name);
                          }}
                        >
                          <Ionicons name="flash" size={12} color="#F59E0B" />
                          <Text style={styles.spendPeBtnText}>{item.cost}</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openAbilityPreview();
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`sheet-ability-info-${item.id}`}
                      >
                        <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          if (item.isFromEntityIds) {
                            updateActiveChar({
                              entityIds: activeChar.entityIds.filter((x) => x !== item.id),
                            });
                          } else {
                            updateActiveChar({
                              abilities: (activeChar.abilities || []).filter((a) => a.id !== item.id),
                            });
                          }
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close-circle-outline" size={20} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                    {item.description ? (
                      <Text style={styles.abilityCardDesc}>{item.description}</Text>
                    ) : null}
                    {resolvedRitual ? (
                      <View style={styles.ritualControlBox}>
                        <View
                          style={styles.ritualBadgesRow}
                          testID={`ritual-badges-${item.id}`}
                        >
                          <View style={styles.ritualDtBadge} testID={`ritual-dt-${item.id}`}>
                            <Text style={styles.ritualDtBadgeText}>
                              DT {resolvedRitual.dtResistance}
                            </Text>
                          </View>
                          <View style={styles.ritualModBadge}>
                            <Text style={styles.ritualModBadgeText}>
                              {resolvedRitual.totalPeCost} {activeChar.useDeterminationPoints ? 'PD' : 'PE'}
                            </Text>
                          </View>
                          {ritualPowerBadges.map((b, idx) => (
                            <View key={`${b.source}_${idx}`} style={styles.ritualModBadge}>
                              <Text style={styles.ritualModBadgeText}>
                                {b.source} ({b.expression})
                              </Text>
                            </View>
                          ))}
                        </View>

                        <View style={styles.ritualTierRow}>
                          {(['padrao', 'discente', 'verdadeiro'] as const).map((tier) => {
                            const active = selectedTier === tier;
                            const label =
                              tier === 'padrao'
                                ? 'Padrão'
                                : tier === 'discente'
                                ? 'Discente'
                                : 'Verdadeiro';
                            return (
                              <TouchableOpacity
                                key={tier}
                                style={[
                                  styles.ritualTierPill,
                                  active && styles.ritualTierPillActive,
                                ]}
                                onPress={(e) => {
                                  e.stopPropagation?.();
                                  setRitualTierById((prev) => ({
                                    ...prev,
                                    [item.id]: tier,
                                  }));
                                }}
                                testID={`ritual-tier-${item.id}-${tier}`}
                              >
                                <Text
                                  style={[
                                    styles.ritualTierPillText,
                                    active && styles.ritualTierPillTextActive,
                                  ]}
                                >
                                  {label}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <TouchableOpacity
                          style={styles.ritualRollBtn}
                          onPress={async (e) => {
                            e.stopPropagation?.();
                            const tierLabel =
                              selectedTier === 'padrao'
                                ? 'Padrão'
                                : selectedTier === 'discente'
                                ? 'Discente'
                                : 'Verdadeiro';
                            const isPd = Boolean(activeChar.useDeterminationPoints);
                            const effortLabel = isPd ? 'PD' : 'PE';
                            const executeCast = async () => {
                              const spendPatch = spendPeWithTempFirst(resolvedRitual.totalPeCost);
                              await updateActiveChar(spendPatch);
                              const remainingEffort = isPd
                                ? (spendPatch.pdCurrent ?? 0)
                                : (spendPatch.peCurrent ?? 0);
                              const maxEffort = isPd
                                ? (effectiveStats?.effectivePdMax ?? (activeChar.pdMax ?? 1))
                                : (effectiveStats?.effectivePeMax ?? activeChar.peMax);
                              if (resolvedRitual.hasDamageFormula && resolvedRitual.rollFormula) {
                                rollFormula(
                                  resolvedRitual.rollFormula,
                                  `${item.name} (${tierLabel})`
                                );
                              } else {
                                showAlert(
                                  'Ritual Conjurado',
                                  `"${item.name}" (${tierLabel}) conjurado! -${resolvedRitual.totalPeCost} ${effortLabel} (DT ${resolvedRitual.dtResistance}). ${effortLabel} restante: ${remainingEffort}/${maxEffort}`
                                );
                              }
                            };
                            if (
                              resolvedRitual.peCostExceedsLimit ||
                              resolvedRitual.peCostExceedsCurrent
                            ) {
                              const warnReasons: string[] = [];
                              if (resolvedRitual.peCostExceedsLimit) {
                                warnReasons.push('excede o limite por turno');
                              }
                              if (resolvedRitual.peCostExceedsCurrent) {
                                warnReasons.push(`excede o saldo atual de ${effortLabel}`);
                              }
                              confirmAction({
                                title: `Confirmar Conjuração (${effortLabel})`,
                                message: `"${item.name}" (${tierLabel}) custa ${resolvedRitual.totalPeCost} ${effortLabel} e ${warnReasons.join(' e ')}. Deseja conjurar mesmo assim?`,
                                confirmText: 'Conjurar',
                                onConfirm: () => {
                                  void executeCast();
                                },
                              });
                              return;
                            }
                            await executeCast();
                          }}
                          testID={`ritual-roll-damage-${item.id}`}
                        >
                          <Ionicons name="sparkles" size={14} color="#FFF" />
                          <Text style={styles.ritualRollBtnText}>
                            {resolvedRitual.hasDamageFormula
                              ? `Conjurar & Rolar (${resolvedRitual.displayDamage})`
                              : `Conjurar Ritual (${resolvedRitual.totalPeCost} ${activeChar.useDeterminationPoints ? 'PD' : 'PE'})`}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              };

              return (
                <View style={{ gap: 14 }}>
                  {unresolvedRefs.totalMissingCount > 0 && (
                    <View
                      testID="sheet-pending-packs-banner"
                      style={{
                        backgroundColor: 'rgba(245, 158, 11, 0.12)',
                        borderWidth: 1,
                        borderColor: '#F59E0B',
                        borderRadius: 10,
                        padding: 12,
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                        <Ionicons name="cloud-download-outline" size={18} color="#F59E0B" />
                        <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: colors.text }}>
                          {unresolvedRefs.totalMissingCount} habilidade(s)/vínculo(s) deste agente dependem de packs ainda não sincronizados neste aparelho (
                          {unresolvedRefs.affectedBookTitles.join(', ')}). Nenhum dado foi perdido — sincronize para restaurar textos completos e bônus.
                        </Text>
                      </View>
                      <TouchableOpacity
                        testID="btn-sheet-sync-pending-packs"
                        style={{
                          alignSelf: 'flex-start',
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: '#F59E0B',
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 8,
                        }}
                        onPress={openPdfAccessModal}
                      >
                        <Ionicons name="sync-outline" size={14} color="#111827" />
                        <Text style={{ color: '#111827', fontSize: 12, fontWeight: '800' }}>
                          Sincronizar Packs
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* SEÇÃO 1: PODERES DE CLASSE */}
                  {classPowers.length > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, paddingHorizontal: 2 }}>
                        <Ionicons name="shield" size={16} color="#F59E0B" />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                          Poderes de Classe ({classPowers.length})
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>{classPowers.map(renderCard)}</View>
                    </View>
                  )}

                  {/* SEÇÃO 2: PODERES PARANORMAIS */}
                  {paranormalPowers.length > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, paddingHorizontal: 2 }}>
                        <Ionicons name="eye" size={16} color="#8B5CF6" />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                          Poderes Paranormais ({paranormalPowers.length})
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>{paranormalPowers.map(renderCard)}</View>
                    </View>
                  )}

                  {/* SEÇÃO 3: RITUAIS */}
                  {rituals.length > 0 && (
                    <View>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                          marginBottom: 8,
                          paddingHorizontal: 2,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="sparkles" size={16} color={colors.primary} />
                          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                            Rituais ({rituals.length})
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 9,
                            paddingVertical: 4,
                            borderRadius: 10,
                            backgroundColor: colors.primarySoft,
                            borderWidth: 1,
                            borderColor: colors.primary,
                          }}
                          onPress={() => {
                            const ids: string[] = [];
                            const extras: CompendiumEntity[] = [];
                            for (const rit of rituals) {
                              if (rit.isPendingPack) continue;
                              const official = getEntityById(rit.id);
                              if (official && official.category === 'ritual') {
                                ids.push(official.id);
                              } else {
                                const synth = buildPrintableRitualFromAbility(
                                  {
                                    id: rit.id,
                                    name: rit.name,
                                    cost: rit.cost || '1 PE',
                                    originPage: rit.originText,
                                    description: rit.description,
                                    type: 'ritual',
                                  },
                                  rit.element || activeChar.affinity || 'Nenhum'
                                );
                                extras.push(synth);
                                ids.push(synth.id);
                              }
                            }
                            setRitualBatchModalState({
                              visible: true,
                              initialIds: ids,
                              extraRituals: extras,
                            });
                          }}
                          testID="btn-sheet-print-ritual-cards"
                        >
                          <Ionicons name="print-outline" size={13} color={colors.primary} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                            Imprimir Cartas (A4)
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <View style={{ gap: 8 }}>{rituals.map(renderCard)}</View>
                    </View>
                  )}

                  {/* SEÇÃO 4: HABILIDADES DE ORIGEM, TRILHA & GERAIS */}
                  {generalAbilities.length > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, paddingHorizontal: 2 }}>
                        <Ionicons name="star" size={16} color={colors.accent} />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                          Habilidades de Origem, Trilha & Gerais ({generalAbilities.length})
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>{generalAbilities.map(renderCard)}</View>
                    </View>
                  )}
                </View>
              );
            })()}
          </View>
        )}

        {/* ============================================================ */}
        {/* ABA 5: INVENTÁRIO & CARGA                                    */}
        {/* ============================================================ */}
        {activeTab === 'inventario' && (
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Inventário & Limites</Text>
                <Text style={styles.subHeading} testID="sheet-inventory-rank-credit">
                  Patente: {activeChar.rank} • Crédito:{' '}
                  {effectiveStats?.effectiveCreditLimit ?? (activeChar.creditLimit || 'Baixo')}
                </Text>
              </View>
            </View>

            {/* Carga Máxima vs Carga Atual */}
            <View style={styles.loadSummaryCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.loadLabel}>CARGA ATUAL / MÁXIMA</Text>
                <Text
                  style={[
                    styles.loadValue,
                    currentLoad > maxLoad && { color: '#EF4444' },
                  ]}
                >
                  {formatSpacesLabel(currentLoad)} / {maxLoad} espaços
                </Text>
                <Text style={styles.loadSub}>
                  Base: 5x FOR ({effectiveStats?.effectiveAttributes.FOR ?? activeChar.attributes.FOR}) + Mochila ({activeChar.maxLoadBonus || 0})
                  {inventorySummary.totalLoadBonusFromItems > 0
                    ? ` + Itens (+${inventorySummary.totalLoadBonusFromItems})`
                    : ''}
                  {(passiveAbilityBonuses.loadBonus || 0) > 0
                    ? ` + Passivos (+${passiveAbilityBonuses.loadBonus})`
                    : ''}
                </Text>
              </View>
              <View style={styles.stepperRow}>
                <Text style={styles.fieldLabel}>Mochila:</Text>
                <TouchableOpacity
                  onPress={() =>
                    updateActiveChar({
                      maxLoadBonus: Math.max(0, (activeChar.maxLoadBonus || 0) - 2),
                    })
                  }
                >
                  <Ionicons name="remove-circle-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
                <Text style={styles.defenseBonusNum}>+{activeChar.maxLoadBonus || 0}</Text>
                <TouchableOpacity
                  onPress={() =>
                    updateActiveChar({
                      maxLoadBonus: Math.min(20, (activeChar.maxLoadBonus || 0) + 2),
                    })
                  }
                >
                  <Ionicons name="add-circle-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Alerta de Sobrecarga (Regra Oficial de Carga Excedida) */}
            {currentLoad > maxLoad && (
              <View
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                  borderWidth: 1,
                  borderColor: '#EF4444',
                  borderRadius: 8,
                  padding: 10,
                  marginTop: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Ionicons name="warning" size={20} color="#EF4444" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#EF4444', fontWeight: '800', fontSize: 12 }}>
                    CONDIÇÃO: SOBRECARREGADO
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
                    Carga excedida ({formatSpacesLabel(currentLoad)}/{maxLoad} espaços). Você sofre –2d20 em testes de Força e Agilidade e seu deslocamento é reduzido em 3m.
                  </Text>
                </View>
              </View>
            )}

            {/* Limites de Itens por Categoria da Patente */}
            <View style={styles.itemLimitsGrid}>
              {(() => {
                const rankDefaults =
                  RANK_ITEM_LIMITS[activeChar.rank as keyof typeof RANK_ITEM_LIMITS] ??
                  RANK_ITEM_LIMITS['Recruta'];
                return (
                  [
                    { label: 'CAT I', catKey: 'I' as const, maxVal: activeChar.itemLimits?.cat1 ?? rankDefaults.cat1 },
                    { label: 'CAT II', catKey: 'II' as const, maxVal: activeChar.itemLimits?.cat2 ?? rankDefaults.cat2 },
                    { label: 'CAT III', catKey: 'III' as const, maxVal: activeChar.itemLimits?.cat3 ?? rankDefaults.cat3 },
                    { label: 'CAT IV', catKey: 'IV' as const, maxVal: activeChar.itemLimits?.cat4 ?? rankDefaults.cat4 },
                  ] as const
                );
              })().map((entry) => {
                const usedVal = inventorySummary.categoryCounts[entry.catKey] || 0;
                const overLimit = usedVal > entry.maxVal;
                return (
                  <View
                    key={entry.catKey}
                    style={[
                      styles.limitPill,
                      overLimit && { borderColor: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.12)' },
                    ]}
                  >
                    <Text style={styles.limitLabel}>{entry.label}</Text>
                    <Text style={[styles.limitNum, overLimit && { color: '#EF4444' }]}>
                      {usedVal} / {entry.maxVal}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Painel Didático de Vestimentas (R3) */}
            {(() => {
              const maxClothesLimit =
                itemSkillBonuses.maxClothingLimit ??
                (passiveAbilityBonuses.hasMochileiro ? 3 : 2);
              return (
                <View style={styles.clothingSummaryCard} testID="sheet-clothing-counter-card">
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="shirt-outline" size={18} color="#A855F7" />
                      <Text style={styles.clothingSummaryTitle}>
                        Vestimentas Ativas: {itemSkillBonuses.activeClothesCount}/{maxClothesLimit}
                      </Text>
                    </View>
                    <Text style={[styles.clothingSummarySub, itemSkillBonuses.isOverLimit && { color: '#EF4444' }]}>
                      {itemSkillBonuses.activeClothesCount <= maxClothesLimit
                        ? 'Dentro do limite canônico'
                        : 'Limite canônico excedido'}
                    </Text>
                  </View>

                  {itemSkillBonuses.isOverLimit && (
                    <View style={styles.clothingLimitWarning} testID="sheet-clothing-limit-warning">
                      <Ionicons name="warning" size={16} color="#EF4444" />
                      <Text style={styles.clothingLimitWarningText}>
                        ⚠️ Limite Canônico Excedido: Máximo de {maxClothesLimit} vestimentas ativas simultâneas (Livro Base p. 63). Itens excedentes não concedem bônus.
                      </Text>
                    </View>
                  )}
                </View>
              );
            })()}

            {/* Painel de Aliados & Parceiros (Companheiro Animal, Parceiro, Contatos Oportunos e Aliados vinculados) */}
            {(() => {
              const normAllyText = (s?: string) =>
                (s || '')
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase()
                  .trim();
              const originEntity = activeChar.originId ? getEntityById(activeChar.originId) : undefined;
              const originNorm = normAllyText(`${activeChar.originId || ''} ${originEntity?.name || ''}`);
              const entityIdSet = new Set(activeChar.entityIds || []);
              const abilityNamesNorm = (activeChar.abilities || []).map((ab) => normAllyText(ab.name));

              const hasAmigoDosAnimais =
                activeChar.originId === 'origin__sobrevivendo_ao_horror__amigo_dos_animais' ||
                originNorm.includes('amigo dos animais') ||
                abilityNamesNorm.some((n) => n.includes('companheiro animal'));
              const hasParceiro =
                entityIdSet.has('power__sobrevivendo_ao_horror__parceiro') ||
                abilityNamesNorm.some((n) => /\bparceiro\b/.test(n));
              const hasContatosOportunos =
                entityIdSet.has('power__sobrevivendo_ao_horror__contatos_oportunos') ||
                abilityNamesNorm.some((n) => n.includes('contatos oportunos'));

              const allyInventoryItems = (activeChar.inventory || []).filter((it) => {
                const srcEnt = it.sourceEntityId ? getEntityById(it.sourceEntityId) : undefined;
                if (srcEnt?.subCategory === 'Aliado') return true;
                const nm = normAllyText(it.name);
                const dt = normAllyText(it.details);
                return (
                  /como aliad[oa]|drone de combate tatico/.test(nm) ||
                  dt.includes('aliado / drone') ||
                  ['eloy', 'cindy', 'torvo', 'chispa', 'ana', 'argano', 'ale', 'caio', 'franco'].includes(nm)
                );
              });

              if (!hasAmigoDosAnimais && !hasParceiro && !hasContatosOportunos && allyInventoryItems.length === 0) {
                return null;
              }

              const charNex = activeChar.nex ?? 5;

              return (
                <View
                  style={{
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: '#38BDF8',
                    borderRadius: 10,
                    padding: 12,
                    marginTop: 10,
                    gap: 8,
                  }}
                  testID="sheet-allies-card"
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="people-outline" size={18} color="#38BDF8" />
                      <Text
                        style={{
                          color: '#38BDF8',
                          fontSize: 13,
                          fontWeight: '800',
                          textTransform: 'uppercase',
                        }}
                      >
                        Aliados & Parceiros
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setPickerSearch('');
                        setItemCompendiumFilter('all');
                        setPickerModalType('add_item_compendium');
                      }}
                      testID="btn-add-ally-compendium"
                    >
                      <Text style={{ color: '#38BDF8', fontSize: 11, fontWeight: '700' }}>
                        + Compêndio
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {hasAmigoDosAnimais && (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        paddingTop: 6,
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        Companheiro Animal (Amigo dos Animais)
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                        +2 em uma perícia à escolha (aprovada pelo mestre).
                        {charNex >= 70
                          ? ' NEX 35% (+1 tipo de aliado) e NEX 70% (habilidade/bônus extra do tipo escolhido) ativos.'
                          : charNex >= 35
                            ? ' NEX 35% ativo (+1 tipo de aliado); em NEX 70% ganha a habilidade do tipo escolhido.'
                            : ' Escala em NEX 35% (+1 tipo de aliado) e NEX 70% (habilidade do tipo escolhido).'}
                      </Text>
                    </View>
                  )}

                  {hasParceiro && (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        paddingTop: 6,
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        Parceiro
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                        Aliado fiel de 1 tipo à escolha que acompanha o agente nas missões.
                      </Text>
                    </View>
                  )}

                  {hasContatosOportunos && (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        paddingTop: 6,
                        gap: 2,
                      }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        Contatos Oportunos
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                        Use uma ação de interlúdio para acionar um aliado local de 1 tipo à escolha até o fim da missão.
                      </Text>
                    </View>
                  )}

                  {allyInventoryItems.map((ally) => (
                    <View
                      key={ally.id}
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        paddingTop: 6,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                          {ally.name} {ally.equipped === false ? '(Inativo)' : '(Ativo)'}
                        </Text>
                        {ally.details ? (
                          <Text style={{ color: colors.textSecondary, fontSize: 11 }} numberOfLines={2}>
                            {ally.details}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              );
            })()}

            {/* Botoes de Adicionar Item */}
            <View style={styles.addAttackButtonsRow}>
              <TouchableOpacity
                style={styles.addAtkBtnPrimary}
                onPress={() => {
                  setEditingInventoryItem(null);
                  setItemEditorVisible(true);
                }}
                testID="btn-add-item-new"
              >
                <Ionicons name="add" size={15} color="#FFF" />
                <Text style={styles.addAtkBtnText}>Novo Item</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addAtkBtnSecondary}
                onPress={() => {
                  setPickerSearch('');
                  setPickerModalType('add_item_depot');
                }}
                testID="btn-add-item-depot"
              >
                <Ionicons name="briefcase-outline" size={15} color="#38BDF8" />
                <Text style={styles.addAtkBtnText}>Do Depósito</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addAtkBtnSecondary}
                onPress={() => {
                  setPickerSearch('');
                  setItemCompendiumFilter('all');
                  setPickerModalType('add_item_compendium');
                }}
                testID="btn-add-item-compendium"
              >
                <Ionicons name="book-outline" size={15} color="#FFF" />
                <Text style={styles.addAtkBtnText}>Do Compêndio</Text>
              </TouchableOpacity>
            </View>

            {/* Lista de Itens */}
            {(!activeChar.inventory || activeChar.inventory.length === 0) ? (
              <Text style={styles.emptyHint}>
                Inventário vazio. Adicione itens do Compêndio, do Depósito ou vincule armas da Armaria.
              </Text>
            ) : (
              (() => {
                const invReductionCaps = getCharacterInventoryReductionCapabilities(
                  activeChar,
                  getEntityById
                );
                const anqRoman =
                  invReductionCaps.aniquiladorSteps >= 3
                    ? '-III'
                    : invReductionCaps.aniquiladorSteps === 2
                    ? '-II'
                    : '-I';

                return activeChar.inventory.map((it) => {
                  const openInvPreview = () =>
                    openRecordPreview({
                      target: { kind: 'character_inventory', item: it },
                    });
                  const isVest = it.itemType === 'vestimenta' || it.isVestimenta;
                  const isUten = it.itemType === 'utensilio' || it.isUtensilio;
                  const isWeaponItem = isWeaponInventoryItem(it);
                  const isParanormalItem = isParanormalInventoryItem(it);
                  const resolvedEffective = resolveEffectiveItemCategoryAndLoad(
                    it,
                    activeChar,
                    getEntityById
                  );
                  const baseNormCat = normalizeItemCategory(it.category);
                  const catWasReduced = resolvedEffective.effectiveCategory !== baseNormCat;
                  const unitSpaces =
                    passiveAbilityBonuses.hasInventarioOrganizado &&
                    resolvedEffective.effectiveSpaces === 0.5
                      ? 0.25
                      : resolvedEffective.effectiveSpaces;
                  const isExceeded =
                    isVest && it.equipped && itemSkillBonuses.exceededClothes.includes(it.name);
                  const qty = it.quantity !== undefined ? it.quantity : 1;
                  const hasCharges = Boolean(it.maxCharges && it.maxCharges > 0);
                  const curCharges = it.charges ?? it.maxCharges ?? 0;
                  const depleted = isInventoryItemDepleted(it);
                  const totalSpacesForItem = roundSpaces(unitSpaces * qty);
                  const canRechargeCharges = hasCharges && curCharges <= 0 && qty > 0;
                  const actionMechanics = (it.mechanics || []).filter(
                    (m) => m.type !== 'none' && m.type !== 'load_bonus' && m.type !== 'block_rd_bonus'
                  );
                  const showAniquiladorToggle =
                    invReductionCaps.hasAniquilador &&
                    (isWeaponItem || !it.itemType || it.itemType === 'geral');
                  const showReductionToggles =
                    (invReductionCaps.hasEngenheiro && !isWeaponItem) ||
                    (invReductionCaps.hasMochilaUtilidades && !isWeaponItem) ||
                    showAniquiladorToggle ||
                    invReductionCaps.hasCriminoso;

                  return (
                    <TouchableOpacity
                      key={it.id}
                      style={[
                        styles.invItemCard,
                        depleted && { opacity: 0.72, borderColor: 'rgba(239, 68, 68, 0.45)' },
                      ]}
                      activeOpacity={0.88}
                      onLongPress={openInvPreview}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      testID={`sheet-inv-${it.id}`}
                    >
                      <View style={styles.invItemRowTop}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={styles.invItemName}>
                              {qty > 1 ? `${qty}× ` : ''}
                              {it.name}{' '}
                              <Text style={styles.invItemCat}>
                                {catWasReduced
                                  ? `(Cat ${resolvedEffective.effectiveCategory} • base ${it.category})`
                                  : `(Cat ${it.category})`}
                              </Text>
                            </Text>
                            {isVest && (
                              <View style={[styles.invItemTypeBadge, { borderColor: '#A855F7', backgroundColor: 'rgba(168, 85, 247, 0.12)' }]}>
                                <Text style={[styles.invItemTypeBadgeText, { color: isDark ? '#C084FC' : '#7E22CE' }]}>Vestimenta</Text>
                              </View>
                            )}
                            {isUten && (
                              <View style={[styles.invItemTypeBadge, { borderColor: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.12)' }]}>
                                <Text style={[styles.invItemTypeBadgeText, { color: isDark ? '#38BDF8' : '#0369A1' }]}>Utensílio</Text>
                              </View>
                            )}
                            {resolvedEffective.reductionBadges.map((badgeLabel) => (
                              <View
                                key={badgeLabel}
                                style={[
                                  styles.invItemTypeBadge,
                                  {
                                    borderColor: '#10B981',
                                    backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                  },
                                ]}
                              >
                                <Text style={[styles.invItemTypeBadgeText, { color: isDark ? '#34D399' : '#047857' }]}>
                                  {badgeLabel}
                                </Text>
                              </View>
                            ))}
                            {it.customItemId ? (
                              <View style={[styles.invItemTypeBadge, { borderColor: it.linkMode === 'copied' ? '#10B981' : '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.1)' }]}>
                                <Text style={[styles.invItemTypeBadgeText, { color: it.linkMode === 'copied' ? (isDark ? '#34D399' : '#047857') : (isDark ? '#38BDF8' : '#0369A1') }]}>
                                  {it.linkMode === 'copied' ? 'Cópia Depósito' : 'Vinculado'}
                                </Text>
                              </View>
                            ) : null}
                            {depleted ? (
                              <View style={[styles.invItemTypeBadge, { borderColor: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.14)' }]} testID={`sheet-inv-depleted-${it.id}`}>
                                <Text style={[styles.invItemTypeBadgeText, { color: isDark ? '#FCA5A5' : '#B91C1C' }]}>0 usos</Text>
                              </View>
                            ) : hasCharges ? (
                              <View style={[styles.invItemTypeBadge, { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
                                <Text style={[styles.invItemTypeBadgeText, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                                  ⚡ {curCharges}/{it.maxCharges} usos
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {it.targetSkill && it.skillBonus ? (
                            <Text style={{ fontSize: 11, color: '#A855F7', fontWeight: '700', marginTop: 2 }}>
                              +{it.skillBonus} em {it.targetSkill}
                              {it.secondarySkill ? ` • +${it.secondaryBonus || 2} ${it.secondarySkill}` : ''}
                              {isExceeded ? ' (⚠️ Excedente: sem bônus)' : !it.equipped ? ' (Desativado)' : ''}
                            </Text>
                          ) : null}
                          {it.instrumentalSkill ? (
                            <Text style={{ fontSize: 10, color: '#38BDF8', fontWeight: '700', marginTop: 2 }}>
                              Kit Instrumental: {it.instrumentalSkill}
                            </Text>
                          ) : null}
                          {(it.loadBonus || it.blockRdBonus) ? (
                            <Text style={{ fontSize: 10, color: '#10B981', fontWeight: '700', marginTop: 2 }}>
                              {it.loadBonus ? `+${it.loadBonus} espaços de carga` : ''}
                              {it.loadBonus && it.blockRdBonus ? ' • ' : ''}
                              {it.blockRdBonus ? `+${it.blockRdBonus} RD no Bloqueio` : ''}
                            </Text>
                          ) : null}
                          {it.justification ? (
                            <Text style={{ fontSize: 10, color: colors.textSecondary, fontStyle: 'italic', marginTop: 2 }}>
                              "{it.justification}"
                            </Text>
                          ) : null}
                          {it.details ? (
                            <Text style={styles.invItemDetails}>{it.details}</Text>
                          ) : null}
                          {(it.sourceEntityId === 'item__livro_base__dedo_decepado' ||
                            it.name.toLowerCase().includes('dedo decepado')) && (
                            <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              {it.linkedParanormalPowerName ? (
                                <Text style={{ fontSize: 11, color: isDark ? '#C084FC' : '#7E22CE', fontWeight: '700' }}>
                                  Poder vinculado: {it.linkedParanormalPowerName}
                                </Text>
                              ) : null}
                              <TouchableOpacity
                                style={[
                                  styles.invMechBtn,
                                  { borderColor: '#8B5CF6', backgroundColor: 'rgba(139, 92, 246, 0.14)' },
                                ]}
                                onPress={(e) => {
                                  e.stopPropagation?.();
                                  setDedoPowerPickerItemId(it.id);
                                  setPickerSearch('');
                                  setPickerModalType('dedo_paranormal_power');
                                }}
                                testID={`btn-dedo-link-power-${it.id}`}
                              >
                                <Ionicons name="eye-outline" size={13} color={isDark ? '#C084FC' : '#7E22CE'} />
                                <Text style={[styles.invMechBtnText, { color: isDark ? '#C084FC' : '#7E22CE' }]}>
                                  {it.linkedParanormalPowerName
                                    ? 'Trocar Poder Paranormal'
                                    : 'Vincular Poder Paranormal'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          )}
                          {showReductionToggles ? (
                            <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              {invReductionCaps.hasEngenheiro && !isWeaponItem ? (
                                <TouchableOpacity
                                  style={[
                                    styles.invMechBtn,
                                    it.categoryReductionTag === 'engenheiro'
                                      ? { borderColor: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.18)' }
                                      : { borderColor: colors.border, backgroundColor: colors.surface },
                                  ]}
                                  onPress={(e) => {
                                    e.stopPropagation?.();
                                    void handleToggleInventoryReductionTag(it.id, 'engenheiro');
                                  }}
                                  testID={`btn-tag-engenheiro-${it.id}`}
                                >
                                  <Text style={styles.invMechBtnText}>Ferramenta Favorita (-I)</Text>
                                </TouchableOpacity>
                              ) : null}
                              {invReductionCaps.hasMochilaUtilidades && !isWeaponItem ? (
                                <TouchableOpacity
                                  style={[
                                    styles.invMechBtn,
                                    it.categoryReductionTag === 'mochila_utilidades'
                                      ? { borderColor: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.18)' }
                                      : { borderColor: colors.border, backgroundColor: colors.surface },
                                  ]}
                                  onPress={(e) => {
                                    e.stopPropagation?.();
                                    void handleToggleInventoryReductionTag(it.id, 'mochila_utilidades');
                                  }}
                                  testID={`btn-tag-mochila-${it.id}`}
                                >
                                  <Text style={styles.invMechBtnText}>Mochila de Utilidades (-I / -1 esp.)</Text>
                                </TouchableOpacity>
                              ) : null}
                              {showAniquiladorToggle ? (
                                <TouchableOpacity
                                  style={[
                                    styles.invMechBtn,
                                    it.categoryReductionTag === 'aniquilador_favorita'
                                      ? { borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.18)' }
                                      : { borderColor: colors.border, backgroundColor: colors.surface },
                                  ]}
                                  onPress={(e) => {
                                    e.stopPropagation?.();
                                    void handleToggleInventoryReductionTag(it.id, 'aniquilador_favorita');
                                  }}
                                  testID={`btn-tag-aniquilador-${it.id}`}
                                >
                                  <Text style={styles.invMechBtnText}>{`A Favorita (${anqRoman})`}</Text>
                                </TouchableOpacity>
                              ) : null}
                              {invReductionCaps.hasCriminoso ? (
                                <TouchableOpacity
                                  style={[
                                    styles.invMechBtn,
                                    (it.categoryReductionTag === 'criminoso_isento' || it.isPatentExempt)
                                      ? { borderColor: '#A855F7', backgroundColor: 'rgba(168, 85, 247, 0.18)' }
                                      : { borderColor: colors.border, backgroundColor: colors.surface },
                                  ]}
                                  onPress={(e) => {
                                    e.stopPropagation?.();
                                    void handleToggleInventoryReductionTag(it.id, 'criminoso_isento');
                                  }}
                                  testID={`btn-tag-criminoso-${it.id}`}
                                >
                                  <Text style={styles.invMechBtnText}>O Crime Compensa (Isento)</Text>
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      </View>

                      {/* Mecânicas Interativas do Item (Curar, Temporários, Rolar Dano/DT, Ativar PE) */}
                      {actionMechanics.length > 0 ? (
                        <View style={styles.invMechanicsRow}>
                          {actionMechanics.map((mech) => {
                            const dtInfo = mech.dtFormula
                              ? calculateItemSaveDt(activeChar, mech.dtFormula, getEntityById, it)
                              : null;
                            const isTaserWithBateria =
                              (it.sourceEntityId === 'item__livro_base__taser' ||
                                it.name
                                  .normalize('NFD')
                                  .replace(/[\u0300-\u036f]/g, '')
                                  .toLowerCase()
                                  .includes('taser')) &&
                              (it.modifications || []).some(
                                (m) => resolveCatalogModOrCurseId(m) === 'mod_acc_bateria_potente'
                              );
                            const displayedFormula =
                              mech.formula && isTaserWithBateria
                                ? mech.formula.replace(/\b1d6\b/i, '1d8')
                                : mech.formula;
                            const isHeal =
                              mech.type === 'heal_pv' ||
                              mech.type === 'heal_pe' ||
                              mech.type === 'heal_san' ||
                              mech.type === 'heal_all' ||
                              mech.type === 'temp_pv' ||
                              mech.type === 'temp_pe';
                            const isDmg = mech.type === 'damage_roll';
                            const effortLabel = activeChar.useDeterminationPoints ? 'PD' : 'PE';
                            const effectiveMechPeCost =
                              invReductionCaps.hasFerramentasParanormais && isParanormalItem
                                ? 0
                                : mech.peCost || 0;
                            const peCostText =
                              mech.peCost && effectiveMechPeCost === 0
                                ? ` • 0 ${effortLabel}`
                                : effectiveMechPeCost > 0
                                ? ` • -${effectiveMechPeCost} ${effortLabel}`
                                : '';
                            return (
                              <TouchableOpacity
                                key={mech.id}
                                disabled={depleted}
                                style={[
                                  styles.invMechBtn,
                                  isHeal && { backgroundColor: 'rgba(16, 185, 129, 0.18)', borderColor: '#10B981' },
                                  isDmg && { backgroundColor: 'rgba(239, 68, 68, 0.18)', borderColor: '#EF4444' },
                                  depleted && { opacity: 0.4 },
                                ]}
                                onPress={(e) => {
                                  e.stopPropagation?.();
                                  handleExecuteItemMechanic(it, mech);
                                }}
                                testID={`btn-use-mech-${it.id}-${mech.id}`}
                              >
                                <Ionicons
                                  name={isHeal ? 'medkit' : isDmg ? 'flame' : 'flash'}
                                  size={13}
                                  color={
                                    isHeal
                                      ? isDark
                                        ? '#34D399'
                                        : '#047857'
                                      : isDmg
                                      ? isDark
                                        ? '#FCA5A5'
                                        : '#B91C1C'
                                      : isDark
                                      ? '#FCD34D'
                                      : '#B45309'
                                  }
                                />
                                <Text style={styles.invMechBtnText}>
                                  {depleted
                                    ? 'Esgotado'
                                    : `${mech.label}${displayedFormula ? ` (${displayedFormula})` : mech.flatValue ? ` (+${mech.flatValue})` : ''}${peCostText}${dtInfo ? ` • ${dtInfo.label}` : ''}`}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        {canRechargeCharges ? (
                          <TouchableOpacity
                            style={[styles.invMechBtn, { borderColor: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.14)' }]}
                            onPress={(e) => {
                              e.stopPropagation?.();
                              handleRechargeInventoryItem(it.id);
                            }}
                            testID={`btn-recharge-item-${it.id}`}
                          >
                            <Ionicons name="refresh" size={13} color="#38BDF8" />
                            <Text style={[styles.invMechBtnText, { color: '#38BDF8' }]}>Recarregar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : canRechargeCharges ? (
                      <View style={styles.invMechanicsRow}>
                        <TouchableOpacity
                          style={[styles.invMechBtn, { borderColor: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.14)' }]}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleRechargeInventoryItem(it.id);
                          }}
                          testID={`btn-recharge-item-${it.id}`}
                        >
                          <Ionicons name="refresh" size={13} color="#38BDF8" />
                          <Text style={[styles.invMechBtnText, { color: '#38BDF8' }]}>Recarregar</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {/* Rodapé: Quantidade, Toggle Equipado, Espaços, Editar, Info, Remover */}
                    <View style={styles.invItemFooter}>
                      <View style={styles.invQtyStepper}>
                        <TouchableOpacity
                          style={styles.invQtyBtn}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleAdjustItemQuantity(it.id, -1);
                          }}
                          testID={`btn-qty-minus-${it.id}`}
                        >
                          <Ionicons name="remove" size={13} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={styles.invQtyText}>{qty}</Text>
                        <TouchableOpacity
                          style={styles.invQtyBtn}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            handleAdjustItemQuantity(it.id, 1);
                          }}
                          testID={`btn-qty-plus-${it.id}`}
                        >
                          <Ionicons name="add" size={13} color={colors.text} />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.invToggleBtn,
                          it.equipped
                            ? { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: '#10B981' }
                            : { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          handleToggleEquipItem(it.id);
                        }}
                        testID={`btn-toggle-equip-${it.id}`}
                      >
                        <Ionicons
                          name={it.equipped ? 'checkmark-circle' : 'ellipse-outline'}
                          size={13}
                          color={it.equipped ? '#10B981' : colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.invToggleBtnText,
                            { color: it.equipped ? '#10B981' : colors.textMuted },
                          ]}
                        >
                          {isVest
                            ? it.equipped
                              ? 'Vestida'
                              : 'Despida'
                            : isUten
                            ? it.equipped
                              ? 'Empunhado'
                              : 'Guardado'
                            : it.equipped
                            ? 'Equipado'
                            : 'Guardado'}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.invSpacesBadge}>
                        <Text style={styles.invSpacesText}>{formatSpacesLabel(totalSpacesForItem)} esp.</Text>
                      </View>

                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openEditInventoryItem(it);
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`sheet-inv-edit-${it.id}`}
                      >
                        <Ionicons name="create-outline" size={18} color={colors.textSecondary} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openInvPreview();
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`sheet-inv-info-${it.id}`}
                      >
                        <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          const nextInv = (activeChar.inventory || []).filter((x) => x.id !== it.id);
                          updateActiveChar(
                            isProtectionInventoryEntry(it)
                              ? buildProtectionPatchForInventory(nextInv)
                              : { inventory: nextInv }
                          );
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        testID={`sheet-inv-delete-${it.id}`}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              });
              })()
            )}
          </View>
        )}

        {/* ============================================================ */}
        {/* ABA 6: DESCRIÇÃO, ROLEPLAY & HISTÓRICO                       */}
        {/* ============================================================ */}
        {activeTab === 'descricao' && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Página 2 da Ficha Oficial</Text>

            <View>
              <Text style={styles.fieldLabel}>Aparência</Text>
              <TextInput
                style={[styles.input, styles.roleplayArea]}
                multiline
                placeholder="Roupas, cicatrizes, feições marcantes..."
                placeholderTextColor={colors.textMuted}
                value={activeChar.appearance || ''}
                onChangeText={(v) => updateActiveChar({ appearance: v })}
              />
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={styles.fieldLabel}>Personalidade</Text>
              <TextInput
                style={[styles.input, styles.roleplayArea]}
                multiline
                placeholder="Comportamento, manias, postura sob estresse..."
                placeholderTextColor={colors.textMuted}
                value={activeChar.personality || ''}
                onChangeText={(v) => updateActiveChar({ personality: v })}
              />
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={styles.fieldLabel}>Histórico</Text>
              <TextInput
                style={[styles.input, styles.roleplayArea]}
                multiline
                placeholder="Passado antes de ingressar na Ordem, traumas paranormais..."
                placeholderTextColor={colors.textMuted}
                value={activeChar.history || ''}
                onChangeText={(v) => updateActiveChar({ history: v })}
              />
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={styles.fieldLabel}>Objetivo</Text>
              <TextInput
                style={[styles.input, styles.roleplayArea]}
                multiline
                placeholder="O que o agente busca alcançar ou proteger..."
                placeholderTextColor={colors.textMuted}
                value={activeChar.objective || ''}
                onChangeText={(v) => updateActiveChar({ objective: v })}
              />
            </View>

            <View style={{ marginTop: 10 }}>
              <Text style={styles.fieldLabel}>Anotações Gerais & Casos</Text>
              <TextInput
                style={[styles.input, styles.notesArea]}
                multiline
                placeholder="Pistas de investigação, contatos, rituais aprendidos em missões..."
                placeholderTextColor={colors.textMuted}
                value={activeChar.notes || ''}
                onChangeText={(v) => updateActiveChar({ notes: v })}
              />
            </View>

            <View
              style={{
                marginTop: 16,
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              <SessionJournalPanel
                logs={activeChar.sessionLogs}
                onChangeLogs={(nextLogs) => updateActiveChar({ sessionLogs: nextLogs })}
                contextTitle="Diário de Sessões do Agente"
                emptyHint="Anote sessões por data, acontecimentos marcantes, pistas e NPCs ligados a este agente."
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* ============================================================ */}
      {/* MODAL UNIFICADO: Editor Completo de Arma (Armaria <-> Agente) */}
      {/* ============================================================ */}
      <WeaponEditorModal
        visible={weaponEditorVisible}
        onClose={() => {
          setWeaponEditorVisible(false);
          setEditingWeapon(null);
          setEditingLegacyAttack(null);
        }}
        initialWeapon={editingWeapon}
        onSave={handleSaveAgentWeapon}
        saveButtonLabel={editingWeapon ? 'Salvar Arma e Sincronizar' : 'Criar e Equipar Arma'}
        linkedAgentNames={
          editingWeapon
            ? characters
                .filter(
                  (c) =>
                    (c.attacks || []).some(
                      (a) =>
                        a.customWeaponId === editingWeapon.id ||
                        ((a.linkMode || 'shared') === 'shared' &&
                          a.sourceWeaponId === editingWeapon.id)
                    ) ||
                    (c.inventory || []).some(
                      (it) => !it.isAmmoForWeaponId && it.customWeaponId === editingWeapon.id
                    )
                )
                .map((c) => c.name)
            : undefined
        }
      />

      {/* MODAL: Preparação de Golpe Tático */}
      {activeChar && agentDamageProfile ? (
        <AttackPreparationModal
          visible={prepModalAttack !== null}
          attack={prepModalAttack}
          character={activeChar}
          customWeapon={
            prepModalAttack?.customWeaponId
              ? customWeapons.find((w) => w.id === prepModalAttack.customWeaponId)
              : undefined
          }
          profile={agentDamageProfile}
          getEntityById={getEntityById}
          versatileMode={prepModalAttack ? (versatileModes[prepModalAttack.id] === 1 ? 1 : 0) : 0}
          onClose={() => setPrepModalAttack(null)}
          onConfirmRoll={handleConfirmPreparedRoll}
        />
      ) : null}

      {/* MODAL: Escolha do modo de Crítico ("Perguntar Sempre") */}
      <CriticalModePromptModal
        visible={critPromptAttack !== null}
        weaponName={critPromptAttack?.attack.name}
        isMaxDamage={critPromptAttack?.isMaxDamage}
        onClose={() => setCritPromptAttack(null)}
        onSelect={async (mode) => {
          if (!critPromptAttack) return;
          const target = critPromptAttack;
          setCritPromptAttack(null);
          if (target.onBeforeRoll) {
            await target.onBeforeRoll();
          }
          handleRollAttackDamage(target.attack, true, mode, target.isMaxDamage, target.resolved);
        }}
      />

      {/* MODAL: Toggles Pré-Marcados de Penalidades antes de Rolar */}
      <PreRollPenaltyModal
        visible={pendingPenaltyRoll !== null}
        rollTitle={pendingPenaltyRoll?.title || ''}
        baseDice={pendingPenaltyRoll?.baseDice ?? 1}
        baseBonus={pendingPenaltyRoll?.baseBonus ?? 0}
        penalties={pendingPenaltyRoll?.penalties || []}
        exemptions={pendingPenaltyRoll?.exemptions}
        onCancel={() => setPendingPenaltyRoll(null)}
        onConfirm={async (activePenalties) => {
          if (!pendingPenaltyRoll) return;
          const pending = pendingPenaltyRoll;
          setPendingPenaltyRoll(null);
          const applied = applySelectedPenalties(
            pending.baseDice,
            pending.baseBonus,
            activePenalties
          );
          const allTags = [
            ...(pending.preAppliedTags || []),
            ...applied.appliedPenaltyTags,
          ];
          const tagSuffix =
            applied.appliedPenaltyTags.length > 0
              ? ' ' + applied.appliedPenaltyTags.map((t) => `[${t}]`).join(' ')
              : '';
          if (pending.onBeforeExecute) {
            await pending.onBeforeExecute();
          }
          const res = rollSkillTest(
            applied.finalDice,
            applied.finalBonus,
            `${pending.baseLabel}${tagSuffix}`,
            pending.criticalThreat,
            pending.attackContext,
            allTags.length > 0 ? allTags : undefined
          );
          pending.onAfterExecute?.(res);
        }}
      />

      {/* MODAL: Escolha ao Importar Arma da Armaria (Usar a Mesma vs Duplicar) */}
      <Modal
        visible={importChoiceWeapon !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setImportChoiceWeapon(null)}
      >
        <View style={styles.weaponChoiceOverlay}>
          <View style={styles.weaponChoiceCard}>
            <View style={styles.weaponChoiceHeader}>
              <Text style={styles.weaponChoiceTitle}>Importar da Armaria</Text>
              <TouchableOpacity
                onPress={() => setImportChoiceWeapon(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10 }}
            >
            <Text style={styles.weaponChoiceSub}>
              Como deseja adicionar "{importChoiceWeapon?.name}" à ficha de {activeChar?.name}?
            </Text>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => handleConfirmImportArmariaWeapon('shared')}
              testID="btn-import-weapon-shared"
            >
              <Ionicons name="link" size={18} color="#38BDF8" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>Usar a Mesma (Vinculada)</Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Qualquer edição na Armaria ou neste agente atualiza os dois lados automaticamente.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => handleConfirmImportArmariaWeapon('duplicate')}
              testID="btn-import-weapon-duplicate"
            >
              <Ionicons name="copy-outline" size={18} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>
                  Duplicar ({importChoiceWeapon?.name} ({activeChar?.name || 'Agente'}))
                </Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Cria uma cópia independente na Armaria com o nome atual do agente; edições futuras não afetam a original.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceCancelBtn}
              onPress={() => {
                setImportChoiceWeapon(null);
                setPickerModalType('add_weapon_armaria');
              }}
              testID="btn-import-weapon-cancel"
            >
              <Text style={styles.weaponChoiceCancelText}>Voltar</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL: Confirmação de Remoção de Arma no Agente */}
      <Modal
        visible={deleteAttackChoice !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setDeleteAttackChoice(null)}
      >
        <View style={styles.weaponChoiceOverlay}>
          <View style={styles.weaponChoiceCard}>
            <View style={styles.weaponChoiceHeader}>
              <Text style={styles.weaponChoiceTitle}>Remover Arma</Text>
              <TouchableOpacity
                onPress={() => setDeleteAttackChoice(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10 }}
            >
            <Text style={styles.weaponChoiceSub}>
              Deseja remover "{deleteAttackChoice?.name}" apenas da ficha de {activeChar?.name} ou também excluí-la da Armaria?
            </Text>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={async () => {
                if (!activeChar || !deleteAttackChoice) return;
                const target = deleteAttackChoice;
                setDeleteAttackChoice(null);
                await removeAttackFromCharacter(activeChar.id, target.id, {
                  alsoDeleteFromArmory: false,
                });
              }}
              testID="btn-delete-attack-agent-only"
            >
              <Ionicons name="person-remove-outline" size={18} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>Remover só do Agente</Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Remove o ataque e os itens vinculados desta ficha, mantendo a arma na Armaria.
                </Text>
              </View>
            </TouchableOpacity>

            {deleteAttackChoice?.customWeaponId ? (
              <TouchableOpacity
                style={[styles.weaponChoiceBtn, { borderColor: 'rgba(239, 68, 68, 0.45)', backgroundColor: 'rgba(239, 68, 68, 0.08)' }]}
                onPress={async () => {
                  if (!activeChar || !deleteAttackChoice) return;
                  const target = deleteAttackChoice;
                  setDeleteAttackChoice(null);
                  await removeAttackFromCharacter(activeChar.id, target.id, {
                    alsoDeleteFromArmory: true,
                  });
                }}
                testID="btn-delete-attack-and-armory"
              >
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.weaponChoiceBtnTitle, { color: '#EF4444' }]}>
                    Remover do Agente e da Armaria
                  </Text>
                  <Text style={styles.weaponChoiceBtnDesc}>
                    Exclui permanentemente a arma da Armaria e desvincula de todos os agentes que a utilizam.
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={styles.weaponChoiceCancelBtn}
              onPress={() => setDeleteAttackChoice(null)}
              testID="btn-delete-attack-cancel"
            >
              <Text style={styles.weaponChoiceCancelText}>Cancelar</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL: Nova Habilidade Manual                                */}
      {/* ============================================================ */}
      <Modal
        visible={abilityModalVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setAbilityModalVisible(false)}
      >
        <View style={styles.modalWrap}>
          <View
            style={[
              styles.modalHeader,
              { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 14) },
            ]}
          >
            <Text style={styles.modalTitle} numberOfLines={1}>Nova Habilidade ou Ritual</Text>
            <TouchableOpacity onPress={() => setAbilityModalVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom + 24, 34), gap: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Seletor de Categoria */}
            <View>
              <Text style={styles.fieldLabel}>Tipo de Habilidade</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {[
                  { id: 'trilha', label: 'Habilidade de Trilha', type: 'habilidade' as const },
                  { id: 'classe', label: 'Poder de Classe', type: 'poder' as const },
                  { id: 'paranormal', label: 'Poder Paranormal', type: 'poder' as const },
                  { id: 'ritual', label: 'Ritual', type: 'ritual' as const },
                ].map((item) => {
                  const active = abSubCategory === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.rankPill,
                        active && (item.id === 'paranormal' ? { backgroundColor: '#8B5CF6', borderColor: '#8B5CF6' } : styles.rankPillActive),
                      ]}
                      onPress={() => {
                        setAbSubCategory(item.id as any);
                        setAbType(item.type);
                      }}
                    >
                      <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Elemento quando Paranormal ou Ritual */}
            {(abSubCategory === 'paranormal' || abSubCategory === 'ritual') && (
              <View>
                <Text style={styles.fieldLabel}>Elemento Paranormal</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'].map((el) => {
                    const active = abElement === el;
                    return (
                      <TouchableOpacity
                        key={el}
                        style={[styles.rankPill, active && { backgroundColor: '#8B5CF6', borderColor: '#8B5CF6' }]}
                        onPress={() => setAbElement(el)}
                      >
                        <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>{el}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Atalho para importar do Compêndio */}
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: colors.surfaceElevated,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                alignSelf: 'flex-start',
              }}
              onPress={() => {
                setAbilityModalVisible(false);
                setPickerSearch('');
                if (abSubCategory === 'paranormal') {
                  setCompendiumFilterTab('paranormal_powers');
                } else if (abSubCategory === 'classe') {
                  setCompendiumFilterTab('class_powers');
                } else if (abSubCategory === 'ritual') {
                  setCompendiumFilterTab('rituals');
                } else {
                  setCompendiumFilterTab('all');
                }
                setPickerModalType('link_compendium');
              }}
            >
              <Ionicons name="book-outline" size={14} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                Ou escolher diretamente do Compêndio
              </Text>
            </TouchableOpacity>

            <View>
              <Text style={styles.fieldLabel}>Nome</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Ataque Especial"
                placeholderTextColor={colors.textMuted}
                value={abName}
                onChangeText={setAbName}
              />
            </View>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Custo em PE</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 2 PE ou Passivo"
                  placeholderTextColor={colors.textMuted}
                  value={abCost}
                  onChangeText={setAbCost}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Origem / Página</Text>
                <TextInput
                  style={styles.input}
                  placeholder={
                    abSubCategory === 'paranormal'
                      ? 'Poder Paranormal'
                      : abSubCategory === 'classe'
                      ? 'Poder de Classe'
                      : 'Ex: NEX 10%, Trilha'
                  }
                  placeholderTextColor={colors.textMuted}
                  value={abOrigin}
                  onChangeText={setAbOrigin}
                />
              </View>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Descrição Completa</Text>
              <TextInput
                style={[styles.input, styles.roleplayArea]}
                multiline
                placeholder="Efeito detalhado da habilidade..."
                placeholderTextColor={colors.textMuted}
                value={abDesc}
                onChangeText={setAbDesc}
              />
            </View>

            <TouchableOpacity style={styles.saveHeaderBtnLarge} onPress={handleSaveAbility}>
              <Text style={styles.saveHeaderBtnText}>Salvar Habilidade</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL UNIFICADO: Criar / Editar Item no Inventário           */}
      {/* ============================================================ */}
      <ItemEditorModal
        visible={itemEditorVisible}
        onClose={() => {
          setItemEditorVisible(false);
          setEditingInventoryItem(null);
          setDraftCompendiumCatalogItem(null);
        }}
        mode="character"
        initialInventoryItem={editingInventoryItem}
        draftCatalogItem={draftCompendiumCatalogItem}
        onSave={handleSaveUnifiedItem}
      />

      {/* MODAL: Escolha ao Importar Item do Depósito (Vinculado vs Duplicado) */}
      <Modal
        visible={importChoiceItem !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setImportChoiceItem(null)}
      >
        <View style={styles.weaponChoiceOverlay}>
          <View style={styles.weaponChoiceCard}>
            <View style={styles.weaponChoiceHeader}>
              <Text style={styles.weaponChoiceTitle}>Importar do Depósito</Text>
              <TouchableOpacity
                onPress={() => setImportChoiceItem(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10 }}
            >
            <Text style={styles.weaponChoiceSub}>
              Como deseja adicionar "{importChoiceItem?.name}" à ficha de {activeChar?.name}?
            </Text>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => handleConfirmImportDepotItem('shared')}
              testID="btn-import-item-shared"
            >
              <Ionicons name="link" size={18} color="#38BDF8" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>Usar o Mesmo (Vinculado)</Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Alterações neste item no Depósito atualizam automaticamente esta ficha.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => handleConfirmImportDepotItem('duplicate')}
              testID="btn-import-item-duplicate"
            >
              <Ionicons name="copy-outline" size={18} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>
                  Duplicar ({importChoiceItem?.name} ({activeChar?.name || 'Agente'}))
                </Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Cria uma cópia independente no Depósito para este agente.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceCancelBtn}
              onPress={() => {
                setImportChoiceItem(null);
                setPickerModalType('add_item_depot');
              }}
            >
              <Text style={styles.weaponChoiceCancelText}>Voltar</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL: Aplicar Cura / Temporário em Mim vs Em Aliado */}
      <Modal
        visible={healChoiceModal !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setHealChoiceModal(null)}
      >
        <View style={styles.weaponChoiceOverlay}>
          <View style={styles.weaponChoiceCard}>
            <View style={styles.weaponChoiceHeader}>
              <Text style={styles.weaponChoiceTitle}>
                Usar {healChoiceModal?.item.name}
              </Text>
              <TouchableOpacity
                onPress={() => setHealChoiceModal(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10 }}
            >
            <Text style={styles.weaponChoiceSub}>
              {healChoiceModal?.mechanic.label}
              {healChoiceModal?.mechanic.formula ? ` (${healChoiceModal.mechanic.formula})` : ''}
              {healChoiceModal?.mechanic.flatValue ? ` (+${healChoiceModal.mechanic.flatValue})` : ''}
              . Onde deseja aplicar o efeito?
            </Text>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => {
                if (!healChoiceModal) return;
                const target = healChoiceModal;
                setHealChoiceModal(null);
                void handleExecuteItemMechanic(target.item, target.mechanic, 'self');
              }}
              testID="btn-heal-choice-self"
            >
              <Ionicons name="person" size={18} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>Aplicar em Mim ({activeChar?.name})</Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Rola os dados, soma diretamente nos seus pontos atuais/temporários e consome 1 uso.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceBtn}
              onPress={() => {
                if (!healChoiceModal) return;
                const target = healChoiceModal;
                setHealChoiceModal(null);
                void handleExecuteItemMechanic(target.item, target.mechanic, 'ally');
              }}
              testID="btn-heal-choice-ally"
            >
              <Ionicons name="people" size={18} color="#38BDF8" />
              <View style={{ flex: 1 }}>
                <Text style={styles.weaponChoiceBtnTitle}>Aplicar em Aliado (Apenas Rolar)</Text>
                <Text style={styles.weaponChoiceBtnDesc}>
                  Rola o resultado na tela e na mesa virtual para o aliado, consumindo 1 uso sem alterar seus pontos.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.weaponChoiceCancelBtn}
              onPress={() => setHealChoiceModal(null)}
            >
              <Text style={styles.weaponChoiceCancelText}>Cancelar</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL: Seletor de Origem, Classe, Trilha ou Armas            */}
      {/* ============================================================ */}
      <Modal
        visible={pickerModalType !== null}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          setPickerModalType(null);
          setDedoPowerPickerItemId(null);
        }}
      >
        <View style={styles.modalWrap}>
          <View
            style={[
              styles.modalHeader,
              { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 14) },
            ]}
          >
            <Text style={styles.modalTitle} numberOfLines={1}>
              {pickerModalType === 'origin'
                ? 'Selecionar Origem'
                : pickerModalType === 'class'
                ? 'Selecionar Classe'
                : pickerModalType === 'track'
                ? 'Selecionar Trilha'
                : pickerModalType === 'add_weapon_armaria'
                ? 'Vincular da Armaria'
                : pickerModalType === 'add_weapon_compendium'
                ? 'Vincular do Compêndio'
                : pickerModalType === 'add_item_depot'
                ? 'Importar do Depósito'
                : pickerModalType === 'add_item_compendium'
                ? 'Adicionar Item do Compêndio'
                : pickerModalType === 'dedo_paranormal_power'
                ? 'Vincular Poder Paranormal (Dedo Decepado)'
                : 'Selecionar do Compêndio'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setPickerModalType(null);
                setDedoPowerPickerItemId(null);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[
              styles.input,
              {
                margin: 14,
                marginBottom:
                  pickerModalType === 'link_compendium' || pickerModalType === 'add_item_compendium'
                    ? 6
                    : 14,
              },
            ]}
            placeholder="Filtrar por nome..."
            placeholderTextColor={colors.textMuted}
            value={pickerSearch}
            onChangeText={setPickerSearch}
          />

          {pickerModalType === 'add_item_compendium' && (
            <HorizontalScrollView indicatorPaddingHorizontal={14} containerStyle={{ flexGrow: 0, paddingVertical: 2 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 4, alignItems: 'center' }}>
              {(
                [
                  { id: 'all', label: `Todos (${curatedCompendiumItems.length})` },
                  { id: 'cura', label: 'Cura' },
                  { id: 'acessorio', label: 'Acessório' },
                  { id: 'explosivo', label: 'Explosivo' },
                  { id: 'operacional', label: 'Operacional' },
                  { id: 'paranormal', label: 'Paranormal' },
                  { id: 'amaldicoado', label: 'Amaldiçoado' },
                  { id: 'protecao', label: 'Proteção' },
                ] as const
              ).map((tab) => {
                const active = itemCompendiumFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.rankPill, active && styles.rankPillActive]}
                    onPress={() => setItemCompendiumFilter(tab.id)}
                  >
                    <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          )}

          {pickerModalType === 'link_compendium' && (
            <HorizontalScrollView indicatorPaddingHorizontal={14} containerStyle={{ flexGrow: 0, paddingVertical: 2 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 4, alignItems: 'center' }}>
              {[
                { id: 'all', label: 'Todos' },
                { id: 'class_powers', label: 'Poderes de Classe' },
                { id: 'paranormal_powers', label: 'Poderes Paranormais' },
                { id: 'rituals', label: 'Rituais' },
                { id: 'items', label: 'Itens & Armas' },
                { id: 'mascarados', label: 'Mascarados & Aliados' },
              ].map((tab) => {
                const active = compendiumFilterTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[
                      styles.rankPill,
                      active && (tab.id === 'paranormal_powers' ? { backgroundColor: '#8B5CF6', borderColor: '#8B5CF6' } : styles.rankPillActive),
                    ]}
                    onPress={() => setCompendiumFilterTab(tab.id as any)}
                  >
                    <Text style={[styles.rankPillText, active && styles.rankPillTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          )}

          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom + 24, 40), gap: 8 }}
            keyboardShouldPersistTaps="handled"
          >
            {pickerModalType === 'add_weapon_armaria' ? (
              customWeapons.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>Nenhuma arma na Armaria</Text>
                  <Text style={styles.emptySub}>
                    Acesse a aba "Armaria" para criar armas modificadas (como Fuzil com Mira Laser ou Katana Sanguinária).
                  </Text>
                </View>
              ) : (
                customWeapons
                  .filter((w) => w.name.toLowerCase().includes(pickerSearch.toLowerCase()))
                  .map((w) => {
                    const openArmariaPreview = () =>
                      openRecordPreview({
                        target: { kind: 'custom_weapon', weapon: w },
                        primaryAction: {
                          label: 'Equipar na Ficha',
                          onPress: () => handleAddWeaponFromArmaria(w),
                        },
                      });
                    return (
                      <TouchableOpacity
                        key={w.id}
                        style={styles.pickerItem}
                        onPress={() => handleAddWeaponFromArmaria(w)}
                        onLongPress={openArmariaPreview}
                        delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickerItemTitle}>{w.name}</Text>
                          <Text style={styles.pickerItemSub}>
                            Dano: {w.finalDamage} • Crítico: {w.finalCritical} • Cat {w.finalCategory}
                            {w.ammoCategory && w.ammoCategory !== '—' && w.weaponType !== 'Corpo a corpo' ? ` • Balas Cat ${w.ammoCategory}` : ''} • {w.specialRules}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <TouchableOpacity
                            onPress={(e) => {
                              e.stopPropagation?.();
                              openArmariaPreview();
                            }}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
                          </TouchableOpacity>
                          <Ionicons name="add-circle" size={22} color={colors.primary} />
                        </View>
                      </TouchableOpacity>
                    );
                  })
              )
            ) : pickerModalType === 'add_weapon_compendium' ? (
              compendiumWeapons
                .filter((w) => w.name.toLowerCase().includes(pickerSearch.toLowerCase()))
                .slice(0, 80)
                .map((w) => {
                  const openCompWeaponPreview = () =>
                    openEntityPreview(w, {
                      primaryAction: {
                        label: 'Equipar na Ficha',
                        onPress: () => handleAddWeaponFromCompendium(w),
                      },
                    });
                  return (
                    <TouchableOpacity
                      key={w.id}
                      style={styles.pickerItem}
                      onPress={() => handleAddWeaponFromCompendium(w)}
                      onLongPress={openCompWeaponPreview}
                      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pickerItemTitle}>{w.name}</Text>
                        <Text style={styles.pickerItemSub}>
                          {w.subCategory} • Dano: {w.damage} • Crítico: {w.critical} • Cat {w.itemCategory || '0'}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openCompWeaponPreview();
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                        <Ionicons name="add-circle" size={22} color={colors.primary} />
                      </View>
                    </TouchableOpacity>
                  );
                })
            ) : pickerModalType === 'add_item_depot' ? (
              customItems.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>Nenhum item no Depósito</Text>
                  <Text style={styles.emptySub}>
                    Crie itens na aba "Armaria ➔ Itens & Acessórios" ou salve um item marcando "Salvar também no Depósito".
                  </Text>
                </View>
              ) : (
                customItems
                  .filter((it) => it.name.toLowerCase().includes(pickerSearch.toLowerCase()))
                  .map((it) => (
                    <TouchableOpacity
                      key={it.id}
                      style={styles.pickerItem}
                      onPress={() => {
                        setPickerModalType(null);
                        setImportChoiceItem(it);
                      }}
                      testID={`picker-depot-item-${it.id}`}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pickerItemTitle}>{it.name}</Text>
                        <Text style={styles.pickerItemSub}>
                          Cat {it.finalCategory} • {formatSpacesLabel(it.finalSpaces)} esp. • {it.itemType.toUpperCase()}
                          {it.targetSkill ? ` • +${it.skillBonus || 2} ${it.targetSkill}` : ''}
                        </Text>
                        {it.mechanics && it.mechanics.length > 0 ? (
                          <Text style={[styles.pickerItemSub, { color: '#38BDF8', marginTop: 2 }]}>
                            Mecânicas: {it.mechanics.map((m) => m.label).join(', ')}
                          </Text>
                        ) : null}
                      </View>
                      <Ionicons name="add-circle" size={22} color={colors.primary} />
                    </TouchableOpacity>
                  ))
              )
            ) : pickerModalType === 'add_item_compendium' ? (
              curatedCompendiumItems
                .filter((it) => {
                  if (itemCompendiumFilter !== 'all' && it.subCategoryGroup !== itemCompendiumFilter) {
                    return false;
                  }
                  if (!pickerSearch.trim()) return true;
                  const q = pickerSearch.trim().toLowerCase();
                  return (
                    it.name.toLowerCase().includes(q) ||
                    it.description.toLowerCase().includes(q) ||
                    it.bookTitle.toLowerCase().includes(q)
                  );
                })
                .map((it: CuratedCompendiumItem) => (
                  <TouchableOpacity
                    key={it.id}
                    style={[
                      styles.pickerItem,
                      { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
                    ]}
                    onPress={async () => {
                      const invItem = buildInventoryItemFromCuratedItem(it);
                      await updateActiveChar({
                        inventory: [...(activeChar.inventory || []), invItem],
                      });
                      setPickerModalType(null);
                    }}
                    onLongPress={() => {
                      if (it.sourceEntity) {
                        openEntityPreview(it.sourceEntity);
                      }
                    }}
                    delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                    testID={`picker-comp-item-${it.id}`}
                  >
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={styles.pickerItemTitle}>{it.name}</Text>
                        <View style={styles.invSpacesBadge}>
                          <Text style={styles.invSpacesText}>
                            Cat {it.category} • {formatSpacesLabel(it.spaces)} esp.
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.pickerItemSub}>
                        {it.bookTitle}
                        {it.pageNumber ? ` p. ${it.pageNumber}` : ''} • {it.subCategoryGroup.toUpperCase()}
                      </Text>
                      {it.mechanics.length > 0 ? (
                        <Text style={[styles.pickerItemSub, { color: colors.success, marginTop: 2 }]}>
                          ⚡ {it.mechanics.map((m) => `${m.label}${m.formula ? ` (${m.formula})` : ''}`).join(' • ')}
                        </Text>
                      ) : null}
                      {it.description ? (
                        <Text style={[styles.pickerItemSub, { marginTop: 2 }]} numberOfLines={2}>
                          {it.description}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: 6,
                      }}
                    >
                      <TouchableOpacity
                        style={[
                          styles.depotMiniBtn,
                          {
                            borderColor: colors.elements.Energia.border,
                            backgroundColor: colors.elements.Energia.bg,
                          },
                        ]}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          const catalogItem = buildCatalogItemFromCuratedItem(it);
                          setEditingInventoryItem(null);
                          setDraftCompendiumCatalogItem(catalogItem);
                          setPickerModalType(null);
                          setItemEditorVisible(true);
                        }}
                        testID={`picker-comp-item-customize-${it.id}`}
                      >
                        <Ionicons name="sparkles-outline" size={12} color={colors.elements.Energia.text} />
                        <Text style={[styles.depotMiniBtnText, { color: colors.elements.Energia.text }]}>
                          Personalizar
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.depotMiniBtn}
                        onPress={async (e) => {
                          e.stopPropagation?.();
                          const catalogItem = buildCatalogItemFromCuratedItem(it);
                          await equipCatalogItemToCharacter(catalogItem, activeChar.id, {
                            mode: 'shared',
                            quantity: 1,
                          });
                          setPickerModalType(null);
                          showAlert(
                            'Adicionado à Ficha & Depósito',
                            `"${catalogItem.name}" foi salvo no Depósito e equipado em ${activeChar.name}!`
                          );
                        }}
                        testID={`picker-comp-item-depot-${it.id}`}
                      >
                        <Ionicons name="briefcase-outline" size={12} color={colors.elements.Medo.text} />
                        <Text style={styles.depotMiniBtnText}>+ Depósito</Text>
                      </TouchableOpacity>
                      <Ionicons name="add-circle" size={22} color={colors.primary} />
                    </View>
                  </TouchableOpacity>
                ))
            ) : (
              (() => {
                let baseList =
                  pickerModalType === 'origin'
                    ? originsList
                    : pickerModalType === 'class'
                    ? classesList
                    : pickerModalType === 'track'
                    ? tracksList
                    : equipableEntities;

                if (pickerModalType === 'dedo_paranormal_power') {
                  baseList = baseList.filter((e) => {
                    const sub = (e.subCategory || '').toLowerCase();
                    const isClass =
                      sub.includes('combatente') ||
                      sub.includes('especialista') ||
                      sub.includes('ocultista');
                    return (
                      e.category === 'power' &&
                      (sub.includes('paranormal') || (!isClass && e.element && e.element !== 'Nenhum'))
                    );
                  });
                } else if (pickerModalType === 'link_compendium') {
                  if (compendiumFilterTab === 'class_powers') {
                    baseList = baseList.filter((e) => {
                      const sub = (e.subCategory || '').toLowerCase();
                      return (
                        e.category === 'power' &&
                        (sub.includes('combatente') ||
                          sub.includes('especialista') ||
                          sub.includes('ocultista') ||
                          sub.includes('geral') ||
                          sub.includes('intenção') ||
                          sub.includes('intencao'))
                      );
                    });
                  } else if (compendiumFilterTab === 'paranormal_powers') {
                    baseList = baseList.filter((e) => {
                      const sub = (e.subCategory || '').toLowerCase();
                      const isClass = sub.includes('combatente') || sub.includes('especialista') || sub.includes('ocultista');
                      return e.category === 'power' && (sub.includes('paranormal') || (!isClass && e.element && e.element !== 'Nenhum'));
                    });
                  } else if (compendiumFilterTab === 'rituals') {
                    baseList = baseList.filter((e) => e.category === 'ritual');
                  } else if (compendiumFilterTab === 'items') {
                    baseList = baseList.filter((e) => e.category === 'item' || e.category === 'weapon');
                  } else if (compendiumFilterTab === 'mascarados') {
                    baseList = baseList.filter((e) => {
                      const sub = (e.subCategory || '').toLowerCase();
                      const nm = (e.name || '').toLowerCase();
                      return (
                        sub.includes('intenção') ||
                        sub.includes('intencao') ||
                        sub.includes('aliado') ||
                        e.bookId === 'arquivos_secretos_02' ||
                        nm.includes('máscara') ||
                        nm.includes('mascara') ||
                        nm.includes('colosso')
                      );
                    });
                  }
                }

                return baseList
                  .filter((e) => e.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()))
                  .slice(0, 80)
                  .map((item) => {
                    const isNoPrereq = !item.prerequisite || item.prerequisite === 'Nenhum' || item.prerequisite === '—';
                    const prereqStatus = isNoPrereq
                      ? { met: true, details: 'Nenhum', unmetDetails: [] as string[] }
                      : checkPrerequisite(item.prerequisite, activeChar, getEntityById);

                    const applyPickerItem = async () => {
                      const applyPassiveAndVitalsDelta = (
                        tempChar: CharacterSheet,
                        sourceEntity?: CompendiumEntity
                      ) => {
                        const prevVitals = calculateCharacterVitals(activeChar, getEntityById);
                        const prevPassive = extractPassiveAbilitySkillAndDefenseBonuses(
                          activeChar,
                          getEntityById
                        );
                        const nextVitals = calculateCharacterVitals(tempChar, getEntityById);
                        const nextPassive = extractPassiveAbilitySkillAndDefenseBonuses(
                          tempChar,
                          getEntityById
                        );

                        const pvDelta = nextVitals.pvMax - prevVitals.pvMax;
                        const peDelta = nextVitals.peMax - prevVitals.peMax;
                        const sanDelta = nextVitals.sanMax - prevVitals.sanMax;
                        const pdDelta = nextVitals.pdMax - prevVitals.pdMax;

                        const nextPvMax = Math.max(1, (activeChar.pvMax || 1) + pvDelta);
                        const nextPeMax = Math.max(1, (activeChar.peMax || 1) + peDelta);
                        const nextSanMax = Math.max(1, (activeChar.sanMax || 1) + sanDelta);
                        const basePdMax = activeChar.pdMax ?? prevVitals.pdMax;
                        const nextPdMax = Math.max(1, basePdMax + pdDelta);

                        let updatedSkills = { ...(activeChar.skills || {}) };
                        const adjustedPassiveSkills = new Set<string>();
                        const allSkillKeys = new Set([
                          ...Object.keys(prevPassive.skillBonuses),
                          ...Object.keys(nextPassive.skillBonuses),
                        ]);

                        for (const skName of allSkillKeys) {
                          const delta =
                            (nextPassive.skillBonuses[skName] || 0) -
                            (prevPassive.skillBonuses[skName] || 0);
                          if (delta !== 0) {
                            adjustedPassiveSkills.add(skName);
                            const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
                            updatedSkills[skName] = {
                              ...existing,
                              degree: existing.degree || 0,
                              bonus: (existing.bonus || 0) + delta,
                            };
                          }
                        }

                        if (sourceEntity) {
                          const grants = extractCanonicalSkillGrants(
                            sourceEntity.description || sourceEntity.summary,
                            sourceEntity.name,
                            updatedSkills
                          );
                          for (const skName of grants) {
                            if (adjustedPassiveSkills.has(skName)) {
                              // Bônus numérico passivo já aplicado via nextPassive; garante grau Treinado caso destreinada
                              const existing = updatedSkills[skName] || { degree: 0, bonus: 0 };
                              if ((existing.degree || 0) === 0) {
                                updatedSkills[skName] = { ...existing, degree: 5 };
                              }
                            } else {
                              updatedSkills = applyCanonicalSkillGrant(updatedSkills, skName);
                            }
                          }
                        }

                        return {
                          pvMax: nextPvMax,
                          pvCurrent: Math.max(0, Math.min(nextPvMax, (activeChar.pvCurrent || 0) + pvDelta)),
                          peMax: nextPeMax,
                          peCurrent: Math.max(0, Math.min(nextPeMax, (activeChar.peCurrent || 0) + peDelta)),
                          sanMax: nextSanMax,
                          sanCurrent: Math.max(0, Math.min(nextSanMax, (activeChar.sanCurrent || 0) + sanDelta)),
                          ...(activeChar.useDeterminationPoints
                            ? {
                                pdMax: nextPdMax,
                                pdCurrent: Math.max(
                                  0,
                                  Math.min(nextPdMax, (activeChar.pdCurrent ?? basePdMax) + pdDelta)
                                ),
                              }
                            : {}),
                          peRound: nextVitals.peRound,
                          dtRituals: nextVitals.dtRituals,
                          skills: updatedSkills,
                        };
                      };

                      if (pickerModalType === 'origin') {
                        const patch = applyPassiveAndVitalsDelta(
                          { ...activeChar, originId: item.id },
                          item
                        );
                        await updateActiveChar({
                          originId: item.id,
                          ...patch,
                        });
                      } else if (pickerModalType === 'class') {
                        const patch = applyPassiveAndVitalsDelta({
                          ...activeChar,
                          classId: item.id,
                        });
                        await updateActiveChar({
                          classId: item.id,
                          ...patch,
                        });
                      } else if (pickerModalType === 'track') {
                        const patch = applyPassiveAndVitalsDelta({
                          ...activeChar,
                          trackId: item.id,
                        });
                        await updateActiveChar({
                          trackId: item.id,
                          ...patch,
                        });
                      } else if (pickerModalType === 'dedo_paranormal_power') {
                        const targetDedoItem = (activeChar.inventory || []).find(
                          (invIt) => invIt.id === dedoPowerPickerItemId
                        );
                        const prevLinkedPowerId = targetDedoItem?.linkedParanormalPowerId;
                        const nextInv = (activeChar.inventory || []).map((invIt) =>
                          invIt.id === dedoPowerPickerItemId
                            ? {
                                ...invIt,
                                linkedParanormalPowerId: item.id,
                                linkedParanormalPowerName: item.name,
                              }
                            : invIt
                        );
                        const stillReferencedElsewhere =
                          Boolean(prevLinkedPowerId) &&
                          prevLinkedPowerId !== item.id &&
                          nextInv.some((invIt) => invIt.linkedParanormalPowerId === prevLinkedPowerId);
                        let nextEntityIds = activeChar.entityIds.filter(
                          (eid) =>
                            !prevLinkedPowerId ||
                            prevLinkedPowerId === item.id ||
                            stillReferencedElsewhere ||
                            eid !== prevLinkedPowerId
                        );
                        if (!nextEntityIds.includes(item.id)) {
                          nextEntityIds = [...nextEntityIds, item.id];
                        }
                        const patch = applyPassiveAndVitalsDelta(
                          { ...activeChar, entityIds: nextEntityIds, inventory: nextInv },
                          item
                        );
                        await updateActiveChar({
                          entityIds: nextEntityIds,
                          inventory: nextInv,
                          ...patch,
                        });
                        setDedoPowerPickerItemId(null);
                      } else if (pickerModalType === 'link_compendium') {
                        if (!activeChar.entityIds.includes(item.id)) {
                          const nextEntityIds = [...activeChar.entityIds, item.id];
                          const patch = applyPassiveAndVitalsDelta(
                            { ...activeChar, entityIds: nextEntityIds },
                            item
                          );
                          await updateActiveChar({
                            entityIds: nextEntityIds,
                            ...patch,
                          });
                        }
                      }
                      setPickerModalType(null);
                    };

                    const selectPickerItem = () => {
                      if (pickerModalType === 'link_compendium' && !prereqStatus.met) {
                        confirmUnmetPrerequisites(
                          item.name,
                          prereqStatus.unmetDetails || prereqStatus.details,
                          () => {
                            void applyPickerItem();
                          }
                        );
                        return;
                      }
                      void applyPickerItem();
                    };

                    const openPickerPreview = () =>
                      openEntityPreview(item, {
                        primaryAction: {
                          label:
                            pickerModalType === 'link_compendium'
                              ? 'Vincular à Ficha'
                              : 'Escolher este Registro',
                          onPress: () => {
                            void selectPickerItem();
                          },
                        },
                      });

                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.pickerItem}
                        onPress={selectPickerItem}
                        onLongPress={openPickerPreview}
                        delayLongPress={DEFAULT_LONG_PRESS_DELAY}
                      >
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={styles.pickerItemTitle}>{item.name}</Text>
                            {Boolean(item.prerequisite) && (
                              <View
                                style={[
                                  styles.pickerPrereqBadge,
                                  isNoPrereq
                                    ? { backgroundColor: colors.surfaceElevated, borderColor: colors.border }
                                    : prereqStatus.met
                                    ? { backgroundColor: 'rgba(34, 197, 94, 0.12)', borderColor: 'rgba(34, 197, 94, 0.35)' }
                                    : { backgroundColor: 'rgba(239, 68, 68, 0.12)', borderColor: 'rgba(239, 68, 68, 0.4)' },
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
                                  size={10}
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
                                    styles.pickerPrereqText,
                                    {
                                      color: isNoPrereq
                                        ? colors.textMuted
                                        : prereqStatus.met
                                        ? '#22C55E'
                                        : '#EF4444',
                                    },
                                  ]}
                                >
                                  {isNoPrereq
                                    ? 'Pré-req: Nenhum'
                                    : prereqStatus.met
                                    ? `Pré-req: ${item.prerequisite} (Atendido)`
                                    : `Pré-req: ${item.prerequisite} (${prereqStatus.details})`}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.pickerItemSub}>
                            {item.subCategory} • {item.bookTitle} • {item.summary}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openPickerPreview();
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  });
              })()
            )}
          </ScrollView>
        </View>
      </Modal>

      <PrintSheetModal
        visible={printModalVisible}
        character={printingChar || activeChar}
        originEntity={originObj}
        classEntity={classObj}
        trackEntity={trackObj}
        onClose={() => {
          setPrintModalVisible(false);
          setPrintingChar(null);
        }}
      />

      {ritualBatchModalState.visible && (
        <RitualCardsBatchPrintModal
          visible={ritualBatchModalState.visible}
          onClose={() =>
            setRitualBatchModalState((prev) => ({ ...prev, visible: false }))
          }
          initialSelectedIds={ritualBatchModalState.initialIds}
          extraRituals={ritualBatchModalState.extraRituals}
          contextTitle={activeChar ? `Agente: ${activeChar.name}` : undefined}
        />
      )}

      <CreateAgentModal
        visible={createAgentModalVisible}
        onClose={() => setCreateAgentModalVisible(false)}
        onFinish={handleFinishAssistedAgent}
        userProfile={userProfile}
        originsList={originsList}
        classesList={classesList}
        ritualsList={ritualsList}
      />

      <LevelUpModal
        visible={levelUpModalVisible}
        character={activeChar}
        classEntity={classObj}
        trackEntity={trackObj}
        allTracksList={tracksList}
        allPowersList={powersList}
        allRitualsList={ritualsList}
        userProfile={userProfile}
        onClose={() => setLevelUpModalVisible(false)}
        onApplyLevelUp={handleApplyLevelUp}
      />

      <RecalculateStatsModal
        visible={recalculateModalVisible}
        character={activeChar}
        getEntityById={getEntityById}
        customWeapons={customWeapons}
        onClose={() => setRecalculateModalVisible(false)}
        onApply={handleApplyRecalculate}
      />

      <ProtectionModal
        visible={protectionModalVisible}
        character={activeChar}
        onClose={() => setProtectionModalVisible(false)}
        onApply={handleApplyProtections}
      />

      <InterludeModal
        visible={interludeModalVisible}
        character={activeChar}
        effectiveStats={effectiveStats}
        getEntityById={getEntityById}
        onClose={() => setInterludeModalVisible(false)}
        onApply={handleApplyInterlude}
      />

      <ConditionsModal
        visible={conditionsModalVisible}
        activeConditionIds={activeChar.activeConditions || []}
        onChangeConditions={(nextIds) => updateActiveChar({ activeConditions: nextIds })}
        onClose={() => setConditionsModalVisible(false)}
      />

      {/* Modal de Compartilhamento de Ficha de Agente */}
      <Modal
        visible={shareModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setShareModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12, maxHeight: '85%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '900', color: colors.text }}>Compartilhar Agente</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                  {sharingChar ? formatAgentSummary(sharingChar) : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShareModalVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18 }}>
              Envie este código para o Mestre da sua campanha. Ele poderá vincular sua ficha à mesa na <Text style={{ color: colors.primary, fontWeight: '800' }}>Aba de Mestre</Text> colando este código!
            </Text>

            <View style={{ backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
              <TextInput
                style={{ color: colors.text, fontSize: 12, minHeight: 90, textAlignVertical: 'top' }}
                multiline
                editable={false}
                selectTextOnFocus
                value={sharingChar ? encodeAgentShareCode(sharingChar) : ''}
              />
            </View>

            {copiedCodeToast && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#10B98122', padding: 8, borderRadius: 8 }}>
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '800' }}>
                  Código copiado para a área de transferência!
                </Text>
              </View>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 }}
                onPress={() => setShareModalVisible(false)}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 13 }}>Fechar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}
                onPress={async () => {
                  if (!sharingChar) return;
                  const code = encodeAgentShareCode(sharingChar);
                  await copyToClipboard(code, `Ficha de ${sharingChar.name}`);
                  setCopiedCodeToast(true);
                }}
              >
                <Ionicons name="copy-outline" size={16} color="#FFF" />
                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 13 }}>Copiar Código</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const StatCounterRow: React.FC<{
  label: string;
  color: string;
  current: number;
  max: number;
  onChangeCurrent: (val: number) => void;
  onChangeMax?: (val: number) => void;
}> = ({ label, color, current, max, onChangeCurrent, onChangeMax }) => {
  const styles = useThemedStyles(createStyles);
  const [editingMax, setEditingMax] = useState(false);
  const [maxInputVal, setMaxInputVal] = useState(String(max));

  useEffect(() => {
    setMaxInputVal(String(max));
  }, [max]);

  return (
    <View style={styles.statCounterWrap}>
      <View style={styles.statCounterRowTop}>
        <Text style={[styles.statCounterLabel, { color }]}>{label}</Text>
        {onChangeMax && (
          <TouchableOpacity
            style={styles.editMaxToggle}
            onPress={() => setEditingMax(!editingMax)}
            testID={`stat-edit-max-toggle-${label}`}
          >
            <Ionicons name={editingMax ? 'checkmark' : 'pencil'} size={12} color={color} />
            <Text style={[styles.editMaxToggleText, { color }]}>
              {editingMax ? 'Concluir' : 'Editar Máx'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.statCounterControls}>
        <TouchableOpacity style={styles.cntBtn} onPress={() => onChangeCurrent(current - 5)}>
          <Text style={styles.cntBtnText}>-5</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cntBtn} onPress={() => onChangeCurrent(current - 1)}>
          <Text style={styles.cntBtnText}>-1</Text>
        </TouchableOpacity>
        <Text style={styles.cntVal}>
          {current} / {max}
        </Text>
        <TouchableOpacity style={styles.cntBtn} onPress={() => onChangeCurrent(current + 1)}>
          <Text style={styles.cntBtnText}>+1</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cntBtn} onPress={() => onChangeCurrent(current + 5)}>
          <Text style={styles.cntBtnText}>+5</Text>
        </TouchableOpacity>
      </View>

      {editingMax && onChangeMax && (
        <View style={styles.editMaxBox}>
          <Text style={styles.editMaxLabel}>Valor Máximo Personalizado:</Text>
          <View style={styles.editMaxControls}>
            <TouchableOpacity
              style={styles.cntBtn}
              onPress={() => {
                const next = Math.max(1, max - 5);
                onChangeMax(next);
                setMaxInputVal(String(next));
              }}
            >
              <Text style={styles.cntBtnText}>-5</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cntBtn}
              onPress={() => {
                const next = Math.max(1, max - 1);
                onChangeMax(next);
                setMaxInputVal(String(next));
              }}
            >
              <Text style={styles.cntBtnText}>-1</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.editMaxInput}
              keyboardType="numeric"
              value={maxInputVal}
              onChangeText={(txt) => {
                setMaxInputVal(txt);
                const n = parseInt(txt, 10);
                if (!isNaN(n) && n >= 1) onChangeMax(n);
              }}
            />
            <TouchableOpacity
              style={styles.cntBtn}
              testID={`stat-edit-max-plus1-${label}`}
              onPress={() => {
                const next = max + 1;
                onChangeMax(next);
                setMaxInputVal(String(next));
              }}
            >
              <Text style={styles.cntBtnText}>+1</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cntBtn}
              onPress={() => {
                const next = max + 5;
                onChangeMax(next);
                setMaxInputVal(String(next));
              }}
            >
              <Text style={styles.cntBtnText}>+5</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

export const createStyles = (colors: ThemeColors, isDark?: boolean, visualStyle?: VisualStyleTokens) => {
  const onPrimary = visualStyle?.surfaces.onPrimary ?? getContrastingTextColor(colors.primary);
  const cardBg = visualStyle?.surfaces.cardBg ?? colors.surface;
  const headerBg = visualStyle?.surfaces.headerBg ?? colors.surface;
  const cardRadius = visualStyle?.radii.card ?? 14;
  const btnRadius = visualStyle?.radii.button ?? 10;
  const inputRadius = visualStyle?.radii.input ?? 10;
  const chipRadius = visualStyle?.radii.chip ?? 8;
  const displayFont = visualStyle?.fonts.display;
  const webGlass =
    Platform.OS === 'web' && visualStyle?.surfaces.webBackdropBlur
      ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
      : undefined;

  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 14,
    paddingBottom: 90,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  heading: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    ...(displayFont ? { fontFamily: displayFont } : {}),
  },
  subHeading: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
    maxWidth: 260,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: btnRadius,
  },
  newBtnText: {
    color: onPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: cardBg,
    borderRadius: cardRadius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    ...webGlass,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    ...(displayFont ? { fontFamily: displayFont } : {}),
  },
  emptySub: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  charCard: {
    backgroundColor: cardBg,
    borderRadius: cardRadius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    ...webGlass,
  },
  charCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    ...(displayFont ? { fontFamily: displayFont } : {}),
  },
  charMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  barsPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  barPill: {
    borderWidth: 1,
    borderRadius: visualStyle?.radii.badge ?? 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.surfaceElevated,
  },
  barPillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  cardPrintBtn: {
    padding: 6,
    borderRadius: btnRadius,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: headerBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    ...webGlass,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    marginRight: 10,
  },
  backBtnText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 13,
  },
  topBarActionsScroll: {
    minWidth: 0,
    flexShrink: 1,
    flexGrow: 0,
  },
  topBarRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
  },
  printHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: btnRadius,
  },
  printHeaderBtnText: {
    color: onPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  recalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: btnRadius,
  },
  recalcBtnText: {
    color: isDark === false ? colors.primary : '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
  },
  tabNavWrap: {
    backgroundColor: headerBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 6,
    ...webGlass,
  },
  tabNavContent: {
    paddingHorizontal: 14,
    gap: 8,
  },
  sheetTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: chipRadius,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetTabPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sheetTabPillText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  sheetTabPillTextActive: {
    color: onPrimary,
    fontWeight: '800',
  },
  sheetScroll: {
    padding: 14,
    paddingBottom: 100,
    gap: 12,
  },
  sectionCard: {
    backgroundColor: cardBg,
    borderRadius: cardRadius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    ...webGlass,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    ...(displayFont ? { fontFamily: displayFont } : {}),
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: inputRadius,
    paddingHorizontal: 11,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  selectorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectorBox: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 10,
  },
  selectorValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  attrsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  attrControlCard: {
    flex: 1,
    minWidth: 62,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    gap: 5,
  },
  attrCode: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
  },
  attrStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  attrNumber: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '900',
  },
  attrRollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  attrRollText: {
    color: isDark === false ? colors.primary : '#FCA5A5',
    fontSize: 10,
    fontWeight: '800',
  },
  statCounterWrap: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  statCounterRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statCounterLabel: {
    fontWeight: '800',
    fontSize: 13,
  },
  editMaxToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.surfaceHighlight,
  },
  editMaxToggleText: {
    fontSize: 10,
    fontWeight: '800',
  },
  editMaxBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    padding: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  editMaxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  editMaxControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editMaxInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    minWidth: 50,
    textAlign: 'center',
  },
  emptyActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
    width: '100%',
  },
  emptyActionCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
    alignItems: 'center',
  },
  emptyActionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyActionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  emptyActionDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  nexLevelUpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  nexLevelUpBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  nexQuickPlusBtn: {
    backgroundColor: colors.primary,
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCounterControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cntBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  cntBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  cntVal: {
    color: colors.text,
    fontWeight: '900',
    fontSize: 14,
    minWidth: 66,
    textAlign: 'center',
  },
  defenseCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  defenseBonusNum: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    minWidth: 26,
    textAlign: 'center',
  },
  totalDefenseBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  totalDefLabel: {
    color: '#10B981',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  totalDefVal: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '900',
  },
  totalDefFormula: {
    color: colors.textMuted,
    fontSize: 9,
    marginTop: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  addAttackButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  addAtkBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addAtkBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addAtkBtnGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  addAtkBtnText: {
    color: onPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  addAtkBtnGhostText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyAttackBox: {
    alignItems: 'center',
    padding: 24,
    gap: 6,
  },
  attackCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: visualStyle?.radii.cardCompact ?? 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
    marginTop: 6,
  },
  attackCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  attackCardName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
  },
  attackCategoryBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  attackCategoryBadgeText: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '800',
  },
  attackCardSub: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  attackStatsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  statPill: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 6,
    padding: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '800',
  },
  statValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  attackSpecialText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontStyle: 'italic',
  },
  attackRollsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rollAttackBtn: {
    flex: 1.2,
    minWidth: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  rollAttackBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  rollDamageBtn: {
    flex: 1,
    minWidth: 85,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  rollDamageBtnText: {
    color: isDark === false ? colors.primary : '#FCA5A5',
    fontSize: 10,
    fontWeight: '800',
  },
  rollCritBtn: {
    flex: 1,
    minWidth: 85,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#991B1B',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  rollCritBtnText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  rollCritMaxBtn: {
    flex: 1,
    minWidth: 92,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  rollCritMaxBtnText: {
    color: '#FEF08A',
    fontSize: 10,
    fontWeight: '900',
  },
  weaponChoiceOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  weaponChoiceCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
  },
  weaponChoiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  weaponChoiceTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  weaponChoiceSub: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  weaponChoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  weaponChoiceBtnTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  weaponChoiceBtnDesc: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  weaponChoiceCancelBtn: {
    marginTop: 2,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  weaponChoiceCancelText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  skillOfficialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingVertical: 6,
    gap: 6,
  },
  skillOfficialName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  skillAttr: {
    color: colors.textMuted,
    fontSize: 11,
  },
  skillCustomInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    color: colors.text,
    fontSize: 11,
    marginTop: 2,
  },
  degreeBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 32,
    minWidth: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  degreeText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  skillOtherBonusStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  skillOtherBonusText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
  },
  skillRollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  skillRollText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  dtRitualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  dtRitualBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.elements.Energia.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
  },
  dtRitualBadgeLabel: {
    color: colors.elements.Energia.text,
    fontSize: 9,
    fontWeight: '900',
  },
  dtRitualBadgeVal: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },
  dtRitualMaskSub: {
    color: colors.elements.Energia.text,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 1,
  },
  emptyHint: {
    color: colors.textMuted,
    fontSize: 12,
    marginVertical: 8,
  },
  abilityCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    padding: 10,
    gap: 4,
    marginTop: 6,
  },
  abilityCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  abilityCardName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  abilityCardOrigin: {
    color: colors.textMuted,
    fontSize: 11,
  },
  spendPeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  spendPeBtnText: {
    color: '#F59E0B',
    fontSize: 10,
    fontWeight: '800',
  },
  abilityCardDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  loadSummaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    padding: 12,
  },
  loadLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  loadValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  loadSub: {
    color: colors.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  itemLimitsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 4,
  },
  limitPill: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  limitLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  limitNum: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  invItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginTop: 6,
  },
  invItemName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  invItemCat: {
    color: colors.primary,
    fontSize: 11,
  },
  invItemDetails: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  invSpacesBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  invSpacesText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  roleplayArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  notesArea: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  modalWrap: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web' ? { maxWidth: 640, alignSelf: 'center' as const } : {}),
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    marginRight: 8,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  saveHeaderBtnLarge: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  saveHeaderBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
  },
  pickerItemTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  pickerItemSub: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  pickerPrereqBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
  },
  pickerPrereqText: {
    fontSize: 10,
    fontWeight: '700',
  },
  rankPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankPillActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  rankPillText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  rankPillTextActive: {
    color: colors.text,
    fontWeight: '800',
  },
  defenseAssistantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    flexShrink: 0,
  },
  defenseAssistantBtnText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  nonProficientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  nonProficientBadgeText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: '800',
  },
  protectionPenaltyWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  protectionPenaltyWarningText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  clothingSummaryCard: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: '#A855F7',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    gap: 8,
  },
  clothingSummaryTitle: {
    color: '#A855F7',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  clothingSummarySub: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  clothingLimitWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    padding: 8,
    borderRadius: 6,
  },
  clothingLimitWarningText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  itemSkillBonusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    borderWidth: 1,
    borderColor: '#A855F7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 3,
  },
  itemSkillBonusBadgeText: {
    color: '#C084FC',
    fontSize: 10,
    fontWeight: '700',
  },
  invToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  invToggleBtnText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  invItemTypeBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  invItemTypeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  itemTypePill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  itemTypePillActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.2)',
    borderColor: '#A855F7',
  },
  itemTypePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  itemTypePillTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  bonusConfigBox: {
    backgroundColor: 'rgba(168, 85, 247, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  pedagogicalHint: {
    fontSize: 11,
    color: '#EAB308',
    marginBottom: 6,
    fontStyle: 'italic',
  },
  skillChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skillChipActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.3)',
    borderColor: '#A855F7',
  },
  skillChipText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  skillChipTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  bonusPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  bonusPillActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
    borderColor: '#A855F7',
  },
  bonusPillText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  bonusPillTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  attackBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  attackModBadge: {
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  attackModBadgeText: {
    color: '#D8B4FE',
    fontSize: 10,
    fontWeight: '700',
  },
  statBaseSub: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '600',
    marginTop: 1,
  },
  prepareAttackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.45)',
    marginTop: 6,
  },
  prepareAttackBtnText: {
    color: isDark === false ? '#6B21A8' : '#E9D5FF',
    fontSize: 12,
    fontWeight: '800',
  },
  ritualControlBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  ritualBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  ritualDtBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  ritualDtBadgeText: {
    color: isDark === false ? '#991B1B' : '#FCA5A5',
    fontSize: 10,
    fontWeight: '800',
  },
  ritualModBadge: {
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  ritualModBadgeText: {
    color: '#D8B4FE',
    fontSize: 10,
    fontWeight: '700',
  },
  ritualTierRow: {
    flexDirection: 'row',
    gap: 6,
  },
  ritualTierPill: {
    flex: 1,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  ritualTierPillActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
    borderColor: '#A855F7',
  },
  ritualTierPillText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  ritualTierPillTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  ritualRollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 8,
    backgroundColor: '#7C3AED',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  ritualRollBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  tempStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  tempStatBadge: {
    flex: 1,
    minWidth: 150,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tempStatLabel: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  tempStatVal: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '900',
  },
  tempMiniBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    minWidth: 26,
    alignItems: 'center',
  },
  tempMiniBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  invItemCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 8,
    marginTop: 6,
  },
  invItemRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  invMechanicsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  invMechBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  invMechBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  invItemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  invQtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  invQtyBtn: {
    padding: 2,
  },
  invQtyText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '900',
    minWidth: 14,
    textAlign: 'center',
  },
  depotMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.elements.Medo.bg,
    borderWidth: 1,
    borderColor: colors.elements.Medo.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  depotMiniBtnText: {
    color: colors.elements.Medo.text,
    fontSize: 10,
    fontWeight: '800',
  },
  maskCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.elements.Energia.border,
    padding: 14,
    gap: 10,
  },
  maskToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.elements.Energia.border,
    backgroundColor: colors.elements.Energia.bg,
  },
  maskToggleBtnActive: {
    backgroundColor: colors.elements.Energia.border,
  },
  maskToggleBtnText: {
    color: colors.elements.Energia.text,
    fontSize: 11,
    fontWeight: '800',
  },
  maskToggleBtnTextActive: {
    color: '#FFF',
  },
  maskPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  maskOptionPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
  },
  maskOptionPillActive: {
    borderColor: colors.elements.Energia.border,
    backgroundColor: colors.elements.Energia.bg,
  },
  maskOptionPillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  maskActivateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  maskActivateBtnText: {
    flexShrink: 1,
    textAlign: 'center',
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  maskActiveActionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  maskRoundBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.elements.Conhecimento.bg,
    borderWidth: 1,
    borderColor: colors.elements.Conhecimento.border,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  maskRoundBtnText: {
    color: colors.elements.Conhecimento.text,
    fontSize: 12,
    fontWeight: '800',
  },
  maskDeactivateBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#991B1B',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  maskDeactivateBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
};
