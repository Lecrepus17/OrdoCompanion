import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { BookInfo, CatalogBookInfo, CompendiumEntity } from '../types/compendium';
import {
  BookWhatsNewReport,
  BookWhatsNewSection,
  BookWhatsNewSectionKey,
  buildBookWhatsNewReport,
  formatPtNumber,
} from '../utils/bookWhatsNew';
import { HorizontalScrollView } from './HorizontalScrollView';

type ActiveFilter = 'all' | 'missions' | 'mechanics' | BookWhatsNewSectionKey;

export interface BookWhatsNewContentProps {
  book: BookInfo | CatalogBookInfo;
  bookEntities: CompendiumEntity[];
  isUnlocked: boolean;
  onClose: () => void;
  closeButtonLabel?: string;
  onOpenPage?: (book: BookInfo, pageNumber: number) => void;
  onOpenEntity?: (entityId: string) => void;
  onRequestUnlockPdf?: (book: BookInfo) => void;
}

export const BookWhatsNewContent: React.FC<BookWhatsNewContentProps> = ({
  book,
  bookEntities,
  isUnlocked,
  onClose,
  closeButtonLabel,
  onOpenPage,
  onOpenEntity,
  onRequestUnlockPdf,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setQuery('');
    setActiveFilter('all');
    setExpandedSections({});
  }, [book.id, isUnlocked]);

  const report: BookWhatsNewReport = useMemo(() => {
    const bookWithUnlock: CatalogBookInfo = {
      ...(book as CatalogBookInfo),
      isUnlocked,
    };
    return buildBookWhatsNewReport(bookWithUnlock, bookEntities);
  }, [book, bookEntities, isUnlocked]);

  const normalizedQuery = useMemo(
    () =>
      query
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
    [query]
  );

  const normMatch = (text: string): boolean => {
    if (!normalizedQuery) return true;
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes(normalizedQuery);
  };

  const filteredMissions = useMemo(
    () =>
      report.missions.filter(
        (m) =>
          normMatch(m.title) ||
          normMatch(m.summary) ||
          (m.recommendedNex ? normMatch(m.recommendedNex) : false)
      ),
    [report.missions, normalizedQuery]
  );

  const filteredMechanics = useMemo(
    () =>
      report.mechanics.filter(
        (m) =>
          normMatch(m.title) ||
          normMatch(m.summary) ||
          (m.tag ? normMatch(m.tag) : false)
      ),
    [report.mechanics, normalizedQuery]
  );

  const filteredSections: BookWhatsNewSection[] = useMemo(() => {
    if (!isUnlocked) return [];
    return report.sections
      .filter((sec) => activeFilter === 'all' || activeFilter === sec.key)
      .map((sec) => {
        if (!normalizedQuery) return sec;
        const items = sec.items.filter(
          (item) =>
            normMatch(item.name) ||
            normMatch(item.metaLine) ||
            normMatch(item.shortSummary)
        );
        return { ...sec, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [report.sections, activeFilter, normalizedQuery, isUnlocked]);

  const showMissions =
    filteredMissions.length > 0 && (activeFilter === 'all' || activeFilter === 'missions');
  const showMechanics =
    filteredMechanics.length > 0 && (activeFilter === 'all' || activeFilter === 'mechanics');

  const toggleExpandSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <View
      style={[
        styles.modalBox,
        {
          paddingTop: Math.max(insets.top, 14),
          paddingBottom: Math.max(insets.bottom, 14),
        },
      ]}
    >
      {/* Cabeçalho fixo */}
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              Resumo: {report.bookTitle}
            </Text>
          </View>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {report.fileName} • {formatPtNumber(report.pageCount)} páginas •{' '}
            {formatPtNumber(report.totalEntities)} entidades
          </Text>
        </View>

        <TouchableOpacity
          testID="btn-close-book-whats-new"
          style={closeButtonLabel ? styles.closeTextBtn : styles.closeBtn}
          onPress={onClose}
          accessibilityLabel={closeButtonLabel || 'Fechar resumo do livro'}
        >
          {closeButtonLabel ? (
            <>
              <Ionicons name="arrow-back" size={16} color={colors.text} />
              <Text style={styles.closeTextBtnLabel}>{closeButtonLabel}</Text>
            </>
          ) : (
            <Ionicons name="close" size={20} color={colors.text} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Visão Geral & Contadores Rápidos */}
        <View style={styles.overviewCard}>
          <Text style={styles.taglineText} selectable>
            {report.tagline}
          </Text>
          {report.quickBadges.length > 0 && (
            <View style={styles.badgesWrap}>
              {report.quickBadges.map((badge, idx) => (
                <View key={`qb_${idx}`} style={styles.quickBadge}>
                  <Text style={styles.quickBadgeText}>{badge}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Preview seguro quando bloqueado */}
        {!isUnlocked && (
          <View style={styles.lockedCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="lock-closed-outline" size={18} color="#F59E0B" />
              <Text style={styles.lockedTitle}>Prévia do Catálogo (PDF Bloqueado)</Text>
            </View>
            <Text style={styles.lockedDesc}>
              Você está vendo os destaques principais, contadores, missões e novas mecânicas que este
              livro adiciona. Envie o PDF correspondente (ou use a Senha do Mestre) para liberar a
              lista completa de origens, poderes, itens, rituais, ameaças e o leitor de páginas.
            </Text>
            {onRequestUnlockPdf && (
              <TouchableOpacity
                testID="btn-whats-new-unlock-pdf"
                style={styles.unlockBtn}
                onPress={() => onRequestUnlockPdf(book)}
              >
                <Ionicons name="cloud-upload-outline" size={16} color="#FFF" />
                <Text style={styles.unlockBtnText}>Enviar PDF para Liberar Lista Completa</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Busca & Filtros por seção (quando liberado) */}
        {isUnlocked && report.sections.length > 0 && (
          <View style={{ gap: 8 }}>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                testID="input-whats-new-search"
                style={styles.searchInput}
                placeholder="Filtrar novidades deste livro (ex.: origem, dano, VD)..."
                placeholderTextColor={colors.textMuted}
                value={query}
                onChangeText={setQuery}
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <HorizontalScrollView
              contentContainerStyle={styles.filterChipsRow}
            >
              <TouchableOpacity
                style={[styles.filterChip, activeFilter === 'all' && styles.filterChipActive]}
                onPress={() => setActiveFilter('all')}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    activeFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  Tudo
                </Text>
              </TouchableOpacity>

              {report.missions.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'missions' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('missions')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'missions' && styles.filterChipTextActive,
                    ]}
                  >
                    Missões ({report.missions.length})
                  </Text>
                </TouchableOpacity>
              )}

              {report.mechanics.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'mechanics' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('mechanics')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'mechanics' && styles.filterChipTextActive,
                    ]}
                  >
                    Mecânicas ({report.mechanics.length})
                  </Text>
                </TouchableOpacity>
              )}

              {report.sections.map((sec) => (
                <TouchableOpacity
                  key={`filter_${sec.key}`}
                  style={[styles.filterChip, activeFilter === sec.key && styles.filterChipActive]}
                  onPress={() => setActiveFilter(sec.key)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === sec.key && styles.filterChipTextActive,
                    ]}
                  >
                    {sec.title} ({sec.count})
                  </Text>
                </TouchableOpacity>
              ))}
            </HorizontalScrollView>
          </View>
        )}

        {/* Missões & Dossiês */}
        {showMissions && (
          <View style={styles.blockWrap}>
            <View style={styles.sectionHeader}>
              <Ionicons name="map-outline" size={17} color="#F59E0B" />
              <Text style={styles.sectionTitle}>
                Missões & Dossiês ({filteredMissions.length})
              </Text>
            </View>
            {filteredMissions.map((mission, idx) => (
              <View key={`mission_${idx}`} style={styles.highlightCard}>
                <View style={styles.highlightHeaderRow}>
                  <Text style={styles.highlightTitle}>{mission.title}</Text>
                  {isUnlocked && onOpenPage ? (
                    <TouchableOpacity
                      style={styles.pagePill}
                      onPress={() => onOpenPage(book, mission.pageNumber)}
                    >
                      <Text style={styles.pagePillText}>p. {mission.pageNumber}</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.pagePillStatic}>
                      <Text style={styles.pagePillStaticText}>p. {mission.pageNumber}</Text>
                    </View>
                  )}
                </View>
                {mission.recommendedNex && (
                  <Text style={styles.highlightMeta}>{mission.recommendedNex}</Text>
                )}
                <Text style={styles.highlightSummary} selectable>
                  {mission.summary}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Novas Mecânicas & Regras */}
        {showMechanics && (
          <View style={styles.blockWrap}>
            <View style={styles.sectionHeader}>
              <Ionicons name="cog-outline" size={17} color="#A855F7" />
              <Text style={styles.sectionTitle}>
                Novas Mecânicas & Regras ({filteredMechanics.length})
              </Text>
            </View>
            {filteredMechanics.map((mech, idx) => (
              <View key={`mech_${idx}`} style={styles.highlightCard}>
                <View style={styles.highlightHeaderRow}>
                  <Text style={styles.highlightTitle}>{mech.title}</Text>
                  {isUnlocked && onOpenPage ? (
                    <TouchableOpacity
                      style={styles.pagePill}
                      onPress={() => onOpenPage(book, mech.pageNumber)}
                    >
                      <Text style={styles.pagePillText}>p. {mech.pageNumber}</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.pagePillStatic}>
                      <Text style={styles.pagePillStaticText}>p. {mech.pageNumber}</Text>
                    </View>
                  )}
                </View>
                {mech.tag && <Text style={styles.highlightTag}>{mech.tag}</Text>}
                <Text style={styles.highlightSummary} selectable>
                  {mech.summary}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Seções de Entidades */}
        {isUnlocked &&
          filteredSections.map((section) => {
            const isExpanded = Boolean(expandedSections[section.key]) || Boolean(normalizedQuery);
            const hasMore = section.items.length > 10;
            const visibleItems =
              hasMore && !isExpanded ? section.items.slice(0, 8) : section.items;

            return (
              <View key={section.key} style={styles.blockWrap}>
                <View style={styles.sectionHeader}>
                  <Ionicons
                    name={section.icon as keyof typeof Ionicons.glyphMap}
                    size={17}
                    color={section.accent}
                  />
                  <Text style={styles.sectionTitle}>
                    {section.items.length}{' '}
                    {section.items.length === 1 ? section.singularTitle : section.title}
                  </Text>
                </View>

                <View style={styles.itemsListCard}>
                  {visibleItems.map((item, idx) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.entityRow,
                        idx < visibleItems.length - 1 && styles.entityRowBorder,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => onOpenEntity && onOpenEntity(item.id)}
                      disabled={!onOpenEntity}
                    >
                      <View style={styles.entityRowTop}>
                        <Text style={styles.entityName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        {onOpenPage ? (
                          <TouchableOpacity
                            style={styles.pagePill}
                            onPress={(e) => {
                              (e as any)?.stopPropagation?.();
                              onOpenPage(book, item.pageNumber);
                            }}
                          >
                            <Text style={styles.pagePillText}>p. {item.pageNumber}</Text>
                          </TouchableOpacity>
                        ) : (
                          <View style={styles.pagePillStatic}>
                            <Text style={styles.pagePillStaticText}>p. {item.pageNumber}</Text>
                          </View>
                        )}
                      </View>
                      {Boolean(item.metaLine) && (
                        <Text style={[styles.entityMeta, { color: section.accent }]} numberOfLines={2}>
                          {item.metaLine}
                        </Text>
                      )}
                      {Boolean(item.shortSummary) && (
                        <Text style={styles.entitySummary} numberOfLines={2}>
                          {item.shortSummary}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}

                  {hasMore && !normalizedQuery && (
                    <TouchableOpacity
                      style={styles.expandSectionBtn}
                      onPress={() => toggleExpandSection(section.key)}
                    >
                      <Text style={styles.expandSectionBtnText}>
                        {isExpanded
                          ? 'Mostrar menos'
                          : `Mostrar todos (${section.items.length})`}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={colors.primary}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}

        {isUnlocked &&
          !showMissions &&
          !showMechanics &&
          filteredSections.length === 0 && (
            <View style={styles.emptyBox}>
              <Ionicons name="search-outline" size={26} color={colors.textMuted} />
              <Text style={styles.emptyText}>
                Nenhuma novidade encontrada para "{query.trim()}".
              </Text>
            </View>
          )}
      </ScrollView>
    </View>
  );
};

export interface BookWhatsNewModalProps {
  visible: boolean;
  book: (BookInfo | CatalogBookInfo) | null;
  bookEntities: CompendiumEntity[];
  isUnlocked: boolean;
  onClose: () => void;
  onOpenPage?: (book: BookInfo, pageNumber: number) => void;
  onOpenEntity?: (entityId: string) => void;
  onRequestUnlockPdf?: (book: BookInfo) => void;
}

export const BookWhatsNewModal: React.FC<BookWhatsNewModalProps> = ({
  visible,
  book,
  bookEntities,
  isUnlocked,
  onClose,
  onOpenPage,
  onOpenEntity,
  onRequestUnlockPdf,
}) => {
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!book) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <BookWhatsNewContent
          book={book}
          bookEntities={bookEntities}
          isUnlocked={isUnlocked}
          onClose={onClose}
          onOpenPage={onOpenPage}
          onOpenEntity={onOpenEntity}
          onRequestUnlockPdf={onRequestUnlockPdf}
        />
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.78)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 12,
    },
    modalBox: {
      width: '100%',
      maxWidth: 760,
      maxHeight: '92%',
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 10,
    },
    headerTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      flexShrink: 1,
    },
    headerSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeTextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    closeTextBtnLabel: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    scrollContent: {
      padding: 14,
      gap: 14,
      paddingBottom: 26,
    },
    overviewCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      gap: 10,
    },
    taglineText: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 19,
      fontWeight: '600',
    },
    badgesWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    quickBadge: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    quickBadgeText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    lockedCard: {
      backgroundColor: 'rgba(245, 158, 11, 0.08)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.4)',
      padding: 13,
      gap: 8,
    },
    lockedTitle: {
      color: '#F59E0B',
      fontSize: 13,
      fontWeight: '800',
    },
    lockedDesc: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
    },
    unlockBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: 9,
      paddingVertical: 9,
      paddingHorizontal: 12,
      marginTop: 2,
    },
    unlockBtnText: {
      color: '#FFF',
      fontSize: 12,
      fontWeight: '800',
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 11,
      height: 40,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
    },
    filterChipsRow: {
      gap: 6,
      paddingVertical: 2,
    },
    filterChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 6,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    filterChipTextActive: {
      color: '#FFF',
    },
    blockWrap: {
      gap: 8,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    highlightCard: {
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 4,
    },
    highlightHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    highlightTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    highlightMeta: {
      color: '#F59E0B',
      fontSize: 11,
      fontWeight: '700',
    },
    highlightTag: {
      color: '#A855F7',
      fontSize: 11,
      fontWeight: '700',
    },
    highlightSummary: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    itemsListCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    entityRow: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 3,
    },
    entityRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    entityRowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    entityName: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    entityMeta: {
      fontSize: 11,
      fontWeight: '700',
    },
    entitySummary: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 16,
    },
    pagePill: {
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    pagePillText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '800',
    },
    pagePillStatic: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    pagePillStaticText: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '700',
    },
    expandSectionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    expandSectionBtnText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '800',
    },
    emptyBox: {
      alignItems: 'center',
      paddingVertical: 24,
      gap: 8,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 13,
      textAlign: 'center',
    },
  });
