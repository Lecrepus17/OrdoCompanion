import React, { useCallback, useMemo } from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CompendiumEntity } from '../types/compendium';
import { DEFAULT_LONG_PRESS_DELAY } from '../types/recordPreview';
import { CATEGORY_LABELS, getElementStyle, ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../theme';
import { useApp } from '../context/AppContext';
import { getSolidElementSealColors } from './OrdoEditorialPrimitives';
import { resolveElementSymbolUri, resolveOfficialRitualSymbol } from '../utils/officialRitualSymbols';

export interface EntityCardProps {
  entity: CompendiumEntity;
  onPress?: () => void;
  onPressItem?: (id: string) => void;
  onLongPress?: () => void;
  onInspectEntity?: (entity: CompendiumEntity) => void;
  numColumns?: number;
  cardWidth?: number;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onRollFormula?: (formula: string, label?: string) => void;
  onPressPageBadge?: (bookId: string, pageNumber: number, entityName: string) => void;
}

export const EntityCardView = React.memo<EntityCardProps>(function EntityCardView({
  entity,
  onPress,
  onPressItem,
  onLongPress,
  onInspectEntity,
  numColumns = 1,
  cardWidth,
  isFavorite = false,
  onToggleFavorite,
  onRollFormula,
  onPressPageBadge,
}) {
  const { colors, isDark, visualStyle, visualStyleId } = useTheme();
  const styles = useThemedStyles(createStyles);

  const elStyle = useMemo(() => getElementStyle(entity.element, colors), [entity.element, colors]);
  const solidSeal = useMemo(
    () => getSolidElementSealColors(entity.element, isDark),
    [entity.element, isDark]
  );
  const catInfo = CATEGORY_LABELS[entity.category] || CATEGORY_LABELS.all;
  const isGrid = numColumns > 1;
  const isDossie = visualStyleId === 'dossie';
  const isGlass = visualStyleId === 'cris_glass';
  const isArquivos = visualStyleId === 'arquivos_secretos';
  const isGrimorio = visualStyleId === 'grimorio_oculto';
  const isFoco = visualStyleId === 'foco_tatico';
  const hasElement = Boolean(entity.element && entity.element !== 'Nenhum');

  // Resolve símbolo oficial discreto quando aplicável (rituais ou entidades com elemento)
  const symbolUri = useMemo(() => {
    if (visualStyleId === 'classico') return undefined;
    const surface = isDark ? 'onDark' : 'onLight';
    if (entity.category === 'ritual') {
      const resolved = resolveOfficialRitualSymbol(
        { name: entity.name, element: entity.element, symbolImageUri: entity.symbolImageUri },
        surface
      );
      return resolved?.uri;
    }
    if (hasElement) {
      return resolveElementSymbolUri(entity.element!, surface);
    }
    return undefined;
  }, [visualStyleId, entity.category, entity.name, entity.element, entity.symbolImageUri, hasElement, isDark]);

  const accentBorderColor = hasElement ? elStyle.border : catInfo.color;
  const cardAccentStyle = isDossie
    ? { borderLeftWidth: 3.5, borderLeftColor: accentBorderColor }
    : isArquivos
    ? { borderTopWidth: 2.5, borderTopColor: accentBorderColor }
    : isGrimorio
    ? { borderWidth: 1.5, borderColor: accentBorderColor }
    : isFoco
    ? { borderLeftWidth: 2, borderLeftColor: accentBorderColor, padding: 10, marginBottom: 7 }
    : visualStyleId === 'neo_brutal'
    ? {
        borderWidth: 2,
        borderColor: isDark ? accentBorderColor : visualStyle.surfaces.borderStrong,
        shadowColor: isDark ? '#000000' : visualStyle.surfaces.borderStrong,
        shadowOffset: { width: 4, height: 4 },
        shadowOpacity: isDark ? 0.85 : 1,
        shadowRadius: 0,
        elevation: 4,
      }
    : visualStyleId === 'crt_terminal'
    ? { borderWidth: 1, borderStyle: 'dashed' as const, borderColor: accentBorderColor }
    : visualStyleId === 'hud_tatico'
    ? { borderLeftWidth: 3, borderTopWidth: 1.5, borderColor: colors.border, borderLeftColor: accentBorderColor }
    : visualStyleId === 'caderno_campo'
    ? { borderLeftWidth: 4, borderLeftColor: visualStyle.surfaces.borderStrong }
    : visualStyleId === 'art_deco'
    ? { borderTopWidth: 2, borderBottomWidth: 2, borderTopColor: accentBorderColor, borderBottomColor: accentBorderColor }
    : visualStyleId === 'e_ink'
    ? { borderWidth: 1.5, borderColor: visualStyle.surfaces.borderStrong }
    : visualStyleId === 'soft_craft'
    ? { borderTopWidth: 1.5, borderTopColor: visualStyle.surfaces.borderStrong }
    : undefined;

  const handlePress = useCallback(() => {
    if (onPressItem) {
      onPressItem(entity.id);
    } else if (onPress) {
      onPress();
    }
  }, [onPressItem, onPress, entity.id]);

  const handleLongPress = useCallback(() => {
    if (onLongPress) {
      onLongPress();
    } else if (onInspectEntity) {
      onInspectEntity(entity);
    }
  }, [onLongPress, onInspectEntity, entity]);

  const handleToggleFav = useCallback(() => {
    onToggleFavorite?.(entity.id);
  }, [onToggleFavorite, entity.id]);

  return (
    <TouchableOpacity
      style={[
        styles.card,
        isGrid && styles.cardGrid,
        cardAccentStyle,
        cardWidth ? { width: cardWidth } : undefined,
      ]}
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={DEFAULT_LONG_PRESS_DELAY}
      activeOpacity={0.82}
      testID={`entity-card-${entity.id}`}
    >
      <View style={styles.topContent}>
        <View style={styles.headerRow}>
          <View style={[styles.badgesWrap, isGrid && styles.badgesWrapGrid]}>
            <View
              style={[
                styles.catBadge,
                isGrid && styles.catBadgeGrid,
                { borderColor: isArquivos ? colors.border : catInfo.color },
              ]}
            >
              <Text
                style={[
                  styles.catBadgeText,
                  isGrid && styles.catBadgeTextGrid,
                  { color: isArquivos ? colors.textSecondary : catInfo.color },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {isArquivos
                  ? `[${String(entity.subCategory || catInfo.singular).toUpperCase()}]`
                  : entity.subCategory || catInfo.singular}
              </Text>
            </View>

            {hasElement && (
              <View
                style={[
                  styles.elBadge,
                  isGrid && styles.elBadgeGrid,
                  visualStyle.flags.useSolidElementSeals
                    ? { backgroundColor: solidSeal.bg, borderColor: solidSeal.border }
                    : { backgroundColor: elStyle.bg, borderColor: elStyle.border },
                ]}
              >
                <Text
                  style={[
                    styles.elBadgeText,
                    isGrid && styles.elBadgeTextGrid,
                    {
                      color: visualStyle.flags.useSolidElementSeals
                        ? solidSeal.text
                        : elStyle.text,
                      textTransform: visualStyle.flags.useSolidElementSeals ? 'uppercase' : 'none',
                      letterSpacing: visualStyle.flags.useSolidElementSeals ? 0.5 : 0,
                    },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {isGrid && entity.element!.startsWith('Variável') ? 'Variável' : entity.element}
                </Text>
              </View>
            )}

            {Boolean(entity.prerequisite) && (
              <View
                style={[
                  styles.prereqBadge,
                  isGrid && styles.prereqBadgeGrid,
                  entity.prerequisite !== 'Nenhum'
                    ? styles.prereqBadgeRequired
                    : styles.prereqBadgeNone,
                ]}
              >
                <Ionicons
                  name={entity.prerequisite !== 'Nenhum' ? 'lock-closed-outline' : 'checkmark-circle-outline'}
                  size={isGrid ? 10 : 11}
                  color={entity.prerequisite !== 'Nenhum' ? (isDark ? '#F59E0B' : '#92400E') : colors.textMuted}
                />
                <Text
                  style={[
                    styles.prereqBadgeText,
                    isGrid && styles.prereqBadgeTextGrid,
                    { color: entity.prerequisite !== 'Nenhum' ? (isDark ? '#F59E0B' : '#92400E') : colors.textMuted },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {isGrid
                    ? entity.prerequisite !== 'Nenhum'
                      ? `Req: ${entity.prerequisite}`
                      : 'Req: Nenhum'
                    : `Pré-req: ${entity.prerequisite}`}
                </Text>
              </View>
            )}

            {entity.isCustom && (
              <View style={[styles.customBadge, isGrid && styles.customBadgeGrid]}>
                <Text
                  style={[styles.customBadgeText, isGrid && styles.customBadgeTextGrid]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  HOMEBREW
                </Text>
              </View>
            )}
            {entity.isEdited && !entity.isCustom && (
              <View
                style={[
                  styles.customBadge,
                  isGrid && styles.customBadgeGrid,
                  { backgroundColor: 'rgba(245, 158, 11, 0.2)' },
                ]}
              >
                <Text
                  style={[
                    styles.customBadgeText,
                    isGrid && styles.customBadgeTextGrid,
                    { color: isDark ? '#FBBF24' : '#92400E' },
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  EDITADO
                </Text>
              </View>
            )}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {symbolUri ? (
              <View
                style={[
                  styles.symbolWrap,
                  isGlass && styles.symbolWrapGlass,
                  { borderColor: isGlass ? elStyle.border : 'transparent' },
                ]}
              >
                <Image
                  source={{ uri: symbolUri }}
                  style={{ width: isGrid ? 16 : 20, height: isGrid ? 16 : 20 }}
                  resizeMode="contain"
                />
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.favBtn}
              onPress={(e) => {
                e.stopPropagation?.();
                handleLongPress();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityLabel="Ver detalhes rápidos"
              testID={`entity-info-${entity.id}`}
            >
              <Ionicons
                name="information-circle-outline"
                size={isGrid ? 18 : 20}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.favBtn}
              onPress={handleToggleFav}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
              accessibilityLabel={isFavorite ? 'Remover dos favoritos' : 'Favoritar item'}
            >
              <Ionicons
                name={isFavorite ? 'bookmark' : 'bookmark-outline'}
                size={isGrid ? 18 : 20}
                color={isFavorite ? colors.warning : colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        <Text
          style={[styles.title, isGrid && styles.titleGrid]}
          numberOfLines={isGrid ? 2 : undefined}
        >
          {entity.name}
        </Text>

        <Text
          style={[styles.summary, isGrid && styles.summaryGrid]}
          numberOfLines={isGrid ? 2 : 3}
        >
          {entity.summary || entity.description}
        </Text>
      </View>

      <View style={[styles.footerRow, isGrid && styles.footerRowGrid]}>
        <TouchableOpacity
          style={[styles.sourceWrap, isGrid && styles.sourceWrapGrid]}
          activeOpacity={onPressPageBadge ? 0.7 : 1}
          onPress={(e) => {
            if (onPressPageBadge && entity.bookId && entity.pageNumber) {
              e.stopPropagation?.();
              onPressPageBadge(entity.bookId, entity.pageNumber, entity.name);
            }
          }}
          disabled={!onPressPageBadge || !entity.bookId || !entity.pageNumber}
          accessibilityLabel={
            onPressPageBadge && entity.bookTitle && entity.pageNumber
              ? `Abrir PDF em ${entity.bookTitle}, página ${entity.pageNumber}`
              : undefined
          }
        >
          <Ionicons
            name="book-outline"
            size={isGrid ? 11 : 13}
            color={onPressPageBadge ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.sourceText,
              isGrid && styles.sourceTextGrid,
              onPressPageBadge && { color: colors.primary, textDecorationLine: 'underline' },
            ]}
            numberOfLines={1}
          >
            {entity.bookTitle} • pág. {entity.pageNumber}
          </Text>
        </TouchableOpacity>

        {entity.diceFormulas && entity.diceFormulas.length > 0 && (
          <View style={[styles.diceRow, isGrid && styles.diceRowGrid]}>
            {entity.diceFormulas.slice(0, isGrid ? 1 : 2).map((formula) => (
              <TouchableOpacity
                key={formula}
                style={[styles.dicePill, isGrid && styles.dicePillGrid]}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => onRollFormula?.(formula, `${entity.name} (${formula})`)}
              >
                <Ionicons name="dice-outline" size={isGrid ? 11 : 13} color={colors.primary} />
                <Text style={[styles.dicePillText, isGrid && styles.dicePillTextGrid]}>
                  {formula}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

const EntityCardConnected: React.FC<EntityCardProps> = (props) => {
  const { favoriteIds, toggleFavorite, rollFormula, openEntityPreview } = useApp();
  const handleInspect = useCallback(
    (ent: CompendiumEntity) => {
      openEntityPreview(ent, { showOpenFullEntityButton: true });
    },
    [openEntityPreview]
  );
  return (
    <EntityCardView
      {...props}
      isFavorite={props.isFavorite !== undefined ? props.isFavorite : favoriteIds.has(props.entity.id)}
      onToggleFavorite={props.onToggleFavorite || toggleFavorite}
      onRollFormula={props.onRollFormula || rollFormula}
      onInspectEntity={props.onInspectEntity || handleInspect}
    />
  );
};

export const EntityCard = React.memo<EntityCardProps>(function EntityCard(props) {
  if (
    props.onToggleFavorite !== undefined &&
    props.isFavorite !== undefined &&
    props.onRollFormula !== undefined &&
    props.onInspectEntity !== undefined
  ) {
    return <EntityCardView {...props} />;
  }
  return <EntityCardConnected {...props} />;
});

const createStyles = (colors: ThemeColors, isDark: boolean, visualStyle: VisualStyleTokens) => {
  const isDossie = visualStyle.id === 'dossie';
  const isGlass = visualStyle.id === 'cris_glass';
  const isArquivos = visualStyle.id === 'arquivos_secretos';

  return StyleSheet.create({
    card: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      ...(isGlass
        ? {
            borderTopColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.72)',
          }
        : {}),
      padding: 14,
      marginBottom: 10,
      ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
        ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
        : {}),
    },
    cardGrid: {
      padding: 10,
      borderRadius: visualStyle.radii.cardCompact,
      justifyContent: 'space-between',
    },
    topContent: {
      flex: 1,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 6,
    },
    symbolWrap: {
      width: 22,
      height: 22,
      alignItems: 'center',
      justifyContent: 'center',
      opacity: 0.86,
    },
    symbolWrapGlass: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1,
      backgroundColor: visualStyle.surfaces.cardElevatedBg,
      opacity: 1,
    },
    favBtn: {
      paddingLeft: 4,
      paddingTop: 1,
    },
    badgesWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      flex: 1,
      minWidth: 0,
      paddingRight: 6,
    },
    badgesWrapGrid: {
      gap: 4,
      paddingRight: 4,
    },
    catBadge: {
      borderWidth: 1,
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 7,
      paddingVertical: 2,
      backgroundColor: isDossie || isArquivos ? 'transparent' : colors.surfaceElevated,
      maxWidth: '100%',
    },
    catBadgeGrid: {
      paddingHorizontal: 5,
      paddingVertical: 1.5,
    },
    catBadgeText: {
      fontSize: isArquivos ? 10 : 11,
      fontWeight: '700',
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    catBadgeTextGrid: {
      fontSize: isArquivos ? 9 : 10,
    },
    elBadge: {
      borderWidth: 1,
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 7,
      paddingVertical: 2,
      maxWidth: '100%',
    },
    elBadgeGrid: {
      paddingHorizontal: 5,
      paddingVertical: 1.5,
    },
    elBadgeText: {
      fontSize: 10.5,
      fontWeight: '800',
      fontFamily: isArquivos ? visualStyle.fonts.mono : undefined,
    },
    elBadgeTextGrid: {
      fontSize: 9.5,
    },
    customBadge: {
      backgroundColor: isArquivos ? visualStyle.surfaces.kraftBg : 'rgba(16, 185, 129, 0.2)',
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 6,
      paddingVertical: 2,
      maxWidth: '100%',
    },
    customBadgeGrid: {
      paddingHorizontal: 4,
      paddingVertical: 1.5,
    },
    customBadgeText: {
      color: isArquivos ? visualStyle.surfaces.kraftText : isDark ? '#34D399' : '#047857',
      fontSize: 10,
      fontWeight: '800',
      fontFamily: isArquivos ? visualStyle.fonts.mono : undefined,
    },
    customBadgeTextGrid: {
      fontSize: 9,
    },
    prereqBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: visualStyle.radii.badge,
      borderWidth: 1,
      maxWidth: '100%',
    },
    prereqBadgeGrid: {
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: visualStyle.radii.badge,
    },
    prereqBadgeRequired: {
      backgroundColor: 'rgba(245, 158, 11, 0.12)',
      borderColor: 'rgba(245, 158, 11, 0.35)',
    },
    prereqBadgeNone: {
      backgroundColor: colors.surfaceElevated || 'rgba(255, 255, 255, 0.04)',
      borderColor: colors.border,
    },
    prereqBadgeText: {
      fontSize: 10,
      fontWeight: '700',
    },
    prereqBadgeTextGrid: {
      fontSize: 9,
    },
    title: {
      color: colors.text,
      fontSize: isDossie ? 17.5 : 17,
      fontWeight: '800',
      marginBottom: 4,
      fontFamily: visualStyle.fonts.display,
      letterSpacing: isDossie || isArquivos ? 0.3 : 0,
    },
    titleGrid: {
      fontSize: 14,
      lineHeight: 18,
      marginBottom: 4,
    },
    summary: {
      color: colors.textSecondary,
      fontSize: isDossie ? 13.5 : isArquivos ? 12 : 13,
      lineHeight: isDossie ? 19.5 : 19,
      marginBottom: 10,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.serif : undefined,
    },
    summaryGrid: {
      fontSize: 11.5,
      lineHeight: 16,
      marginBottom: 8,
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      borderStyle: isDossie ? 'dashed' : 'solid',
      paddingTop: 8,
    },
    footerRowGrid: {
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: 5,
      paddingTop: 6,
    },
    sourceWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    sourceWrapGrid: {
      maxWidth: '100%',
    },
    sourceText: {
      color: colors.textMuted,
      fontSize: isDossie || isArquivos ? 11 : 12,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    sourceTextGrid: {
      fontSize: 10,
    },
    diceRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    diceRowGrid: {
      flexWrap: 'wrap',
      gap: 4,
      marginTop: 2,
    },
    dicePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: isGlass ? 999 : visualStyle.radii.button,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    dicePillGrid: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: isGlass ? 999 : visualStyle.radii.button,
    },
    dicePillText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
    },
    dicePillTextGrid: {
      fontSize: 10,
    },
  });
};
