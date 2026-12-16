import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  CardLayoutPreset,
  CardThemeDefinition,
  RecordCardData,
} from '../../services/cardImage/types';
import { validateAvatarDataUri } from '../../utils/agentAvatar';
import {
  resolveElementSymbolUri,
  resolveOfficialRitualSymbol,
} from '../../utils/officialRitualSymbols';

export interface RecordImageCardProps {
  data: RecordCardData;
  theme: CardThemeDefinition;
  compact?: boolean;
  layoutPreset?: CardLayoutPreset;
  printFriendlyLight?: boolean;
  customBgImageUri?: string;
}

export const RecordImageCard: React.FC<RecordImageCardProps> = ({
  data,
  theme,
  compact = false,
  layoutPreset = 'standard',
  printFriendlyLight = false,
  customBgImageUri,
}) => {
  const { colors } = theme;
  const effectiveBgUri = customBgImageUri || data.customBgImageUri || theme.customBgImageUri;
  const standardElementSymbolUri = data.element
    ? resolveElementSymbolUri(data.element, 'onDark')
    : undefined;

  if (layoutPreset === 'ritual_card') {
    const isLight = printFriendlyLight;
    const resolvedSymbol = resolveOfficialRitualSymbol(
      {
        name: data.name,
        element: data.element,
        symbolImageUri: data.symbolImageUri,
      },
      isLight ? 'onLight' : 'onDark'
    );
    const hasSymbolUri = Boolean(resolvedSymbol.uri);
    const symbolCaptionText =
      resolvedSymbol.source === 'official_element'
        ? 'SÍMBOLO ELEMENTAL'
        : resolvedSymbol.source === 'none'
        ? 'SIGILO'
        : 'SÍMBOLO';
    const frameBorder = isLight ? '#0F172A' : colors.borderColor;
    const cardBg = isLight ? '#FFFFFF' : colors.bgGradientStart;
    const cellBg = isLight ? 'rgba(255,255,255,0.92)' : colors.surfaceBg;
    const accent = isLight ? colors.primary : colors.accent;
    const textMain = isLight ? '#09090B' : colors.textColor;
    const textSub = isLight ? '#334155' : colors.textSecondary;
    const textMuted = isLight ? '#64748B' : colors.textMuted;

    const circleLabel =
      data.ritualMeta?.circleLabel ||
      data.stats?.find((s) => s.label.toLowerCase().includes('círculo'))?.value;
    const costLabel =
      data.ritualMeta?.costLabel ||
      data.stats?.find((s) => s.label.toLowerCase().includes('custo'))?.value;
    const headerMeta = [circleLabel, costLabel].filter(Boolean).join(' • ');

    const metaTokens: string[] = [];
    const getStat = (k: string) =>
      data.stats?.find((s) => s.label.toLowerCase().includes(k))?.value;
    const execVal = data.ritualMeta?.execution || getStat('execu');
    const rangeVal = data.ritualMeta?.range || getStat('alcance');
    const targetVal = data.ritualMeta?.target || getStat('alvo');
    const durVal = data.ritualMeta?.duration || getStat('dura');
    const resVal = data.ritualMeta?.resistance || getStat('resist');
    if (execVal) metaTokens.push(`Exec.: ${execVal}`);
    if (rangeVal) metaTokens.push(`Alcance: ${rangeVal}`);
    if (targetVal) metaTokens.push(`Alvo: ${targetVal}`);
    if (durVal) metaTokens.push(`Duração: ${durVal}`);
    if (resVal && resVal.toLowerCase() !== 'nenhuma') metaTokens.push(`Resist.: ${resVal}`);

    return (
      <View
        style={[
          styles.ritualCardOuter,
          {
            backgroundColor: cardBg,
            borderColor: frameBorder,
          },
        ]}
        testID="record-image-card-preview"
      >
        {effectiveBgUri ? (
          <Image
            source={{ uri: effectiveBgUri }}
            style={[
              StyleSheet.absoluteFill,
              { opacity: isLight ? 0.14 : 0.26, borderRadius: 10 },
            ]}
            resizeMode="cover"
          />
        ) : null}

        <View style={[styles.ritualGridFrame, { borderColor: frameBorder, backgroundColor: cellBg }]}>
          {/* Metade Superior Bipartida: Esquerda (Nome + Descrição) | Direita (Elemento + Símbolo) */}
          <View style={[styles.ritualTopSplitRow, { borderBottomColor: frameBorder }]}>
            {/* Coluna Esquerda */}
            <View style={[styles.ritualLeftCol, { borderRightColor: frameBorder }]}>
              {/* Caixa NOME */}
              <View style={[styles.ritualNameBox, { borderBottomColor: frameBorder }]}>
                <View style={[styles.ritualTopAccentStrip, { backgroundColor: accent }]} />
                <Text style={[styles.ritualSectionMicroLabel, { color: textMuted }]}>
                  RITUAL{headerMeta ? ` • ${headerMeta.toUpperCase()}` : ''}
                </Text>
                <Text
                  style={[styles.ritualNameTitle, { color: textMain }]}
                  numberOfLines={2}
                >
                  {data.name || 'Ritual'}
                </Text>
              </View>

              {/* Caixa DESCRIÇÃO */}
              <View style={styles.ritualDescBox}>
                <Text style={[styles.ritualSectionMicroLabel, { color: accent, marginBottom: 4 }]}>
                  DESCRIÇÃO
                </Text>
                {metaTokens.length > 0 && (
                  <Text
                    style={[
                      styles.ritualParamsInline,
                      { color: textSub, borderBottomColor: frameBorder },
                    ]}
                  >
                    {metaTokens.join(' • ')}
                  </Text>
                )}
                <Text
                  style={[styles.ritualDescBody, { color: textMain }]}
                  numberOfLines={compact ? 5 : 14}
                >
                  {data.description || data.summary || 'Sem descrição cadastrada.'}
                </Text>
              </View>
            </View>

            {/* Coluna Direita: ELEMENTO & SÍMBOLO */}
            <View style={styles.ritualRightCol}>
              <View style={[styles.ritualTopAccentStrip, { backgroundColor: accent }]} />
              <Text style={[styles.ritualSectionMicroLabel, { color: textMuted, textAlign: 'center' }]}>
                ELEMENTO
              </Text>
              <Text
                style={[styles.ritualElementTitle, { color: accent }]}
                numberOfLines={1}
              >
                {(data.element && data.element !== 'Nenhum' ? data.element : 'Paranormal').toUpperCase()}
              </Text>

              <View
                style={[
                  styles.ritualSymbolFrame,
                  {
                    borderColor: frameBorder,
                    backgroundColor: isLight ? '#F8FAFC' : 'rgba(0,0,0,0.28)',
                  },
                ]}
              >
                {hasSymbolUri && resolvedSymbol.uri ? (
                  <Image
                    source={{ uri: resolvedSymbol.uri }}
                    style={styles.ritualSymbolImg}
                    resizeMode="contain"
                    testID={
                      resolvedSymbol.source === 'custom'
                        ? 'ritual-card-custom-symbol-image'
                        : 'ritual-card-official-symbol-image'
                    }
                  />
                ) : (
                  <View
                    style={[styles.ritualAutoSigilCircle, { borderColor: accent }]}
                    testID="ritual-card-auto-sigil"
                  >
                    <View style={[styles.ritualAutoSigilInner, { borderColor: frameBorder }]}>
                      <Text style={styles.ritualAutoSigilGlyph}>{theme.elementGlyph}</Text>
                    </View>
                  </View>
                )}
              </View>

              <Text style={[styles.ritualSymbolCaption, { color: textMuted }]}>
                {symbolCaptionText}
              </Text>
            </View>
          </View>

          {/* Metade Inferior (100% Largura): AVANÇADOS */}
          <View style={styles.ritualAdvancedBox}>
            <Text style={[styles.ritualSectionMicroLabel, { color: accent, marginBottom: 6 }]}>
              AVANÇADOS
            </Text>
            {data.extraSections && data.extraSections.length > 0 ? (
              <View style={{ gap: 6 }}>
                {data.extraSections.map((sec, idx) => (
                  <View key={idx}>
                    <Text
                      style={[
                        styles.ritualAdvTierTitle,
                        { color: isLight ? accent : sec.accentColor || accent },
                      ]}
                    >
                      {sec.title}
                    </Text>
                    <Text
                      style={[styles.ritualAdvTierBody, { color: textSub }]}
                      numberOfLines={compact ? 3 : 5}
                    >
                      {sec.content}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.ritualNoAdvancedText, { color: textMuted }]}>
                Nenhum aprimoramento Discente ou Verdadeiro registrado.
              </Text>
            )}

            <View style={styles.ritualFooterRow}>
              <Text style={[styles.ritualFooterText, { color: textMuted }]}>
                {data.bookTitle || 'Compêndio'}{data.pageNumber ? ` • p. ${data.pageNumber}` : ''}
              </Text>
              <Text style={[styles.ritualFooterText, { color: textMuted }]}>
                ORDO COMPANION
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.cardContainer,
        {
          backgroundColor: colors.bgGradientStart,
          borderColor: colors.borderColor,
        },
      ]}
      testID="record-image-card-preview"
    >
      {effectiveBgUri ? (
        <Image
          source={{ uri: effectiveBgUri }}
          style={[StyleSheet.absoluteFill, { opacity: 0.22, borderRadius: 14 }]}
          resizeMode="cover"
        />
      ) : null}
      {/* Moldura Interna Ornamental */}
      <View style={[styles.innerFrame, { borderColor: colors.borderColor }]}>
        {/* Cantoneiras Visuais */}
        <View style={[styles.cornerTL, { borderColor: colors.accent }]} />
        <View style={[styles.cornerTR, { borderColor: colors.accent }]} />
        <View style={[styles.cornerBL, { borderColor: colors.accent }]} />
        <View style={[styles.cornerBR, { borderColor: colors.accent }]} />

        {/* 1. Header Badges: Categoria, Elemento e Livro */}
        <View style={styles.headerBadgesRow}>
          <View style={[styles.badge, { backgroundColor: colors.badgeBg, borderColor: colors.borderColor }]}>
            <Text style={[styles.badgeText, { color: colors.badgeText }]}>
              {((data.categoryLabel || data.category) || 'REGISTRO').toUpperCase()}
            </Text>
          </View>

          {data.element && (
            <View
              style={[
                styles.badge,
                styles.elementBadgeRow,
                { backgroundColor: colors.badgeBg, borderColor: colors.accent },
              ]}
            >
              {standardElementSymbolUri ? (
                <Image
                  source={{ uri: standardElementSymbolUri }}
                  style={styles.badgeSymbolIcon}
                  resizeMode="contain"
                />
              ) : null}
              <Text style={[styles.badgeText, { color: colors.accent }]}>
                {standardElementSymbolUri
                  ? data.element.toUpperCase()
                  : `${theme.elementGlyph} ${data.element.toUpperCase()}`}
              </Text>
            </View>
          )}

          <View style={styles.sourceWrap}>
            <Text style={[styles.sourceText, { color: colors.textMuted }]}>
              {data.bookTitle || 'Compêndio'}{data.pageNumber ? ` • p. ${data.pageNumber}` : ''}
            </Text>
          </View>
        </View>

        {/* 2. Título do Registro (+ Retrato opcional do Agente) */}
        <View style={styles.titleBlockRow}>
          {data.avatarUri && validateAvatarDataUri(data.avatarUri).valid ? (
            <Image
              source={{ uri: data.avatarUri }}
              style={[styles.cardAvatarImage, { borderColor: colors.accent }]}
              testID="record-image-card-avatar"
            />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.textColor }]} numberOfLines={2}>
              {data.name || 'Registro'}
            </Text>

            {data.subCategory && data.subCategory !== data.name && (
              <Text style={[styles.subCategory, { color: colors.accent }]}>
                {data.subCategory.toUpperCase()}
              </Text>
            )}
          </View>
        </View>

        {/* Divisória com Cor do Tema */}
        <View style={[styles.divider, { backgroundColor: colors.accent }]} />

        {/* 3. Grid de Estatísticas / Parâmetros */}
        {data.stats && data.stats.length > 0 && (
          <View style={styles.statsGrid}>
            {data.stats.slice(0, 6).map((st, i) => (
              <View
                key={i}
                style={[
                  styles.statBox,
                  {
                    backgroundColor: colors.surfaceBg,
                    borderColor: st.highlight ? colors.accent : colors.borderColor,
                    borderWidth: st.highlight ? 1.5 : 1,
                  },
                ]}
              >
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  {(st.label || 'INFO').toUpperCase()}
                </Text>
                <Text
                  style={[
                    styles.statValue,
                    { color: st.highlight ? colors.accent : colors.textColor },
                  ]}
                  numberOfLines={1}
                >
                  {st.value || '—'}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* 4. Resumo em Itálico (se houver) */}
        {data.summary ? (
          <View
            style={[
              styles.summaryBox,
              {
                backgroundColor: colors.surfaceBg,
                borderColor: colors.borderColor,
                borderLeftColor: colors.accent,
              },
            ]}
          >
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
              "{data.summary}"
            </Text>
          </View>
        ) : null}

        {/* 5. Descrição do Registro */}
        <View style={styles.descriptionWrap}>
          <Text
            style={[styles.descriptionText, { color: colors.textColor }]}
            numberOfLines={compact ? 4 : 14}
          >
            {data.description || 'Nenhum detalhe adicional disponível.'}
          </Text>
        </View>

        {/* 6. Seções Extras (Discente, Verdadeiro, etc.) */}
        {data.extraSections && data.extraSections.length > 0 && (
          <View style={styles.extraSectionsWrap}>
            {data.extraSections.slice(0, 2).map((sec, idx) => (
              <View key={idx} style={styles.extraSecItem}>
                <Text style={[styles.extraSecTitle, { color: sec.accentColor || colors.accent }]}>
                  {sec.title}
                </Text>
                <Text style={[styles.extraSecContent, { color: colors.textSecondary }]} numberOfLines={3}>
                  {sec.content}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* 7. Rodapé Institucional Ordo Realitas */}
        <View style={[styles.footer, { borderTopColor: colors.borderColor }]}>
          <Text style={[styles.mottoText, { color: colors.textMuted }]} numberOfLines={1}>
            "{theme.motto}"
          </Text>
          <View style={styles.footerBrandRow}>
            <Text style={[styles.sealText, { color: colors.primary }]}>
              ORDO REALITAS • COMPÊNDIO OFICIAL
            </Text>
            <Text style={[styles.appBrandText, { color: colors.textMuted }]}>
              ORDO COMPANION
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 2,
    padding: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  innerFrame: {
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 16,
    position: 'relative',
    minHeight: 280,
  },
  cornerTL: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 14,
    height: 14,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
  },
  cornerTR: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 14,
    height: 14,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
  },
  cornerBL: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    width: 14,
    height: 14,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 14,
    height: 14,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
  },
  headerBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  elementBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  badgeSymbolIcon: {
    width: 14,
    height: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sourceWrap: {
    marginLeft: 'auto',
  },
  sourceText: {
    fontSize: 11,
    fontWeight: '600',
  },
  titleBlockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  cardAvatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  subCategory: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  divider: {
    height: 2,
    borderRadius: 1,
    opacity: 0.85,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 85,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  summaryBox: {
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderLeftWidth: 4,
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 13,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  descriptionWrap: {
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 13.5,
    lineHeight: 20,
    opacity: 0.95,
  },
  extraSectionsWrap: {
    gap: 8,
    marginBottom: 12,
  },
  extraSecItem: {
    paddingTop: 4,
  },
  extraSecTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  extraSecContent: {
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
  },
  mottoText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    marginBottom: 6,
  },
  footerBrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sealText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  appBrandText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  ritualCardOuter: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 2,
    padding: 8,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  ritualGridFrame: {
    borderWidth: 2.5,
    borderRadius: 6,
    overflow: 'hidden',
  },
  ritualTopSplitRow: {
    flexDirection: 'row',
    borderBottomWidth: 2.5,
    minHeight: 220,
  },
  ritualLeftCol: {
    flex: 1.22,
    borderRightWidth: 2.5,
  },
  ritualRightCol: {
    flex: 0.98,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
  },
  ritualTopAccentStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
  },
  ritualNameBox: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 2.5,
    position: 'relative',
  },
  ritualSectionMicroLabel: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  ritualNameTitle: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
    lineHeight: 21,
  },
  ritualDescBox: {
    padding: 10,
    flex: 1,
  },
  ritualParamsInline: {
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 15,
    paddingBottom: 6,
    marginBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  ritualDescBody: {
    fontSize: 12,
    lineHeight: 17,
  },
  ritualElementTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 6,
  },
  ritualSymbolFrame: {
    width: '94%',
    aspectRatio: 1,
    maxWidth: 140,
    maxHeight: 140,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    marginVertical: 4,
  },
  ritualSymbolImg: {
    width: '100%',
    height: '100%',
  },
  ritualAutoSigilCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ritualAutoSigilInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ritualAutoSigilGlyph: {
    fontSize: 28,
  },
  ritualSymbolCaption: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  ritualAdvancedBox: {
    padding: 10,
  },
  ritualAdvTierTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    marginBottom: 1,
  },
  ritualAdvTierBody: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  ritualNoAdvancedText: {
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  ritualFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 6,
  },
  ritualFooterText: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
