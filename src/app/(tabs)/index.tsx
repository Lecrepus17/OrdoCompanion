import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { CATEGORY_LABELS, ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../../theme';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import { BookInfo, CompendiumEntity, EntityCategory, EntityClassFilter, ExcludableType } from '../../types/compendium';
import { EntityCard } from '../../components/EntityCard';
import { HorizontalScrollView } from '../../components/HorizontalScrollView';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { ThreatCreatorModal } from '../../components/ThreatCreatorModal';
import { RitualCardsBatchPrintModal } from '../../components/RitualCardsBatchPrintModal';
import { collectAgentCompendiumEntityIds } from '../../utils/compendiumAgentFilter';

const CATEGORIES_ORDER: Array<EntityCategory | 'all'> = [
  'all',
  'ritual',
  'power',
  'origin',
  'class',
  'track',
  'weapon',
  'item',
  'creature',
  'skill',
  'condition',
  'rule',
];

const ELEMENTS_ORDER = ['all', 'Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'];

const POWER_TYPE_OPTIONS: Array<{ id: 'all' | 'class' | 'paranormal' | 'general'; label: string; icon: string }> = [
  { id: 'all', label: 'Todos os Poderes', icon: 'flash' },
  { id: 'class', label: 'Poderes de Classe', icon: 'shield' },
  { id: 'paranormal', label: 'Poderes Paranormais', icon: 'eye' },
  { id: 'general', label: 'Poderes Gerais', icon: 'star' },
];

const SORT_OPTIONS: Array<{ id: 'default' | 'name_asc' | 'name_desc' | 'circle_asc' | 'vd_asc' | 'vd_desc'; label: string }> = [
  { id: 'default', label: 'Padrão (Relevância)' },
  { id: 'name_asc', label: 'Nome (A → Z)' },
  { id: 'name_desc', label: 'Nome (Z → A)' },
  { id: 'circle_asc', label: 'Círculo (1º → 4º)' },
  { id: 'vd_asc', label: 'VD (Menor → Maior)' },
  { id: 'vd_desc', label: 'VD (Maior → Menor)' },
];

const EXECUTION_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'padrão', label: 'Padrão' },
  { id: 'movimento', label: 'Movimento' },
  { id: 'completa', label: 'Completa' },
  { id: 'reação', label: 'Reação' },
  { id: 'livre', label: 'Livre' },
];

interface ClassOption {
  id: EntityClassFilter | 'all';
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  activeTextLight: string;
}

const CLASS_OPTIONS: ClassOption[] = [
  {
    id: 'all',
    label: 'Todas as Classes',
    activeBg: 'rgba(59, 130, 246, 0.22)',
    activeBorder: '#3B82F6',
    activeText: '#93C5FD',
    activeTextLight: '#1D4ED8',
  },
  {
    id: 'Combatente',
    label: 'Combatente',
    activeBg: 'rgba(239, 68, 68, 0.22)',
    activeBorder: '#EF4444',
    activeText: '#FCA5A5',
    activeTextLight: '#991B1B',
  },
  {
    id: 'Especialista',
    label: 'Especialista',
    activeBg: 'rgba(6, 182, 212, 0.22)',
    activeBorder: '#06B6D4',
    activeText: '#67E8F9',
    activeTextLight: '#0E7490',
  },
  {
    id: 'Ocultista',
    label: 'Ocultista',
    activeBg: 'rgba(168, 85, 247, 0.22)',
    activeBorder: '#A855F7',
    activeText: '#E9D5FF',
    activeTextLight: '#6B21A8',
  },
  {
    id: 'none',
    label: 'Sem classe',
    activeBg: 'rgba(156, 163, 175, 0.22)',
    activeBorder: '#9CA3AF',
    activeText: '#E5E7EB',
    activeTextLight: '#374151',
  },
];

interface ExcludableOption {
  id: ExcludableType;
  label: string;
  badgeLabel: string;
  countLabel: string;
}

const EXCLUDABLE_OPTIONS: ExcludableOption[] = [
  {
    id: 'rules',
    label: 'Regras & Capítulos',
    badgeLabel: 'Regras',
    countLabel: '126 regras',
  },
  {
    id: 'missionStories',
    label: 'História de Missões / Dossiês',
    badgeLabel: 'Histórias / Casos',
    countLabel: '247 dossiês (Arq. Secretos)',
  },
  {
    id: 'creatures',
    label: 'Ameaças & Criaturas',
    badgeLabel: 'Criaturas',
    countLabel: '186 fichas',
  },
  {
    id: 'items',
    label: 'Itens & Maldições',
    badgeLabel: 'Itens',
    countLabel: '274 itens',
  },
  {
    id: 'weapons',
    label: 'Armas',
    badgeLabel: 'Armas',
    countLabel: '58 armas',
  },
  {
    id: 'origins',
    label: 'Origens',
    badgeLabel: 'Origens',
    countLabel: '59 origens',
  },
  {
    id: 'conditions',
    label: 'Condições & Perícias',
    badgeLabel: 'Condições / Perícias',
    countLabel: '65 itens',
  },
  {
    id: 'rituals',
    label: 'Rituais',
    badgeLabel: 'Rituais',
    countLabel: '106 rituais',
  },
  {
    id: 'powers',
    label: 'Poderes',
    badgeLabel: 'Poderes',
    countLabel: '207 poderes',
  },
];

export default function CompendiumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const {
    ready,
    filteredEntities,
    entities,
    books,
    catalogBooks,
    filters,
    setFilters,
    resetFilters,
    listingColumns,
    toggleListingColumns,
    openPdfAccessModal,
    favoriteIds,
    toggleFavorite,
    rollFormula,
    createEntity,
    characters,
    customWeapons,
    customItems,
  } = useApp();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = listingColumns === 2 ? Math.floor((windowWidth - 28 - 10) / 2) : undefined;
  const { colors, isDark, visualStyle } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [threatCreatorVisible, setThreatCreatorVisible] = useState(false);
  const [ritualBatchPrintVisible, setRitualBatchPrintVisible] = useState(false);
  const [activePdfBook, setActivePdfBook] = useState<BookInfo | null>(null);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [activePdfTerm, setActivePdfTerm] = useState<string>('');
  const [pdfModalVisible, setPdfModalVisible] = useState<boolean>(false);

  const unlockedBookIdSet = useMemo(() => new Set(books.map((b) => b.id)), [books]);

  const selectedFilterAgent = useMemo(() => {
    if (!filters.agentId || filters.agentId === 'all') return null;
    return characters.find((c) => c.id === filters.agentId) || null;
  }, [characters, filters.agentId]);

  const agentEntityCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of characters) {
      map.set(
        c.id,
        collectAgentCompendiumEntityIds(c, entities, customWeapons, customItems).size
      );
    }
    return map;
  }, [characters, entities, customWeapons, customItems]);

  const filterableBooks = useMemo(
    () => catalogBooks.filter((b) => b.isUnlocked || (b.unlockedEntityCount || 0) > 0),
    [catalogBooks]
  );

  const { pendingPacksCount, totalEntitiesUnlocked, totalCatalogEntities } = useMemo(() => {
    let pending = 0;
    let unlockedEnts = 0;
    let totalCatalog = 0;
    for (const b of catalogBooks) {
      totalCatalog += b.entityCount || 0;
      unlockedEnts += b.unlockedEntityCount ?? (b.isUnlocked ? b.entityCount || 0 : 0);
      if (b.isUnlocked && !b.isCustomBook && !b.packInstalled) {
        pending++;
      }
    }
    return {
      pendingPacksCount: pending,
      totalEntitiesUnlocked: unlockedEnts,
      totalCatalogEntities: totalCatalog,
    };
  }, [catalogBooks]);

  const excludableOptionsWithCounts = useMemo(() => {
    const counts: Record<ExcludableType, number> = {
      rules: 0,
      missionStories: 0,
      creatures: 0,
      items: 0,
      weapons: 0,
      origins: 0,
      conditions: 0,
      rituals: 0,
      powers: 0,
    };
    for (const ent of entities) {
      if (ent.category === 'rule') {
        if (
          ent.subCategory === 'Dossiê / Caso (Arquivos Secretos)' ||
          ent.bookId.startsWith('arquivos_secretos')
        ) {
          counts.missionStories++;
        } else {
          counts.rules++;
        }
      } else if (ent.category === 'creature') {
        counts.creatures++;
      } else if (ent.category === 'item') {
        counts.items++;
      } else if (ent.category === 'weapon') {
        counts.weapons++;
      } else if (ent.category === 'origin') {
        counts.origins++;
      } else if (ent.category === 'condition' || ent.category === 'skill') {
        counts.conditions++;
      } else if (ent.category === 'ritual') {
        counts.rituals++;
      } else if (ent.category === 'power') {
        counts.powers++;
      }
    }

    const suffixByType: Record<ExcludableType, string> = {
      rules: 'regras',
      missionStories: 'dossiês',
      creatures: 'fichas',
      items: 'itens',
      weapons: 'armas',
      origins: 'origens',
      conditions: 'itens',
      rituals: 'rituais',
      powers: 'poderes',
    };

    return EXCLUDABLE_OPTIONS.map((opt) => ({
      ...opt,
      countLabel: `${counts[opt.id]} ${suffixByType[opt.id]}`,
    }));
  }, [entities]);

  const handleOpenPdfFromCard = useCallback(
    (bookId: string, pageNumber: number, entityName: string) => {
      const targetBook = books.find((b) => b.id === bookId) || null;
      if (targetBook) {
        setActivePdfBook(targetBook);
        setActivePdfPage(pageNumber);
        setActivePdfTerm(entityName);
        setPdfModalVisible(true);
      }
    },
    [books]
  );

  useEffect(() => {
    AsyncStorage.getItem('@ordocompanion_filters_collapsed')
      .then((val) => {
        if (val !== null) {
          setFiltersCollapsed(val === 'true');
        }
      })
      .catch(() => {});
  }, []);

  const toggleFiltersCollapsed = useCallback(() => {
    setFiltersCollapsed((prev) => {
      const next = !prev;
      AsyncStorage.setItem('@ordocompanion_filters_collapsed', String(next)).catch(() => {});
      return next;
    });
  }, []);

  const handlePressEntity = useCallback((id: string) => {
    router.push({ pathname: '/entity/[id]', params: { id } });
  }, [router]);

  const renderEntityItem = useCallback(
    ({ item }: { item: CompendiumEntity }) => (
      <EntityCard
        entity={item}
        numColumns={listingColumns}
        cardWidth={cardWidth}
        isFavorite={favoriteIds.has(item.id)}
        onPressItem={handlePressEntity}
        onToggleFavorite={toggleFavorite}
        onRollFormula={rollFormula}
        onPressPageBadge={
          item.bookId && unlockedBookIdSet.has(item.bookId) ? handleOpenPdfFromCard : undefined
        }
      />
    ),
    [listingColumns, cardWidth, favoriteIds, handlePressEntity, toggleFavorite, rollFormula, handleOpenPdfFromCard, unlockedBookIdSet]
  );

  if (!ready) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Carregando base de dados dos 10 livros...</Text>
      </View>
    );
  }

  const handleToggleClass = (classId: EntityClassFilter | 'all') => {
    if (classId === 'all') {
      setFilters((prev) => ({ ...prev, classes: [] }));
      return;
    }

    setFilters((prev) => {
      const current = prev.classes || [];
      const exists = current.includes(classId);
      const next = exists ? current.filter((c) => c !== classId) : [...current, classId];
      return { ...prev, classes: next };
    });
  };

  const handleToggleExclude = (type: ExcludableType) => {
    setFilters((prev) => {
      const current = prev.excludedTypes || [];
      const exists = current.includes(type);
      const next = exists ? current.filter((t) => t !== type) : [...current, type];
      return { ...prev, excludedTypes: next };
    });
  };

  const handleQuickToggleRulesAndStories = () => {
    setFilters((prev) => {
      const current = prev.excludedTypes || [];
      const hasBoth = current.includes('rules') && current.includes('missionStories');
      if (hasBoth) {
        return {
          ...prev,
          excludedTypes: current.filter((t) => t !== 'rules' && t !== 'missionStories'),
        };
      } else {
        const next = Array.from(
          new Set([...current, 'rules' as ExcludableType, 'missionStories' as ExcludableType])
        );
        return { ...prev, excludedTypes: next };
      }
    });
  };

  const hasRulesOrStoriesExcluded =
    Boolean(filters.excludedTypes?.includes('rules')) &&
    Boolean(filters.excludedTypes?.includes('missionStories'));

  const excludedCount = filters.excludedTypes?.length || 0;

  const isDefaultExclusions =
    Boolean(filters.excludedTypes) &&
    filters.excludedTypes!.length === 2 &&
    filters.excludedTypes!.includes('rules') &&
    filters.excludedTypes!.includes('missionStories');

  const hasActiveDirectFilters =
    filters.category !== 'all' ||
    (Boolean(filters.classes) && filters.classes!.length > 0) ||
    filters.element !== 'all' ||
    filters.circle !== 'all' ||
    Boolean(filters.powerType && filters.powerType !== 'all');

  const activeAdvancedFiltersCount = [
    Boolean(filters.agentId && filters.agentId !== 'all'),
    Boolean(filters.sortBy && filters.sortBy !== 'default'),
    filters.bookId !== 'all',
    filters.circle !== 'all',
    Boolean(filters.executionFilter && filters.executionFilter !== 'all'),
    filters.itemCategory !== 'all',
    typeof filters.minVd === 'number' || typeof filters.maxVd === 'number',
    !isDefaultExclusions,
    Boolean(filters.onlyFavorites),
    Boolean(filters.onlyCustomOrEdited),
    Boolean(filters.onlyWithDice),
    Boolean(filters.onlyWithPageRef),
  ].filter(Boolean).length;

  const hasModalActiveFilters =
    activeAdvancedFiltersCount > 0 ||
    (Boolean(filters.classes) && filters.classes!.length > 0);

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    hasActiveDirectFilters ||
    activeAdvancedFiltersCount > 0;

  return (
    <View style={styles.container}>
      <AtmosphericBackground />
      {/* Barra de Busca Global + Botão de Filtros Avançados + Botão Criar */}
      <View style={styles.topSearchRow}>
        <View style={styles.searchInputWrap}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar ritual, criatura, origem, arma, regra..."
            placeholderTextColor={colors.textMuted}
            value={filters.query}
            onChangeText={(text) => setFilters((prev) => ({ ...prev, query: text }))}
          />
          {filters.query.length > 0 && (
            <TouchableOpacity onPress={() => setFilters((prev) => ({ ...prev, query: '' }))}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.iconBtn,
            hasModalActiveFilters && styles.iconBtnActive,
          ]}
          onPress={() => setFilterModalVisible(true)}
          testID="btn-compendium-advanced-filters"
          accessibilityLabel="Filtros avançados"
        >
          <Ionicons name="options-outline" size={20} color={hasModalActiveFilters ? colors.primary : colors.text} />
          {activeAdvancedFiltersCount > 0 && (
            <View style={styles.filterCountPillBadge}>
              <Text style={styles.filterCountPillBadgeText}>{activeAdvancedFiltersCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            if (filters.category === 'creature') {
              setThreatCreatorVisible(true);
              return;
            }
            router.push({
              pathname: '/entity/editor',
              params: { defaultCategory: filters.category === 'all' ? 'ritual' : filters.category },
            });
          }}
          testID={filters.category === 'creature' ? 'btn-compendium-create-threat' : undefined}
          accessibilityLabel={filters.category === 'creature' ? 'Criar Ameaça (C.R.I.S.)' : 'Criar novo registro'}
        >
          <Ionicons name={filters.category === 'creature' ? 'skull-outline' : 'add'} size={22} color={visualStyle.surfaces.onPrimary} />
        </TouchableOpacity>
      </View>

      {/* Seção de Filtros (Chips de Categoria, Classe, Elementos e Sub-filtros contextuais) */}
      {!filtersCollapsed && (
        <View style={styles.collapsibleFiltersWrap}>
          {/* Linha 1: Chips de Categoria */}
          <View style={styles.chipsSection}>
            <HorizontalScrollView
              testID="compendium-category-chips"
              indicatorPaddingHorizontal={14}
              contentContainerStyle={styles.chipsScroll}
            >
              {CATEGORIES_ORDER.map((cat) => {
                const active = filters.category === cat;
                const info = CATEGORY_LABELS[cat] || CATEGORY_LABELS.all;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.chip,
                      active && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                    onPress={() => setFilters((prev) => ({ ...prev, category: cat }))}
                  >
                    <Text style={[styles.chipText, active && { color: colors.primary, fontWeight: '800' }]}>
                      {info.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>

          {/* Linha 2: Chips de Classe */}
          <View style={styles.classChipsSection}>
            <HorizontalScrollView
              testID="compendium-class-chips"
              indicatorPaddingHorizontal={14}
              contentContainerStyle={styles.chipsScroll}
            >
              {CLASS_OPTIONS.map((item) => {
                const isAll = item.id === 'all';
                const selectedClasses = filters.classes || [];
                const active = isAll
                  ? selectedClasses.length === 0
                  : selectedClasses.includes(item.id as EntityClassFilter);

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.subChip,
                      active && {
                        backgroundColor: item.activeBg,
                        borderColor: item.activeBorder,
                      },
                    ]}
                    onPress={() => handleToggleClass(item.id)}
                  >
                    <View style={styles.chipInner}>
                      {active && !isAll && (
                        <Ionicons name="checkmark" size={12} color={isDark ? item.activeText : item.activeTextLight} style={{ marginRight: 4 }} />
                      )}
                      <Text
                        style={[
                          styles.subChipText,
                          active && { color: isDark ? item.activeText : item.activeTextLight, fontWeight: '800' },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>

          {/* Linha 3: Somente Elemento Paranormal */}
          <View style={styles.subChipsSection}>
            <HorizontalScrollView
              testID="compendium-element-chips"
              indicatorPaddingHorizontal={14}
              contentContainerStyle={styles.chipsScroll}
            >
              {ELEMENTS_ORDER.map((el) => {
                const active = filters.element === el;
                return (
                  <TouchableOpacity
                    key={el}
                    style={[
                      styles.subChip,
                      active && { backgroundColor: colors.primarySoft, borderColor: colors.accent },
                    ]}
                    onPress={() => setFilters((prev) => ({ ...prev, element: el }))}
                  >
                    <Text style={[styles.subChipText, active && { color: colors.accent, fontWeight: '800' }]}>
                      {el === 'all' ? 'Todo Elemento' : el}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>

          {/* Linha 4 (separada): Tipo de Poder ou Círculos de Ritual + Impressão A4 */}
          {filters.category === 'power' && (
            <View style={styles.contextualSubChipsSection}>
              <HorizontalScrollView
                testID="compendium-power-type-chips"
                indicatorPaddingHorizontal={14}
                contentContainerStyle={styles.chipsScroll}
              >
                {POWER_TYPE_OPTIONS.map((opt) => {
                  const active = (filters.powerType || 'all') === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.subChip,
                        active && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                      ]}
                      onPress={() => setFilters((prev) => ({ ...prev, powerType: opt.id }))}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons
                          name={opt.icon as any}
                          size={12}
                          color={active ? colors.primary : colors.textMuted}
                        />
                        <Text style={[styles.subChipText, active && { color: colors.primary, fontWeight: '800' }]}>
                          {opt.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </HorizontalScrollView>
            </View>
          )}

          {filters.category === 'ritual' && (
            <View style={styles.contextualSubChipsSection}>
              <HorizontalScrollView
                testID="compendium-ritual-circle-chips"
                indicatorPaddingHorizontal={14}
                contentContainerStyle={styles.chipsScroll}
              >
                <TouchableOpacity
                  style={[
                    styles.subChip,
                    filters.circle === 'all' && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                  ]}
                  onPress={() => setFilters((prev) => ({ ...prev, circle: 'all' }))}
                >
                  <Text
                    style={[
                      styles.subChipText,
                      filters.circle === 'all' && { color: colors.primary, fontWeight: '800' },
                    ]}
                  >
                    Todos os Círculos
                  </Text>
                </TouchableOpacity>

                {[1, 2, 3, 4].map((c) => {
                  const active = filters.circle === c;
                  return (
                    <TouchableOpacity
                      key={`circle_${c}`}
                      style={[
                        styles.subChip,
                        active && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                      ]}
                      onPress={() =>
                        setFilters((prev) => ({ ...prev, circle: prev.circle === c ? 'all' : c }))
                      }
                    >
                      <Text style={[styles.subChipText, active && { color: colors.primary, fontWeight: '800' }]}>
                        {c}º Círculo
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={[
                    styles.subChip,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                    },
                  ]}
                  onPress={() => setRitualBatchPrintVisible(true)}
                  testID="btn-compendium-print-ritual-cards"
                >
                  <Ionicons name="print-outline" size={12} color={colors.primary} />
                  <Text style={[styles.subChipText, { color: colors.primary, fontWeight: '800' }]}>
                    Imprimir Cartas (A4)
                  </Text>
                </TouchableOpacity>
              </HorizontalScrollView>
            </View>
          )}
        </View>
      )}

      {/* Barra de Status de Resultados + Ações Rápidas */}
      <View style={styles.statusRow}>
        <View style={styles.statusTextWrap}>
          <Text style={styles.statusText}>
            Exibindo <Text style={styles.statusBold}>{filteredEntities.length}</Text> de {entities.length}
          </Text>
          {excludedCount > 0 && (
            <Text style={styles.statusExcludedText}>
              ({entities.length - filteredEntities.length} ocultos)
            </Text>
          )}
        </View>

        <View style={styles.statusActions}>
          {/* Botão Ocultar / Mostrar Filtro */}
          <TouchableOpacity
            style={[
              styles.quickHideBtn,
              filtersCollapsed && styles.quickHideBtnCollapsed,
              filtersCollapsed && hasActiveDirectFilters && styles.quickHideBtnFilterActive,
            ]}
            onPress={toggleFiltersCollapsed}
            activeOpacity={0.75}
            accessibilityLabel={filtersCollapsed ? 'Mostrar filtros' : 'Ocultar filtros'}
          >
            <Ionicons
              name={filtersCollapsed ? 'funnel-outline' : 'funnel'}
              size={13}
              color={
                filtersCollapsed
                  ? (hasActiveDirectFilters ? colors.accent : colors.textMuted)
                  : colors.primary
              }
            />
            <Text
              style={[
                styles.quickHideBtnText,
                !filtersCollapsed && { color: colors.primary, fontWeight: '700' },
                filtersCollapsed && hasActiveDirectFilters && { color: colors.accent, fontWeight: '700' },
              ]}
            >
              {filtersCollapsed ? 'Mostrar filtros' : 'Ocultar filtros'}
            </Text>
            {filtersCollapsed && hasActiveDirectFilters && (
              <View style={[styles.filterDotBadgeSmall, { backgroundColor: colors.accent }]} />
            )}
          </TouchableOpacity>

          {/* Ação Rápida Ocultar Regras/Missões */}
          <TouchableOpacity
            style={[
              styles.quickHideBtn,
              hasRulesOrStoriesExcluded && styles.quickHideBtnActive,
            ]}
            onPress={handleQuickToggleRulesAndStories}
            activeOpacity={0.75}
            accessibilityLabel={
              hasRulesOrStoriesExcluded ? 'Mostrar regras e missões' : 'Ocultar regras e missões'
            }
          >
            <Ionicons
              name={hasRulesOrStoriesExcluded ? 'eye-off' : 'eye-outline'}
              size={13}
              color={hasRulesOrStoriesExcluded ? '#EF4444' : colors.textMuted}
            />
            <Text
              style={[
                styles.quickHideBtnText,
                hasRulesOrStoriesExcluded && styles.quickHideBtnTextActive,
              ]}
            >
              {hasRulesOrStoriesExcluded ? 'Regras/Missões ocultas' : 'Ocultar regras/missões'}
            </Text>
          </TouchableOpacity>

          {/* Botão de Alternar 1 vs 2 Colunas */}
          <TouchableOpacity
            style={[
              styles.columnsToggleBtn,
              listingColumns === 2 && styles.columnsToggleBtnActive,
            ]}
            onPress={toggleListingColumns}
            activeOpacity={0.75}
            accessibilityLabel={`Alternar layout para ${listingColumns === 1 ? '2 colunas' : '1 coluna'}`}
          >
            <Ionicons
              name={listingColumns === 2 ? 'grid' : 'list'}
              size={13}
              color={listingColumns === 2 ? colors.primary : colors.textMuted}
            />
            <Text
              style={[
                styles.columnsToggleBtnText,
                listingColumns === 2 && styles.columnsToggleBtnTextActive,
              ]}
            >
              {listingColumns === 2 ? '2 colunas' : '1 coluna'}
            </Text>
          </TouchableOpacity>

          {hasActiveFilters && (
            <TouchableOpacity onPress={resetFilters}>
              <Text style={styles.clearFiltersText}>Limpar tudo</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Banner de Filtro por Agente Ativo */}
      {selectedFilterAgent && (
        <View style={styles.activeAgentBanner} testID="compendium-active-agent-banner">
          <View style={styles.activeAgentBannerLeft}>
            <Ionicons name="person" size={15} color={colors.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.activeAgentBannerTitle} numberOfLines={1}>
                Agente: {selectedFilterAgent.name}
              </Text>
              <Text style={styles.activeAgentBannerSub} numberOfLines={1}>
                {filters.agentFilterMode === 'compatible'
                  ? `Compatível c/ Classe e NEX ${selectedFilterAgent.nex}%`
                  : `Tudo do agente (${agentEntityCounts.get(selectedFilterAgent.id) ?? 0} registros vinculados)`}
              </Text>
            </View>
          </View>
          <View style={styles.activeAgentBannerActions}>
            <TouchableOpacity
              style={styles.activeAgentModeBtn}
              onPress={() =>
                setFilters((prev) => ({
                  ...prev,
                  agentFilterMode: prev.agentFilterMode === 'compatible' ? 'owned' : 'compatible',
                }))
              }
            >
              <Text style={styles.activeAgentModeBtnText}>
                {filters.agentFilterMode === 'compatible' ? 'Ver só dele' : 'Ver compatíveis'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.activeAgentClearBtn}
              onPress={() =>
                setFilters((prev) => ({
                  ...prev,
                  agentId: 'all',
                  agentFilterMode: 'owned',
                }))
              }
              testID="btn-clear-agent-filter"
              accessibilityLabel="Limpar filtro por agente"
            >
              <Ionicons name="close" size={15} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Chips de Conteúdos Ocultados Ativos */}
      {!filtersCollapsed &&
        !selectedFilterAgent &&
        Boolean(filters.excludedTypes && filters.excludedTypes.length > 0) &&
        !isDefaultExclusions && (
          <View style={styles.activeExclusionsBar}>
            <HorizontalScrollView compact contentContainerStyle={styles.activeExclusionsScroll}>
              <Text style={styles.activeExclusionsLabel}>Ocultando:</Text>
              {filters.excludedTypes!.map((t) => {
                const opt = EXCLUDABLE_OPTIONS.find((o) => o.id === t);
                if (!opt) return null;
                return (
                  <TouchableOpacity
                    key={`excluded_badge_${t}`}
                    style={styles.activeExclusionChip}
                    onPress={() => handleToggleExclude(t)}
                  >
                    <Ionicons name="close-circle" size={13} color={isDark ? '#F87171' : '#B91C1C'} />
                    <Text style={styles.activeExclusionChipText}>{opt.badgeLabel}</Text>
                  </TouchableOpacity>
                );
              })}
            </HorizontalScrollView>
          </View>
        )}

      {pendingPacksCount > 0 && (
        <TouchableOpacity
          testID="compendium-pending-packs-banner"
          style={{
            marginHorizontal: 14,
            marginBottom: 8,
            paddingHorizontal: 12,
            paddingVertical: 9,
            borderRadius: 10,
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            borderWidth: 1,
            borderColor: '#F59E0B',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
          onPress={openPdfAccessModal}
        >
          <Ionicons name="cloud-download-outline" size={16} color="#F59E0B" />
          <Text style={{ flex: 1, fontSize: 12, color: colors.text, fontWeight: '600' }}>
            {pendingPacksCount} livro(s) liberado(s) com pack pendente ({totalEntitiesUnlocked}/{totalCatalogEntities} entidades ativas). Toque para sincronizar.
          </Text>
          <Ionicons name="chevron-forward" size={15} color="#F59E0B" />
        </TouchableOpacity>
      )}

      {/* Lista de Entidades */}
      <FlatList
        key={`compendium_list_cols_${listingColumns}`}
        data={filteredEntities}
        keyExtractor={(item) => item.id}
        numColumns={listingColumns}
        columnWrapperStyle={listingColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={[styles.listContent, { paddingBottom: 90 + bottomInset }]}
        initialNumToRender={listingColumns === 2 ? 14 : 10}
        maxToRenderPerBatch={listingColumns === 2 ? 16 : 12}
        windowSize={5}
        removeClippedSubviews={Platform.OS !== 'web'}
        renderItem={renderEntityItem}
        ListEmptyComponent={(() => {
          const noEntitiesAtAll = entities.length === 0;
          const noBooksUnlocked = books.length === 0;
          return (
            <View style={styles.emptyBox}>
              <Ionicons
                name={noBooksUnlocked ? 'lock-closed-outline' : 'folder-open-outline'}
                size={44}
                color={noBooksUnlocked ? colors.primary : colors.textMuted}
              />
              <Text style={styles.emptyTitle}>
                {noEntitiesAtAll
                  ? 'Disponibilize seus PDFs para liberar o Compêndio'
                  : 'Nenhum registro encontrado'}
              </Text>
              <Text style={styles.emptySub}>
                {noBooksUnlocked
                  ? 'Apenas o núcleo essencial do Livro Base (Classes, Perícias e Condições) vem ativo por padrão. Envie seus PDFs ou use a Senha do Mestre para liberar rituais, origens, armas, ameaças e o leitor completo.'
                  : 'Tente ajustar os filtros ou clique no botão "+" no topo para adicionar manualmente um novo item nesta categoria.'}
              </Text>
              {noBooksUnlocked && (
                <TouchableOpacity
                  testID="btn-compendium-open-pdf-access"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: colors.primary,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 10,
                    marginTop: 8,
                  }}
                  onPress={openPdfAccessModal}
                >
                  <Ionicons name="cloud-upload-outline" size={16} color="#FFF" />
                  <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>
                    Disponibilizar PDFs / Senha do Mestre
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })()}
      />

      {/* Modal de Filtros Avançados */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 14 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros Avançados</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.filterGroupLabel}>👤 Filtrar por Agente</Text>
              <Text style={styles.filterGroupSub}>
                Mostra tudo vinculado ao agente selecionado (classe, trilha, origem, perícias, poderes, rituais, armas, itens e condições) ou itens compatíveis com sua ficha.
              </Text>
              <View style={styles.filterWrapGrid}>
                <TouchableOpacity
                  testID="filter-agent-all"
                  style={[
                    styles.filterOptionPill,
                    (!filters.agentId || filters.agentId === 'all') && styles.filterOptionPillActive,
                  ]}
                  onPress={() =>
                    setFilters((p) => ({
                      ...p,
                      agentId: 'all',
                      agentFilterMode: 'owned',
                    }))
                  }
                >
                  <Text style={styles.filterOptionText}>Todos os registros</Text>
                </TouchableOpacity>

                {characters.map((char) => {
                  const active = filters.agentId === char.id;
                  const count = agentEntityCounts.get(char.id) ?? 0;
                  return (
                    <TouchableOpacity
                      key={`filter_agent_${char.id}`}
                      testID={`filter-agent-${char.id}`}
                      style={[
                        styles.filterOptionPill,
                        active && styles.filterOptionPillActive,
                      ]}
                      onPress={() =>
                        setFilters((p) => ({
                          ...p,
                          agentId: char.id,
                          agentFilterMode: p.agentFilterMode || 'owned',
                        }))
                      }
                    >
                      <View style={styles.chipInner}>
                        <Ionicons
                          name="person"
                          size={12}
                          color={active ? colors.primary : colors.textMuted}
                          style={{ marginRight: 5 }}
                        />
                        <Text
                          style={[
                            styles.filterOptionText,
                            active && { color: colors.primary, fontWeight: '800' },
                          ]}
                        >
                          {char.name}
                        </Text>
                        <Text style={styles.filterCountBadgeText}>
                          (NEX {char.nex}% • {count})
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {characters.length === 0 && (
                <Text style={[styles.filterGroupSub, { marginTop: 6 }]}>
                  Nenhum agente criado ainda. Crie um agente na aba Agentes para filtrar tudo da ficha aqui.
                </Text>
              )}

              {selectedFilterAgent && (
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.filterGroupSub}>Modo do filtro de agente:</Text>
                  <View style={styles.filterWrapGrid}>
                    <TouchableOpacity
                      testID="filter-agent-mode-owned"
                      style={[
                        styles.filterOptionPill,
                        (filters.agentFilterMode || 'owned') === 'owned' && styles.filterOptionPillActive,
                      ]}
                      onPress={() => setFilters((p) => ({ ...p, agentFilterMode: 'owned' }))}
                    >
                      <Text style={styles.filterOptionText}>Tudo do agente</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID="filter-agent-mode-compatible"
                      style={[
                        styles.filterOptionPill,
                        filters.agentFilterMode === 'compatible' && styles.filterOptionPillActive,
                      ]}
                      onPress={() => setFilters((p) => ({ ...p, agentFilterMode: 'compatible' }))}
                    >
                      <Text style={styles.filterOptionText}>Compatível (Classe/NEX)</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <Text style={styles.filterGroupLabel}>↕️ Ordenar Resultados</Text>
              <View style={styles.filterWrapGrid}>
                {SORT_OPTIONS.map((opt) => {
                  const active = (filters.sortBy || 'default') === opt.id;
                  return (
                    <TouchableOpacity
                      key={`sort_${opt.id}`}
                      testID={`filter-sort-${opt.id}`}
                      style={[
                        styles.filterOptionPill,
                        active && styles.filterOptionPillActive,
                      ]}
                      onPress={() => setFilters((p) => ({ ...p, sortBy: opt.id }))}
                    >
                      <Text style={styles.filterOptionText}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHeaderRow}>
                <Text style={styles.filterGroupLabel}>🚫 Ocultar da Pesquisa / Visualização</Text>
                {Boolean(filters.excludedTypes && filters.excludedTypes.length > 0) && (
                  <TouchableOpacity
                    onPress={() => setFilters((p) => ({ ...p, excludedTypes: [] }))}
                  >
                    <Text style={styles.filterSectionSubAction}>Mostrar tudo</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.filterGroupSub}>
                {selectedFilterAgent && (filters.agentFilterMode || 'owned') === 'owned'
                  ? 'No modo "Tudo do agente", todas as categorias do agente selecionado são exibidas integralmente.'
                  : 'Toque nos tipos de conteúdo que não deseja listar nos resultados:'}
              </Text>
              <View style={styles.filterWrapGrid}>
                {excludableOptionsWithCounts.map((opt) => {
                  const isExcluded = Boolean(filters.excludedTypes?.includes(opt.id));
                  return (
                    <TouchableOpacity
                      key={`modal_exclude_${opt.id}`}
                      style={[
                        styles.filterOptionPill,
                        isExcluded && styles.filterOptionPillExcluded,
                      ]}
                      onPress={() => handleToggleExclude(opt.id)}
                    >
                      <View style={styles.chipInner}>
                        <Ionicons
                          name={isExcluded ? 'eye-off' : 'eye-outline'}
                          size={13}
                          color={isExcluded ? (isDark ? '#F87171' : '#B91C1C') : colors.textMuted}
                          style={{ marginRight: 5 }}
                        />
                        <Text
                          style={[
                            styles.filterOptionText,
                            isExcluded && styles.filterOptionTextExcluded,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text
                          style={[
                            styles.filterCountBadgeText,
                            isExcluded && styles.filterCountBadgeTextExcluded,
                          ]}
                        >
                          ({opt.countLabel})
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>✨ Elemento Paranormal</Text>
              <View style={styles.filterWrapGrid}>
                {ELEMENTS_ORDER.map((el) => (
                  <TouchableOpacity
                    key={`modal_el_${el}`}
                    style={[
                      styles.filterOptionPill,
                      filters.element === el && styles.filterOptionPillActive,
                    ]}
                    onPress={() => setFilters((p) => ({ ...p, element: el }))}
                  >
                    <Text style={styles.filterOptionText}>
                      {el === 'all' ? 'Todos' : el}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>Classe (Múltipla Seleção)</Text>
              <View style={styles.filterWrapGrid}>
                {CLASS_OPTIONS.map((item) => {
                  const isAll = item.id === 'all';
                  const selectedClasses = filters.classes || [];
                  const active = isAll
                    ? selectedClasses.length === 0
                    : selectedClasses.includes(item.id as EntityClassFilter);

                  return (
                    <TouchableOpacity
                      key={`modal_class_${item.id}`}
                      style={[
                        styles.filterOptionPill,
                        active && {
                          backgroundColor: item.activeBg,
                          borderColor: item.activeBorder,
                        },
                      ]}
                      onPress={() => handleToggleClass(item.id)}
                    >
                      <View style={styles.chipInner}>
                        {active && !isAll && (
                          <Ionicons name="checkmark" size={13} color={isDark ? item.activeText : item.activeTextLight} style={{ marginRight: 4 }} />
                        )}
                        <Text
                          style={[
                            styles.filterOptionText,
                            active && { color: isDark ? item.activeText : item.activeTextLight, fontWeight: '800' },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>Livro / Fonte de Origem</Text>
              <View style={styles.filterWrapGrid}>
                <TouchableOpacity
                  style={[
                    styles.filterOptionPill,
                    filters.bookId === 'all' && styles.filterOptionPillActive,
                  ]}
                  onPress={() => setFilters((p) => ({ ...p, bookId: 'all' }))}
                >
                  <Text style={styles.filterOptionText}>
                    Todos os Livros ({filterableBooks.length})
                  </Text>
                </TouchableOpacity>

                {filterableBooks.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.filterOptionPill,
                      filters.bookId === b.id && styles.filterOptionPillActive,
                    ]}
                    onPress={() => setFilters((p) => ({ ...p, bookId: b.id }))}
                  >
                    <Text style={styles.filterOptionText}>
                      {b.isUnlocked ? b.title : `${b.title} (Núcleo)`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>Círculo do Ritual</Text>
              <View style={styles.filterWrapGrid}>
                {(['all', 1, 2, 3, 4] as const).map((c) => (
                  <TouchableOpacity
                    key={String(c)}
                    style={[
                      styles.filterOptionPill,
                      filters.circle === c && styles.filterOptionPillActive,
                    ]}
                    onPress={() => setFilters((p) => ({ ...p, circle: c }))}
                  >
                    <Text style={styles.filterOptionText}>
                      {c === 'all' ? 'Todos' : `${c}º Círculo`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>Execução (Rituais)</Text>
              <View style={styles.filterWrapGrid}>
                {EXECUTION_OPTIONS.map((exec) => {
                  const active = (filters.executionFilter || 'all') === exec.id;
                  return (
                    <TouchableOpacity
                      key={`exec_${exec.id}`}
                      testID={`filter-exec-${exec.id}`}
                      style={[
                        styles.filterOptionPill,
                        active && styles.filterOptionPillActive,
                      ]}
                      onPress={() => setFilters((p) => ({ ...p, executionFilter: exec.id }))}
                    >
                      <Text style={styles.filterOptionText}>{exec.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>Categoria de Equipamento / Arma</Text>
              <View style={styles.filterWrapGrid}>
                {['all', '0', 'I', 'II', 'III', 'IV'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.filterOptionPill,
                      filters.itemCategory === cat && styles.filterOptionPillActive,
                    ]}
                    onPress={() => setFilters((p) => ({ ...p, itemCategory: cat }))}
                  >
                    <Text style={styles.filterOptionText}>
                      {cat === 'all' ? 'Todas' : `Cat. ${cat}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterGroupLabel}>Faixa de VD (Ameaças & Criaturas)</Text>
              <View style={styles.filterWrapGrid}>
                {[
                  { label: 'Todos os VDs', min: undefined, max: undefined },
                  { label: 'VD 20 a 60 (Iniciante)', min: 20, max: 60 },
                  { label: 'VD 80 a 140 (Veterano)', min: 80, max: 140 },
                  { label: 'VD 160 a 240 (Elite)', min: 160, max: 240 },
                  { label: 'VD 260 a 340 (Mestre)', min: 260, max: 340 },
                  { label: 'VD 360+ (Lendário)', min: 360, max: undefined },
                ].map((tier) => {
                  const active = filters.minVd === tier.min && filters.maxVd === tier.max;
                  return (
                    <TouchableOpacity
                      key={tier.label}
                      style={[styles.filterOptionPill, active && styles.filterOptionPillActive]}
                      onPress={() =>
                        setFilters((p) => ({
                          ...p,
                          minVd: tier.min,
                          maxVd: tier.max,
                        }))
                      }
                    >
                      <Text style={styles.filterOptionText}>{tier.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterGroupLabel}>Filtros Rápidos</Text>
              <View style={styles.filterWrapGrid}>
                <TouchableOpacity
                  style={[
                    styles.filterOptionPill,
                    filters.onlyFavorites && styles.filterOptionPillActive,
                  ]}
                  onPress={() =>
                    setFilters((p) => ({ ...p, onlyFavorites: !p.onlyFavorites }))
                  }
                >
                  <Text style={styles.filterOptionText}>Apenas Favoritos</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterOptionPill,
                    filters.onlyCustomOrEdited && styles.filterOptionPillActive,
                  ]}
                  onPress={() =>
                    setFilters((p) => ({
                      ...p,
                      onlyCustomOrEdited: !p.onlyCustomOrEdited,
                    }))
                  }
                >
                  <Text style={styles.filterOptionText}>Apenas Criados / Editados</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID="filter-quick-dice"
                  style={[
                    styles.filterOptionPill,
                    filters.onlyWithDice && styles.filterOptionPillActive,
                  ]}
                  onPress={() =>
                    setFilters((p) => ({
                      ...p,
                      onlyWithDice: !p.onlyWithDice,
                    }))
                  }
                >
                  <Text style={styles.filterOptionText}>Com Rolagem de Dados</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  testID="filter-quick-pageref"
                  style={[
                    styles.filterOptionPill,
                    filters.onlyWithPageRef && styles.filterOptionPillActive,
                  ]}
                  onPress={() =>
                    setFilters((p) => ({
                      ...p,
                      onlyWithPageRef: !p.onlyWithPageRef,
                    }))
                  }
                >
                  <Text style={styles.filterOptionText}>Com Página no Livro</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalResetBtn}
                onPress={() => {
                  resetFilters();
                  setFilterModalVisible(false);
                }}
              >
                <Text style={styles.modalResetText}>Redefinir Tudo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalApplyBtn}
                onPress={() => setFilterModalVisible(false)}
              >
                <Text style={styles.modalApplyText}>
                  Ver {filteredEntities.length} Resultados
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Visualizador do Livro PDF Integrado */}
      <PdfViewerModal
        visible={pdfModalVisible}
        onClose={() => setPdfModalVisible(false)}
        book={activePdfBook}
        initialPage={activePdfPage}
        highlightTerm={activePdfTerm}
        initialMode="pdf_scroll"
      />

      <ThreatCreatorModal
        visible={threatCreatorVisible}
        onClose={() => setThreatCreatorVisible(false)}
        mode="compendium"
        onSave={async (payload) => {
          const created = await createEntity(payload.compendiumEntity);
          setThreatCreatorVisible(false);
          router.push({ pathname: '/entity/[id]', params: { id: created.id } });
        }}
      />
      {ritualBatchPrintVisible && (
        <RitualCardsBatchPrintModal
          visible={ritualBatchPrintVisible}
          onClose={() => setRitualBatchPrintVisible(false)}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean, visualStyle: VisualStyleTokens) => {
  const isDossie = visualStyle.id === 'dossie';
  const isGlass = visualStyle.id === 'cris_glass';
  const isArquivos = visualStyle.id === 'arquivos_secretos';
  const webBlur =
    Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
      ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
      : {};

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
      gap: 12,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    topSearchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 8,
      gap: 8,
    },
    searchInputWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: visualStyle.surfaces.cardBg,
      borderWidth: 1,
      borderColor: isDossie ? visualStyle.surfaces.borderStrong : colors.border,
      borderRadius: visualStyle.radii.input,
      paddingHorizontal: 12,
      height: 44,
      gap: 8,
      ...webBlur,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    iconBtn: {
      width: 44,
      height: 44,
      borderRadius: visualStyle.radii.button,
      backgroundColor: visualStyle.surfaces.cardBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      ...webBlur,
    },
    iconBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    addBtn: {
      width: 44,
      height: 44,
      borderRadius: visualStyle.radii.button,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipsSection: {
      paddingVertical: 4,
    },
    classChipsSection: {
      paddingBottom: 4,
    },
    subChipsSection: {
      paddingBottom: 6,
    },
    contextualSubChipsSection: {
      paddingBottom: 6,
    },
    filterCountPillBadge: {
      position: 'absolute',
      top: 4,
      right: 4,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      borderRadius: 8,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    filterCountPillBadgeText: {
      color: visualStyle.surfaces.onPrimary,
      fontSize: 9,
      fontWeight: '800',
    },
    activeAgentBanner: {
      marginHorizontal: 14,
      marginBottom: 8,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    activeAgentBannerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
      minWidth: 0,
    },
    activeAgentBannerTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
    },
    activeAgentBannerSub: {
      color: colors.textSecondary,
      fontSize: 11,
    },
    activeAgentBannerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    activeAgentModeBtn: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    activeAgentModeBtnText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '700',
    },
    activeAgentClearBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipInner: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    chipsScroll: {
      paddingHorizontal: 14,
      gap: 8,
    },
    chip: {
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: visualStyle.radii.chip,
      backgroundColor: visualStyle.surfaces.cardBg,
      borderWidth: 1,
      borderColor: colors.border,
      ...webBlur,
    },
    chipText: {
      color: colors.textSecondary,
      fontSize: isArquivos ? 11.5 : 13,
      fontWeight: '600',
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    subChip: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: isGlass ? 999 : visualStyle.radii.chip,
      backgroundColor: visualStyle.surfaces.cardElevatedBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subChipText: {
      color: colors.textSecondary,
      fontSize: isArquivos ? 11 : 12,
      fontWeight: '600',
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    statusRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 6,
      flexWrap: 'wrap',
      gap: 6,
    },
    statusTextWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 1,
    },
    statusExcludedText: {
      color: isDark ? '#F87171' : '#B91C1C',
      fontSize: 11,
      fontWeight: '700',
    },
    statusActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    quickHideBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    quickHideBtnActive: {
      backgroundColor: 'rgba(239, 68, 68, 0.16)',
      borderColor: '#EF4444',
    },
    quickHideBtnText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    quickHideBtnTextActive: {
      color: isDark ? '#FCA5A5' : '#991B1B',
      fontWeight: '700',
    },
    quickHideBtnCollapsed: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
    },
    quickHideBtnFilterActive: {
      backgroundColor: 'rgba(234, 179, 8, 0.16)',
      borderColor: '#EAB308',
    },
    filterDotBadgeSmall: {
      width: 6,
      height: 6,
      borderRadius: 3,
      marginLeft: 2,
    },
    collapsibleFiltersWrap: {
      overflow: 'hidden',
    },
    columnsToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    columnsToggleBtnActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    columnsToggleBtnText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    columnsToggleBtnTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    activeExclusionsBar: {
      paddingHorizontal: 14,
      paddingBottom: 6,
    },
    activeExclusionsScroll: {
      alignItems: 'center',
      gap: 6,
    },
    activeExclusionsLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      marginRight: 2,
    },
    activeExclusionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: 'rgba(239, 68, 68, 0.15)',
      borderWidth: 1,
      borderColor: '#EF4444',
    },
    activeExclusionChipText: {
      color: isDark ? '#FCA5A5' : '#991B1B',
      fontSize: 11,
      fontWeight: '700',
    },
    filterDotBadge: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.primary,
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    filterSectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
      marginBottom: 4,
    },
    filterSectionSubAction: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    filterGroupSub: {
      color: colors.textMuted,
      fontSize: 11,
      marginBottom: 8,
    },
    filterOptionPillExcluded: {
      backgroundColor: 'rgba(239, 68, 68, 0.18)',
      borderColor: '#EF4444',
    },
    filterOptionTextExcluded: {
      color: isDark ? '#FCA5A5' : '#991B1B',
      fontWeight: '700',
    },
    filterCountBadgeText: {
      color: colors.textMuted,
      fontSize: 10,
      marginLeft: 4,
    },
    filterCountBadgeTextExcluded: {
      color: isDark ? '#FCA5A5' : '#991B1B',
    },
    statusText: {
      color: colors.textMuted,
      fontSize: 12,
    },
    statusBold: {
      color: colors.text,
      fontWeight: '800',
    },
    clearFiltersText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    listContent: {
      paddingHorizontal: 14,
      paddingBottom: 90,
    },
    columnWrapper: {
      gap: 10,
      justifyContent: 'flex-start',
    },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 60,
      paddingHorizontal: 28,
      gap: 8,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
    },
    emptySub: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: visualStyle.radii.modal,
      borderTopRightRadius: visualStyle.radii.modal,
      borderTopWidth: 1,
      borderColor: visualStyle.surfaces.borderStrong,
      maxHeight: '86%',
      maxWidth: 640,
      width: '100%',
      alignSelf: 'center',
      padding: 18,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    modalTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
      fontFamily: visualStyle.fonts.display,
    },
    modalScroll: {
      marginBottom: 14,
    },
    filterGroupLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      marginTop: 12,
      marginBottom: 8,
    },
    filterWrapGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    filterOptionPill: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterOptionPillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    filterOptionText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '600',
    },
    modalFooter: {
      flexDirection: 'row',
      gap: 10,
    },
    modalResetBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    modalResetText: {
      color: colors.textSecondary,
      fontWeight: '700',
    },
    modalApplyBtn: {
      flex: 2,
      paddingVertical: 13,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },
    modalApplyText: {
      color: visualStyle.surfaces.onPrimary,
      fontWeight: '800',
    },
  });
};
