import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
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
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { getElementStyle, ThemeColors, useTheme, useThemedStyles } from '../theme';
import { CompendiumEntity } from '../types/compendium';
import { extractRecordCardData } from '../services/cardImage/cardDataExtractor';
import { resolveRecordTheme } from '../services/cardImage/themeRegistry';
import { RecordImageCard } from './cardImage/RecordImageCard';
import { showAlert } from '../utils/alert';
import {
  openRitualCardsA4Tab,
  paginateRitualCardsForA4,
  printRitualCardsA4,
  RITUAL_GRID_SPECS,
  RitualA4GridLayout,
  RitualA4VisualMode,
  RitualPrintSelectionItem,
} from '../utils/ritualCardsPrinter';
import {
  isValidRitualSymbolValue,
  resolveOfficialRitualSymbol,
} from '../utils/officialRitualSymbols';
import { RitualSymbolPickerModal } from './RitualSymbolPickerModal';

export interface RitualCardsBatchPrintModalProps {
  visible: boolean;
  onClose: () => void;
  /** IDs de rituais pré-selecionados ao abrir o modal */
  initialSelectedIds?: string[];
  /** Rituais extras (ex.: rituais manuais de uma ficha de agente) que não estão no catálogo global */
  extraRituals?: CompendiumEntity[];
  /** Rótulo contextual (ex.: nome do agente ou da lista/grimório) */
  contextTitle?: string;
}

type ScopeFilter = 'all' | 'selected' | 'custom' | 'context';

const ELEMENT_FILTERS = ['Todos', 'Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'];
const CIRCLE_FILTERS: Array<number | 'all'> = ['all', 1, 2, 3, 4];

export const RitualCardsBatchPrintModal: React.FC<RitualCardsBatchPrintModalProps> = ({
  visible,
  onClose,
  initialSelectedIds,
  extraRituals,
  contextTitle,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { entities, updateEntity } = useApp();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const isWideDesktop = windowWidth >= 820;
  const isCompactLandscape = windowWidth > windowHeight && windowHeight < 500;

  const [gridLayout, setGridLayout] = useState<RitualA4GridLayout>('2x2');
  const [visualMode, setVisualMode] = useState<RitualA4VisualMode>('print_light');
  const [showCutGuides, setShowCutGuides] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [elementFilter, setElementFilter] = useState<string>('Todos');
  const [circleFilter, setCircleFilter] = useState<number | 'all'>('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [copiesById, setCopiesById] = useState<Record<string, number>>({});
  const [overrideSymbolsById, setOverrideSymbolsById] = useState<Record<string, string | null>>({});
  const [symbolPickerTarget, setSymbolPickerTarget] = useState<CompendiumEntity | null>(null);
  const [previewRitualId, setPreviewRitualId] = useState<string | null>(null);
  const [showMobilePreviewModal, setShowMobilePreviewModal] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);

  const contextIdSet = useMemo(
    () => new Set(initialSelectedIds || []),
    [initialSelectedIds]
  );

  // Catálogo unificado de rituais disponíveis (Compêndio + Homebrew + Rituais Manuais da Ficha)
  const allRituals = useMemo(() => {
    const map = new Map<string, CompendiumEntity>();
    for (const extra of extraRituals || []) {
      if (extra && extra.category === 'ritual') {
        map.set(extra.id, extra);
      }
    }
    for (const ent of entities) {
      if (ent.category === 'ritual') {
        map.set(ent.id, ent);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aCtx = contextIdSet.has(a.id) ? 0 : 1;
      const bCtx = contextIdSet.has(b.id) ? 0 : 1;
      if (aCtx !== bCtx) return aCtx - bCtx;
      const aCustom = a.isCustom ? 0 : 1;
      const bCustom = b.isCustom ? 0 : 1;
      if (aCustom !== bCustom) return aCustom - bCustom;
      return (a.name || '').localeCompare(b.name || '', 'pt-BR');
    });
  }, [entities, extraRituals, contextIdSet]);

  const ritualById = useMemo(() => {
    const map = new Map<string, CompendiumEntity>();
    for (const r of allRituals) map.set(r.id, r);
    return map;
  }, [allRituals]);

  // Inicializa a seleção sempre que o modal abre
  useEffect(() => {
    if (!visible) return;
    const validInit = (initialSelectedIds || []).filter((id) => ritualById.has(id));
    setSelectedOrderIds(validInit);
    const initCopies: Record<string, number> = {};
    for (const id of validInit) initCopies[id] = 1;
    setCopiesById(initCopies);
    setOverrideSymbolsById({});
    setPreviewRitualId(validInit[0] || allRituals[0]?.id || null);
    setScopeFilter('all');
    setSearchQuery('');
    setElementFilter('Todos');
    setCircleFilter('all');
  }, [visible, initialSelectedIds, contextTitle, ritualById, allRituals]);

  // Interceptação obrigatória do botão físico Voltar no Android APK
  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showMobilePreviewModal) {
        setShowMobilePreviewModal(false);
        return true;
      }
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, showMobilePreviewModal, onClose]);

  const selectedSet = useMemo(() => new Set(selectedOrderIds), [selectedOrderIds]);

  const filteredRituals = useMemo(() => {
    const normQuery = searchQuery
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    return allRituals.filter((r) => {
      if (scopeFilter === 'selected' && !selectedSet.has(r.id)) return false;
      if (scopeFilter === 'custom' && !r.isCustom && !r.isEdited) return false;
      if (scopeFilter === 'context' && !contextIdSet.has(r.id)) return false;

      if (elementFilter !== 'Todos') {
        const el = (r.element || '').toLowerCase();
        if (!el.includes(elementFilter.toLowerCase())) return false;
      }
      if (circleFilter !== 'all' && (r.circle || 1) !== circleFilter) {
        return false;
      }
      if (normQuery) {
        const hay = `${r.name} ${r.element} ${r.summary || ''} ${r.bookTitle || ''}`
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!hay.includes(normQuery)) return false;
      }
      return true;
    });
  }, [
    allRituals,
    scopeFilter,
    selectedSet,
    contextIdSet,
    elementFilter,
    circleFilter,
    searchQuery,
  ]);

  const selectionEntries: RitualPrintSelectionItem[] = useMemo(() => {
    const list: RitualPrintSelectionItem[] = [];
    for (const id of selectedOrderIds) {
      const ritual = ritualById.get(id);
      if (!ritual) continue;
      list.push({
        ritual,
        copies: copiesById[id] || 1,
        overrideSymbolUri: overrideSymbolsById[id],
      });
    }
    return list;
  }, [selectedOrderIds, ritualById, copiesById, overrideSymbolsById]);

  const pagination = useMemo(
    () => paginateRitualCardsForA4(selectionEntries, gridLayout),
    [selectionEntries, gridLayout]
  );

  const activePreviewEntity = useMemo(() => {
    if (previewRitualId && ritualById.has(previewRitualId)) {
      return ritualById.get(previewRitualId)!;
    }
    if (selectedOrderIds.length > 0 && ritualById.has(selectedOrderIds[0])) {
      return ritualById.get(selectedOrderIds[0])!;
    }
    return filteredRituals[0] || allRituals[0] || null;
  }, [previewRitualId, ritualById, selectedOrderIds, filteredRituals, allRituals]);

  const activePreviewCardData = useMemo(() => {
    if (!activePreviewEntity) return null;
    const hasOverride = Object.prototype.hasOwnProperty.call(
      overrideSymbolsById,
      activePreviewEntity.id
    );
    const overrideVal = hasOverride ? overrideSymbolsById[activePreviewEntity.id] : undefined;
    const entityWithSymbol = hasOverride
      ? { ...activePreviewEntity, symbolImageUri: overrideVal ?? undefined }
      : activePreviewEntity;
    return extractRecordCardData(entityWithSymbol);
  }, [activePreviewEntity, overrideSymbolsById]);

  if (!visible) return null;

  const toggleSelectRitual = (id: string) => {
    setPreviewRitualId(id);
    setSelectedOrderIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
    setCopiesById((prev) => (prev[id] ? prev : { ...prev, [id]: 1 }));
  };

  const adjustCopies = (id: string, delta: number) => {
    setCopiesById((prev) => {
      const cur = prev[id] || 1;
      const next = Math.max(1, Math.min(12, cur + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleSelectAllFiltered = () => {
    const toAdd = filteredRituals.map((r) => r.id);
    setSelectedOrderIds((prev) => {
      const existing = new Set(prev);
      const next = [...prev];
      for (const id of toAdd) {
        if (!existing.has(id)) {
          existing.add(id);
          next.push(id);
        }
      }
      return next;
    });
    setCopiesById((prev) => {
      const next = { ...prev };
      for (const id of toAdd) {
        if (!next[id]) next[id] = 1;
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedOrderIds([]);
  };

  const handleApplySymbolSelection = async (
    ritual: CompendiumEntity,
    nextValue: string | undefined
  ) => {
    setOverrideSymbolsById((prev) => ({ ...prev, [ritual.id]: nextValue ?? null }));
    setPreviewRitualId(ritual.id);
    if (!selectedSet.has(ritual.id)) {
      setSelectedOrderIds((prev) => [...prev, ritual.id]);
      setCopiesById((prev) => ({ ...prev, [ritual.id]: prev[ritual.id] || 1 }));
    }
    // Se o ritual existe no repositório (oficial ou homebrew), persiste ou limpa automaticamente
    if (!ritual.id.startsWith('sheet_ritual_')) {
      try {
        await updateEntity(ritual.id, { symbolImageUri: nextValue });
      } catch {}
    }
  };

  const handleCreateNewRitual = () => {
    onClose();
    router.push({ pathname: '/entity/editor', params: { defaultCategory: 'ritual' } });
  };

  const handlePrintA4 = async () => {
    if (selectionEntries.length === 0) {
      showAlert('Nenhum Ritual Selecionado', 'Marque ao menos 1 ritual para montar a folha A4.');
      return;
    }
    try {
      setIsPrinting(true);
      await printRitualCardsA4(selectionEntries, {
        gridLayout,
        visualMode,
        showCutGuides,
        title: contextTitle
          ? `Cartas de Rituais - ${contextTitle}`
          : 'Cartas de Rituais - Ordo Companion',
      });
    } catch (err: any) {
      showAlert('Erro na Impressão', err?.message || 'Não foi possível gerar as páginas A4.');
    } finally {
      setIsPrinting(false);
    }
  };

  const handleOpenA4InNewTab = () => {
    if (selectionEntries.length === 0) {
      showAlert('Nenhum Ritual Selecionado', 'Marque ao menos 1 ritual para visualizar a folha A4.');
      return;
    }
    openRitualCardsA4Tab(selectionEntries, {
      gridLayout,
      visualMode,
      showCutGuides,
      title: contextTitle
        ? `Cartas de Rituais - ${contextTitle}`
        : 'Cartas de Rituais - Ordo Companion',
    });
  };

  const renderA4PagesStrip = () => {
    const spec = RITUAL_GRID_SPECS[gridLayout];
    if (pagination.totalCards === 0) {
      return (
        <View style={styles.a4StackEmptyBar} testID="a4-stack-empty-indicator">
          <Ionicons name="layers-outline" size={16} color={colors.textMuted} />
          <Text style={styles.a4StackEmptyText}>
            Selecione rituais abaixo: eles serão empilhados automaticamente em folhas A4 ({spec.cardsPerPage} cartas por folha).
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.a4StackBar} testID="a4-stack-live-indicator">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.a4PagesChipsRow}
        >
          {pagination.pages.map((pageSlots, idx) => {
            const filled = pageSlots.length;
            const totalSlots = pagination.cardsPerPage;
            const isFull = filled >= totalSlots;
            return (
              <View
                key={`a4_page_${idx}`}
                style={[
                  styles.a4PageMiniCard,
                  isFull && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                ]}
                testID={`a4-page-indicator-${idx + 1}`}
              >
                <View style={styles.a4MiniGridDots}>
                  {Array.from({ length: totalSlots }).map((_, dotIdx) => (
                    <View
                      key={dotIdx}
                      style={[
                        styles.a4MiniSlotDot,
                        dotIdx < filled
                          ? { backgroundColor: colors.primary }
                          : { backgroundColor: colors.border },
                      ]}
                    />
                  ))}
                </View>
                <View>
                  <Text style={styles.a4PageMiniTitle}>Folha A4 #{idx + 1}</Text>
                  <Text style={styles.a4PageMiniSub}>
                    {filled}/{totalSlots} cartas{!isFull ? ` (+${totalSlots - filled} livres)` : ' • Cheia'}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderRitualRow = ({ item }: { item: CompendiumEntity }) => {
    const isSelected = selectedSet.has(item.id);
    const copies = copiesById[item.id] || 1;
    const elStyle = getElementStyle(item.element, colors);
    const hasOverride = Object.prototype.hasOwnProperty.call(overrideSymbolsById, item.id);
    const overrideVal = hasOverride ? overrideSymbolsById[item.id] : undefined;
    const effectiveSymbol = hasOverride
      ? overrideVal && isValidRitualSymbolValue(overrideVal)
        ? overrideVal
        : undefined
      : item.symbolImageUri && isValidRitualSymbolValue(item.symbolImageUri)
      ? item.symbolImageUri
      : undefined;
    const resolvedRowSymbol = resolveOfficialRitualSymbol(
      {
        name: item.name,
        element: item.element,
        symbolImageUri: effectiveSymbol,
      },
      isDark ? 'onDark' : 'onLight'
    );

    return (
      <View
        style={[
          styles.ritualRowCard,
          isSelected && {
            borderColor: colors.primary,
            backgroundColor: colors.primarySoft,
          },
        ]}
        testID={`batch-ritual-row-${item.id}`}
      >
        <TouchableOpacity
          style={styles.ritualRowMainTouch}
          onPress={() => toggleSelectRitual(item.id)}
          activeOpacity={0.8}
          testID={`batch-ritual-toggle-${item.id}`}
        >
          <Ionicons
            name={isSelected ? 'checkbox' : 'square-outline'}
            size={21}
            color={isSelected ? colors.primary : colors.textMuted}
          />

          {resolvedRowSymbol.uri ? (
            <Image
              source={{ uri: resolvedRowSymbol.uri }}
              style={styles.rowSymbolThumb}
              resizeMode="contain"
              testID={`batch-ritual-thumb-${item.id}`}
            />
          ) : null}

          <View style={{ flex: 1 }}>
            <View style={styles.ritualRowTitleWrap}>
              <Text style={styles.ritualRowName} numberOfLines={1}>
                {item.name}
              </Text>
              {item.isCustom && (
                <View style={styles.homebrewMiniTag}>
                  <Text style={styles.homebrewMiniTagText}>HOMEBREW</Text>
                </View>
              )}
            </View>
            <View style={styles.ritualRowMetaLine}>
              <View
                style={[
                  styles.elMiniChip,
                  { backgroundColor: elStyle.bg, borderColor: elStyle.border },
                ]}
              >
                <Text style={[styles.elMiniChipText, { color: elStyle.text }]}>
                  {item.element && item.element !== 'Nenhum' ? item.element : 'Geral'}
                </Text>
              </View>
              <Text style={styles.ritualRowSubText} numberOfLines={1}>
                {item.circle || 1}º Círculo • {item.execution || 'Padrão'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.ritualRowRightControls}>
          {/* Escolher Símbolo (Galeria Oficial ou Upload do Aparelho) */}
          <TouchableOpacity
            style={[
              styles.iconMiniBtn,
              effectiveSymbol ? { borderColor: colors.primary } : null,
            ]}
            onPress={() => setSymbolPickerTarget(item)}
            accessibilityLabel={`Escolher símbolo para ${item.name}`}
            testID={`batch-ritual-symbol-btn-${item.id}`}
          >
            <Ionicons
              name={effectiveSymbol ? 'shapes' : 'shapes-outline'}
              size={15}
              color={effectiveSymbol ? colors.primary : colors.textSecondary}
            />
          </TouchableOpacity>

          {/* Pré-visualizar Carta */}
          <TouchableOpacity
            style={styles.iconMiniBtn}
            onPress={() => {
              setPreviewRitualId(item.id);
              if (!isWideDesktop) {
                setShowMobilePreviewModal(true);
              }
            }}
            accessibilityLabel={`Pré-visualizar carta de ${item.name}`}
            testID={`batch-ritual-preview-btn-${item.id}`}
          >
            <Ionicons name="eye-outline" size={15} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Controle de Cópias quando selecionado */}
          {isSelected && (
            <View style={styles.copiesStepper}>
              <TouchableOpacity
                style={styles.copyStepBtn}
                onPress={() => adjustCopies(item.id, -1)}
                testID={`batch-ritual-minus-${item.id}`}
              >
                <Text style={styles.copyStepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.copiesCountText} testID={`batch-ritual-copies-${item.id}`}>
                {copies}x
              </Text>
              <TouchableOpacity
                style={styles.copyStepBtn}
                onPress={() => adjustCopies(item.id, 1)}
                testID={`batch-ritual-plus-${item.id}`}
              >
                <Text style={styles.copyStepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 20 : 10),
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <View
          style={[
            styles.modalBox,
            {
              maxWidth: isWideDesktop ? 980 : 620,
              height: isCompactLandscape ? '98%' : '93%',
            },
          ]}
          testID="ritual-cards-batch-print-modal"
        >
          {/* Cabeçalho */}
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="print-outline" size={20} color={colors.primary} />
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Imprimir Cartas de Rituais (A4)
                </Text>
              </View>
              {!isCompactLandscape && (
                <Text style={styles.headerSub} numberOfLines={1}>
                  {contextTitle
                    ? `${contextTitle} • Layout padronizado com símbolo e empilhamento em A4`
                    : 'Selecione vários rituais para empilhar e recortar em folhas A4'}
                </Text>
              )}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                style={styles.createRitualBtn}
                onPress={handleCreateNewRitual}
                testID="btn-batch-create-custom-ritual"
              >
                <Ionicons name="add-circle-outline" size={15} color={colors.primary} />
                <Text style={styles.createRitualBtnText}>Criar Ritual</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                accessibilityLabel="Fechar impressão de cartas"
                testID="btn-close-ritual-batch-modal"
              >
                <Ionicons name="close" size={21} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Barra de Configuração de Página A4 */}
          <View style={styles.configPanel}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.configRowScroll}
            >
              {(['2x2', '2x3', '3x3'] as RitualA4GridLayout[]).map((gKey) => {
                const active = gridLayout === gKey;
                return (
                  <TouchableOpacity
                    key={gKey}
                    style={[styles.configChip, active && styles.configChipActive]}
                    onPress={() => setGridLayout(gKey)}
                    testID={`batch-grid-${gKey}`}
                  >
                    <Ionicons
                      name="grid-outline"
                      size={13}
                      color={active ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.configChipText, active && styles.configChipTextActive]}>
                      {RITUAL_GRID_SPECS[gKey].label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <View style={styles.configDivider} />

              <TouchableOpacity
                style={[
                  styles.configChip,
                  visualMode === 'print_light' && styles.configChipActive,
                ]}
                onPress={() => setVisualMode('print_light')}
                testID="batch-mode-print-light"
              >
                <Ionicons
                  name="sunny-outline"
                  size={13}
                  color={visualMode === 'print_light' ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.configChipText,
                    visualMode === 'print_light' && styles.configChipTextActive,
                  ]}
                >
                  Fundo Branco (Econômico)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.configChip,
                  visualMode === 'elemental_dark' && styles.configChipActive,
                ]}
                onPress={() => setVisualMode('elemental_dark')}
                testID="batch-mode-elemental-dark"
              >
                <Ionicons
                  name="color-palette-outline"
                  size={13}
                  color={visualMode === 'elemental_dark' ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.configChipText,
                    visualMode === 'elemental_dark' && styles.configChipTextActive,
                  ]}
                >
                  Temático Escuro
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.configChip, showCutGuides && styles.configChipActive]}
                onPress={() => setShowCutGuides((v) => !v)}
                testID="batch-toggle-cut-guides"
              >
                <Ionicons
                  name="cut-outline"
                  size={13}
                  color={showCutGuides ? colors.primary : colors.textSecondary}
                />
                <Text style={[styles.configChipText, showCutGuides && styles.configChipTextActive]}>
                  Guias de Corte
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Indicador visual ao vivo das folhas A4 sendo preenchidas */}
            {renderA4PagesStrip()}
          </View>

          {/* Corpo Principal: Lista de Seleção (+ Painel de Pré-Visualização ao vivo no Desktop) */}
          <View style={[styles.bodyContainer, isWideDesktop && { flexDirection: 'row' }]}>
            {/* Coluna de Busca, Filtros e Lista */}
            <View style={styles.listPane}>
              <View style={styles.searchAndBulkRow}>
                <View style={styles.searchInputWrap}>
                  <Ionicons name="search" size={15} color={colors.textMuted} />
                  <TextInput
                    style={styles.searchInput}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Buscar ritual por nome ou elemento..."
                    placeholderTextColor={colors.textMuted}
                    testID="batch-ritual-search-input"
                  />
                  {Boolean(searchQuery) && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.bulkMiniBtn}
                  onPress={handleSelectAllFiltered}
                  testID="btn-batch-select-filtered"
                >
                  <Text style={styles.bulkMiniBtnText}>+ Filtrados</Text>
                </TouchableOpacity>

                {selectedOrderIds.length > 0 && (
                  <TouchableOpacity
                    style={styles.bulkMiniBtn}
                    onPress={handleClearSelection}
                    testID="btn-batch-clear-selection"
                  >
                    <Text style={[styles.bulkMiniBtnText, { color: colors.danger }]}>Limpar</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Filtros Rápidos de Escopo, Elemento e Círculo */}
              <View style={styles.filtersCompactWrap}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsScroll}
                >
                  {(
                    [
                      ...(contextIdSet.size > 0
                        ? [{ id: 'context' as const, label: contextTitle || 'Da Ficha' }]
                        : []),
                      { id: 'all' as const, label: `Todos (${allRituals.length})` },
                      {
                        id: 'selected' as const,
                        label: `Selecionados (${selectedOrderIds.length})`,
                      },
                      { id: 'custom' as const, label: 'Meus Rituais' },
                    ]
                  ).map((sc) => {
                    const active = scopeFilter === sc.id;
                    return (
                      <TouchableOpacity
                        key={sc.id}
                        style={[styles.filterPill, active && styles.filterPillActive]}
                        onPress={() => setScopeFilter(sc.id)}
                        testID={`batch-scope-${sc.id}`}
                      >
                        <Text
                          style={[styles.filterPillText, active && styles.filterPillTextActive]}
                        >
                          {sc.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {ELEMENT_FILTERS.filter((e) => e !== 'Todos').map((el) => {
                    const active = elementFilter === el;
                    return (
                      <TouchableOpacity
                        key={el}
                        style={[styles.filterPill, active && styles.filterPillActive]}
                        onPress={() => setElementFilter(active ? 'Todos' : el)}
                      >
                        <Text
                          style={[styles.filterPillText, active && styles.filterPillTextActive]}
                        >
                          {el}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {CIRCLE_FILTERS.filter((c) => c !== 'all').map((c) => {
                    const active = circleFilter === c;
                    return (
                      <TouchableOpacity
                        key={`c_${c}`}
                        style={[styles.filterPill, active && styles.filterPillActive]}
                        onPress={() => setCircleFilter(active ? 'all' : c)}
                      >
                        <Text
                          style={[styles.filterPillText, active && styles.filterPillTextActive]}
                        >
                          {c}º Círc.
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <FlatList
                data={filteredRituals}
                keyExtractor={(item) => item.id}
                renderItem={renderRitualRow}
                contentContainerStyle={styles.ritualListContent}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={12}
                maxToRenderPerBatch={16}
                ListEmptyComponent={
                  <View style={styles.emptyWrap}>
                    <Ionicons name="sparkles-outline" size={32} color={colors.textMuted} />
                    <Text style={styles.emptyTitle}>Nenhum ritual encontrado</Text>
                    <Text style={styles.emptySub}>
                      Ajuste os filtros ou toque em &quot;Criar Ritual&quot; no topo para cadastrar um ritual autoral com imagem de símbolo.
                    </Text>
                  </View>
                }
              />
            </View>

            {/* Painel Lateral de Pré-Visualização da Carta Padronizada (Desktop/Tablet Largo) */}
            {isWideDesktop && activePreviewCardData && activePreviewEntity && (
              <View style={styles.desktopPreviewPane}>
                <Text style={styles.previewPaneLabel}>
                  PRÉVIA DA CARTA ({RITUAL_GRID_SPECS[gridLayout].shortLabel}):
                </Text>
                <ScrollView
                  contentContainerStyle={{ paddingBottom: 12 }}
                  showsVerticalScrollIndicator={true}
                >
                  <RecordImageCard
                    data={activePreviewCardData}
                    theme={resolveRecordTheme(activePreviewEntity)}
                    layoutPreset="ritual_card"
                    printFriendlyLight={visualMode === 'print_light'}
                  />
                </ScrollView>
              </View>
            )}
          </View>

          {/* Barra Inferior: Resumo de Empilhamento A4 + Ações de Impressão */}
          <View style={styles.footer}>
            <View style={styles.footerSummaryCol}>
              <Text style={styles.footerSummaryMain} testID="batch-a4-summary-text">
                {pagination.totalCards} {pagination.totalCards === 1 ? 'carta' : 'cartas'} •{' '}
                {pagination.totalPages}{' '}
                {pagination.totalPages === 1 ? 'folha A4' : 'folhas A4'}
              </Text>
              <Text style={styles.footerSummarySub} numberOfLines={1}>
                {RITUAL_GRID_SPECS[gridLayout].dimensionsLabel}
              </Text>
            </View>

            <View style={styles.footerButtonsRow}>
              {!isWideDesktop && activePreviewCardData && (
                <TouchableOpacity
                  style={styles.secondaryFooterBtn}
                  onPress={() => setShowMobilePreviewModal(true)}
                  testID="btn-batch-open-mobile-preview"
                >
                  <Ionicons name="eye-outline" size={16} color={colors.text} />
                  <Text style={styles.secondaryFooterBtnText}>Prévia</Text>
                </TouchableOpacity>
              )}

              {Platform.OS === 'web' && (
                <TouchableOpacity
                  style={[
                    styles.secondaryFooterBtn,
                    pagination.totalCards === 0 && { opacity: 0.45 },
                  ]}
                  onPress={handleOpenA4InNewTab}
                  disabled={pagination.totalCards === 0 || isPrinting}
                  testID="btn-batch-open-a4-tab"
                >
                  <Ionicons name="open-outline" size={16} color={colors.text} />
                  <Text style={styles.secondaryFooterBtnText}>Abrir A4</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.primaryPrintBtn,
                  pagination.totalCards === 0 && { opacity: 0.45 },
                ]}
                onPress={handlePrintA4}
                disabled={pagination.totalCards === 0 || isPrinting}
                testID="btn-batch-print-a4"
              >
                {isPrinting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="print" size={17} color="#FFFFFF" />
                    <Text style={styles.primaryPrintBtnText}>
                      {Platform.OS === 'web' ? 'Imprimir A4' : 'Imprimir / PDF A4'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* Sub-modal de Prévia da Carta em telas Mobile */}
      <Modal
        visible={showMobilePreviewModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMobilePreviewModal(false)}
      >
        <View style={styles.mobilePreviewOverlay}>
          <View style={styles.mobilePreviewBox}>
            <View style={styles.mobilePreviewHeader}>
              <Text style={styles.mobilePreviewTitle} numberOfLines={1}>
                Prévia: {activePreviewEntity?.name || 'Carta de Ritual'}
              </Text>
              <TouchableOpacity
                onPress={() => setShowMobilePreviewModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 14 }}>
              {activePreviewCardData && activePreviewEntity && (
                <RecordImageCard
                  data={activePreviewCardData}
                  theme={resolveRecordTheme(activePreviewEntity)}
                  layoutPreset="ritual_card"
                  printFriendlyLight={visualMode === 'print_light'}
                />
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {symbolPickerTarget && (
        <RitualSymbolPickerModal
          visible={Boolean(symbolPickerTarget)}
          onClose={() => setSymbolPickerTarget(null)}
          currentValue={
            Object.prototype.hasOwnProperty.call(overrideSymbolsById, symbolPickerTarget.id)
              ? overrideSymbolsById[symbolPickerTarget.id] ?? undefined
              : symbolPickerTarget.symbolImageUri
          }
          ritualName={symbolPickerTarget.name}
          ritualElement={symbolPickerTarget.element}
          onSelectSymbol={(val) => {
            const target = symbolPickerTarget;
            setSymbolPickerTarget(null);
            if (target) {
              void handleApplySymbolSelection(target, val);
            }
          }}
        />
      )}
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 10,
    },
    modalBox: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.border,
      overflow: 'hidden',
      flexDirection: 'column',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    headerTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      flexShrink: 1,
    },
    headerSub: {
      color: colors.textSecondary,
      fontSize: 11.5,
      marginTop: 2,
    },
    createRitualBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    createRitualBtnText: {
      color: colors.primary,
      fontSize: 11.5,
      fontWeight: '800',
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    configPanel: {
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: 8,
      gap: 8,
    },
    configRowScroll: {
      paddingHorizontal: 12,
      gap: 7,
      alignItems: 'center',
    },
    configChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    configChipActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    configChipText: {
      color: colors.textSecondary,
      fontSize: 11.5,
      fontWeight: '700',
    },
    configChipTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    configDivider: {
      width: 1,
      height: 18,
      backgroundColor: colors.border,
      marginHorizontal: 2,
    },
    a4StackEmptyBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
    },
    a4StackEmptyText: {
      flex: 1,
      color: colors.textMuted,
      fontSize: 11,
    },
    a4StackBar: {
      paddingHorizontal: 12,
    },
    a4PagesChipsRow: {
      gap: 8,
      alignItems: 'center',
    },
    a4PageMiniCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    a4MiniGridDots: {
      width: 20,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 2,
      justifyContent: 'center',
    },
    a4MiniSlotDot: {
      width: 5,
      height: 6,
      borderRadius: 1.5,
    },
    a4PageMiniTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '800',
    },
    a4PageMiniSub: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
    },
    bodyContainer: {
      flex: 1,
      minHeight: 0,
    },
    listPane: {
      flex: 1.35,
      minHeight: 0,
    },
    desktopPreviewPane: {
      flex: 1,
      borderLeftWidth: 1,
      borderLeftColor: colors.border,
      backgroundColor: '#07090E',
      padding: 12,
    },
    previewPaneLabel: {
      color: '#94A3B8',
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.8,
      marginBottom: 8,
    },
    searchAndBulkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 6,
    },
    searchInputWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      height: 36,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 0,
    },
    bulkMiniBtn: {
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bulkMiniBtnText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '800',
    },
    filtersCompactWrap: {
      paddingBottom: 6,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    filterChipsScroll: {
      paddingHorizontal: 12,
      gap: 6,
    },
    filterPill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterPillActive: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    },
    filterPillText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    filterPillTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    ritualListContent: {
      padding: 12,
      gap: 8,
    },
    ritualRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    ritualRowMainTouch: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      minWidth: 0,
    },
    rowSymbolThumb: {
      width: 32,
      height: 32,
      borderRadius: 6,
      padding: 2,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    ritualRowTitleWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    ritualRowName: {
      color: colors.text,
      fontSize: 13.5,
      fontWeight: '800',
      flexShrink: 1,
    },
    homebrewMiniTag: {
      paddingHorizontal: 5,
      paddingVertical: 1.5,
      borderRadius: 4,
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
    },
    homebrewMiniTagText: {
      color: '#10B981',
      fontSize: 8.5,
      fontWeight: '900',
    },
    ritualRowMetaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 3,
    },
    elMiniChip: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 4,
      borderWidth: 1,
    },
    elMiniChipText: {
      fontSize: 9.5,
      fontWeight: '800',
    },
    ritualRowSubText: {
      color: colors.textSecondary,
      fontSize: 11,
      flexShrink: 1,
    },
    ritualRowRightControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    iconMiniBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    copiesStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    copyStepBtn: {
      paddingHorizontal: 7,
      paddingVertical: 4,
    },
    copyStepBtnText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '900',
    },
    copiesCountText: {
      color: colors.primary,
      fontSize: 11.5,
      fontWeight: '800',
      minWidth: 20,
      textAlign: 'center',
    },
    emptyWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 34,
      paddingHorizontal: 20,
      gap: 6,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    emptySub: {
      color: colors.textMuted,
      fontSize: 12,
      textAlign: 'center',
      lineHeight: 17,
    },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    footerSummaryCol: {
      flexShrink: 1,
    },
    footerSummaryMain: {
      color: colors.text,
      fontSize: 13.5,
      fontWeight: '900',
    },
    footerSummarySub: {
      color: colors.textMuted,
      fontSize: 10.5,
      fontWeight: '600',
    },
    footerButtonsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginLeft: 'auto',
    },
    secondaryFooterBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    secondaryFooterBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    primaryPrintBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 8,
      backgroundColor: colors.primary,
    },
    primaryPrintBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '800',
    },
    mobilePreviewOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.85)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 14,
    },
    mobilePreviewBox: {
      width: '100%',
      maxWidth: 440,
      maxHeight: '88%',
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    mobilePreviewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    mobilePreviewTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
      flex: 1,
      marginRight: 8,
    },
  });
