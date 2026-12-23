import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { resolveElementSymbolUri } from '../utils/officialRitualSymbols';

export type AttributeKey = 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG';

export interface SolidElementSealColors {
  bg: string;
  text: string;
  border: string;
}

/**
 * Cores canônicas dos selos sólidos retangulares presentes nos PDFs oficiais
 * (Livro Base p. 181 e Sobrevivendo ao Horror p. 50).
 */
export function getSolidElementSealColors(
  element?: string,
  isDark = true
): SolidElementSealColors {
  const el = String(element || '').trim();
  if (el.includes('Sangue') && el.includes('Conhecimento')) {
    return { bg: '#065F46', text: '#ECFDF5', border: '#064E3B' };
  }
  if (el.includes('Sangue')) {
    return { bg: '#8F161D', text: '#FAF6EE', border: '#6E1015' };
  }
  if (el.includes('Morte')) {
    return isDark
      ? { bg: '#27272A', text: '#F4F4F5', border: '#52525B' }
      : { bg: '#141416', text: '#F4F4F5', border: '#09090B' };
  }
  if (el.includes('Conhecimento')) {
    return { bg: '#C59315', text: '#161106', border: '#8F6A0C' };
  }
  if (el.includes('Energia')) {
    return { bg: '#6B21A8', text: '#FAF5FF', border: '#4C1D95' };
  }
  if (el.includes('Medo')) {
    return { bg: '#0C4A6E', text: '#F0F9FF', border: '#082F49' };
  }
  if (el.startsWith('Variável')) {
    return { bg: '#065F46', text: '#ECFDF5', border: '#064E3B' };
  }
  return isDark
    ? { bg: '#2D2A26', text: '#F2ECE1', border: '#4A433B' }
    : { bg: '#2E2922', text: '#F6F2E8', border: '#1C1915' };
}

export interface OrdoSectionBannerProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  testID?: string;
}

/**
 * Cabeçalho de seção adaptativo ao estilo visual ativo:
 * - dossie: faixa sólida de tinta estilo Livro Base / Ficha Oficial
 * - arquivos_secretos: barra noir com filete lateral primary e estética classificada
 * - cris_glass: barra translúcida em cápsula com indicador luminoso
 * - classico: título simples original
 */
export const OrdoSectionBanner: React.FC<OrdoSectionBannerProps> = ({
  title,
  subtitle,
  rightSlot,
  testID,
}) => {
  const { colors, visualStyle, visualStyleId, isDark } = useTheme();

  if (visualStyleId === 'dossie') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.dossieWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderLeftColor: colors.primary,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text
            style={[
              bannerStyles.dossieTitle,
              {
                color: visualStyle.surfaces.inkBarText,
                fontFamily: visualStyle.fonts.display,
              },
            ]}
            numberOfLines={1}
          >
            {title.toUpperCase()}
          </Text>
          {subtitle ? (
            <Text
              style={[
                bannerStyles.dossieSub,
                {
                  color: visualStyle.surfaces.inkBarText,
                  fontFamily: visualStyle.fonts.mono,
                },
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'arquivos_secretos') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.arquivosWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderColor: colors.border,
            borderLeftColor: colors.primary,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text
            style={[
              bannerStyles.arquivosTitle,
              {
                color: visualStyle.surfaces.inkBarText,
                fontFamily: visualStyle.fonts.display,
              },
            ]}
            numberOfLines={1}
          >
            {title.toUpperCase()}
          </Text>
          {subtitle ? (
            <Text
              style={[
                bannerStyles.arquivosSub,
                {
                  color: '#D8C6A8',
                  fontFamily: visualStyle.fonts.mono,
                },
              ]}
              numberOfLines={1}
            >
              [{subtitle.toUpperCase()}]
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'cris_glass') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.crisWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={bannerStyles.crisLeft}>
          <View style={[bannerStyles.crisDot, { backgroundColor: colors.primary }]} />
          <View style={bannerStyles.textGroup}>
            <Text
              style={[
                bannerStyles.crisTitle,
                {
                  color: colors.text,
                  fontFamily: visualStyle.fonts.display,
                },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={[
                  bannerStyles.crisSub,
                  {
                    color: colors.textMuted,
                    fontFamily: visualStyle.fonts.mono,
                  },
                ]}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'grimorio_oculto') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.grimorioWrap,
          {
            borderBottomColor: colors.primary,
          },
        ]}
      >
        <View style={[bannerStyles.grimorioLine, { backgroundColor: colors.primary }]} />
        <Text
          style={[
            bannerStyles.grimorioTitle,
            {
              color: colors.text,
              fontFamily: visualStyle.fonts.display,
            },
          ]}
          numberOfLines={1}
        >
          ✦ {title.toUpperCase()} ✦
        </Text>
        <View style={[bannerStyles.grimorioLine, { backgroundColor: colors.primary }]} />
        {rightSlot ? <View style={{ marginLeft: 6 }}>{rightSlot}</View> : null}
      </View>
    );
  }

  if (visualStyleId === 'foco_tatico') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.focoWrap,
          {
            borderLeftColor: colors.primary,
            backgroundColor: visualStyle.surfaces.inkBarBg,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text
            style={[
              bannerStyles.focoTitle,
              {
                color: colors.text,
              },
            ]}
            numberOfLines={1}
          >
            {title.toUpperCase()}
          </Text>
          {subtitle ? (
            <Text
              style={[
                bannerStyles.focoSub,
                {
                  color: colors.textMuted,
                  fontFamily: visualStyle.fonts.mono,
                },
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'neo_brutal') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.focoWrap,
          {
            backgroundColor: colors.primary,
            borderWidth: 2,
            borderLeftWidth: 2,
            borderColor: isDark ? '#09090B' : visualStyle.surfaces.borderStrong,
            borderRadius: 4,
            shadowColor: isDark ? '#000000' : visualStyle.surfaces.borderStrong,
            shadowOffset: { width: 3, height: 3 },
            shadowOpacity: isDark ? 0.85 : 1,
            shadowRadius: 0,
            elevation: 4,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text
            style={[bannerStyles.focoTitle, { color: visualStyle.surfaces.onPrimary, fontFamily: visualStyle.fonts.display }]}
            numberOfLines={1}
          >
            {title.toUpperCase()}
          </Text>
          {subtitle ? (
            <Text style={[bannerStyles.focoSub, { color: visualStyle.surfaces.onPrimary, opacity: 0.9 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'crt_terminal') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.arquivosWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderColor: colors.primary,
            borderLeftColor: colors.primary,
            borderStyle: 'dashed',
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text style={[bannerStyles.dossieTitle, { color: colors.primary, fontFamily: visualStyle.fonts.mono }]} numberOfLines={1}>
            [ SYS // {title.toUpperCase()} ]
          </Text>
          {subtitle ? (
            <Text style={[bannerStyles.focoSub, { color: colors.textMuted, fontFamily: visualStyle.fonts.mono }]} numberOfLines={1}>
              {`> ${subtitle}`}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'hud_tatico') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.focoWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderWidth: 1,
            borderColor: colors.border,
            borderLeftWidth: 3.5,
            borderLeftColor: colors.primary,
            borderRadius: 2,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text style={[bannerStyles.arquivosTitle, { color: colors.text, fontFamily: visualStyle.fonts.display }]} numberOfLines={1}>
            SEC // {title.toUpperCase()}
          </Text>
          {subtitle ? (
            <Text style={[bannerStyles.focoSub, { color: colors.primary, fontFamily: visualStyle.fonts.mono }]} numberOfLines={1}>
              {subtitle.toUpperCase()}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'art_deco') {
    return (
      <View testID={testID} style={bannerStyles.grimorioWrap}>
        <View style={[bannerStyles.grimorioLine, { backgroundColor: colors.primary, height: 1.5 }]} />
        <Text
          style={[bannerStyles.grimorioTitle, { color: colors.text, fontFamily: visualStyle.fonts.display, letterSpacing: 1.6 }]}
          numberOfLines={1}
        >
          ◆ {title.toUpperCase()} ◆
        </Text>
        <View style={[bannerStyles.grimorioLine, { backgroundColor: colors.primary, height: 1.5 }]} />
        {rightSlot ? <View style={{ marginLeft: 6 }}>{rightSlot}</View> : null}
      </View>
    );
  }

  if (visualStyleId === 'e_ink') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.dossieWrap,
          {
            backgroundColor: visualStyle.surfaces.inkBarBg,
            borderWidth: 1.5,
            borderColor: visualStyle.surfaces.borderStrong,
            borderLeftWidth: 1.5,
            borderLeftColor: visualStyle.surfaces.borderStrong,
          },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text style={[bannerStyles.dossieTitle, { color: visualStyle.surfaces.inkBarText, fontFamily: visualStyle.fonts.display }]} numberOfLines={1}>
            {title.toUpperCase()}
          </Text>
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'caderno_campo') {
    return (
      <View
        testID={testID}
        style={[
          bannerStyles.classicWrap,
          { borderBottomWidth: 1.5, borderBottomColor: visualStyle.surfaces.borderStrong, borderStyle: 'dashed', paddingBottom: 4 },
        ]}
      >
        <View style={bannerStyles.textGroup}>
          <Text style={[bannerStyles.classicTitle, { color: colors.text, fontFamily: visualStyle.fonts.display }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[bannerStyles.classicSub, { color: colors.textMuted, fontFamily: visualStyle.fonts.mono }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
    );
  }

  if (visualStyleId === 'suico_industrial' || visualStyleId === 'soft_craft') {
    return (
      <View
        testID={testID}
        style={[
          visualStyleId === 'soft_craft' ? bannerStyles.crisWrap : bannerStyles.classicWrap,
          visualStyleId === 'soft_craft'
            ? { backgroundColor: visualStyle.surfaces.inkBarBg, borderColor: colors.border, borderRadius: 12 }
            : { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 5 },
        ]}
      >
        <View style={bannerStyles.crisLeft}>
          <View style={[bannerStyles.crisDot, { backgroundColor: colors.primary }]} />
          <View style={bannerStyles.textGroup}>
            <Text style={[bannerStyles.crisTitle, { color: colors.text, fontFamily: visualStyle.fonts.display }]} numberOfLines={1}>
              {visualStyleId === 'suico_industrial' ? title.toUpperCase() : title}
            </Text>
          </View>
        </View>
        {rightSlot}
      </View>
    );
  }

  // classico
  return (
    <View testID={testID} style={bannerStyles.classicWrap}>
      <View style={bannerStyles.textGroup}>
        <Text style={[bannerStyles.classicTitle, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[bannerStyles.classicSub, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
};

export interface OrdoClassifiedStampProps {
  label?: string;
  color?: string;
  compact?: boolean;
}

/**
 * Carimbo inclinado estilo "RESTRITO // ORDO" exibido em Arquivos Secretos.
 */
export const OrdoClassifiedStamp: React.FC<OrdoClassifiedStampProps> = ({
  label = 'RESTRITO',
  color,
  compact = false,
}) => {
  const { colors, visualStyle } = useTheme();
  const stampColor = color || colors.primary;

  return (
    <View
      style={[
        stampStyles.box,
        compact && stampStyles.boxCompact,
        { borderColor: stampColor },
      ]}
    >
      <Text
        style={[
          stampStyles.text,
          compact && stampStyles.textCompact,
          { color: stampColor, fontFamily: visualStyle.fonts.mono },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

export interface AttributePentagramItem {
  key: AttributeKey;
  label: string;
  baseValue: number;
  effectiveValue: number;
  itemBonus: number;
  onDecrement: () => void;
  onIncrement: () => void;
  onRoll: () => void;
}

export interface AttributePentagramViewProps {
  items: AttributePentagramItem[];
  nexLabel?: string;
}

const PENTAGRAM_COORDS: Record<AttributeKey, { angleDeg: number }> = {
  AGI: { angleDeg: -90 },
  INT: { angleDeg: -18 },
  VIG: { angleDeg: 54 },
  PRE: { angleDeg: 126 },
  FOR: { angleDeg: 198 },
};

const STAR_EDGES: Array<[AttributeKey, AttributeKey]> = [
  ['AGI', 'VIG'],
  ['VIG', 'FOR'],
  ['FOR', 'INT'],
  ['INT', 'PRE'],
  ['PRE', 'AGI'],
];

/**
 * Pentagrama / Anel de 5 Atributos inspirado na Ficha Oficial (Livro Base p. 329).
 * Implementado com Views geométricas puras para 100% de compatibilidade com Android Hermes,
 * Web/PC PWA e Node.js test runner (zero dependência nativa C++ SVG).
 */
export const AttributePentagramView: React.FC<AttributePentagramViewProps> = ({
  items,
  nexLabel,
}) => {
  const { colors, isDark, visualStyle, visualStyleId } = useTheme();
  const { width } = useWindowDimensions();

  // Escala proporcional para smartphones estreitos (< 360px) sem overflow horizontal
  const isCompact = width < 380;
  const boardSize = isCompact ? Math.min(Math.max(width - 56, 260), 300) : 318;
  const boardHeight = isCompact ? boardSize - 10 : 302;
  const nodeWidth = isCompact ? 76 : 86;
  const nodeHeight = isCompact ? 80 : 84;
  const radius = isCompact ? boardSize * 0.345 : 108;
  const centerX = boardSize / 2;
  const centerY = boardHeight / 2 + 4;
  const ringRadius = radius;
  const coreSize = isCompact ? 68 : 78;

  const sigilosUri = resolveElementSymbolUri('sigilos', isDark ? 'onDark' : 'onLight');

  const points: Record<AttributeKey, { x: number; y: number }> = {
    AGI: { x: centerX, y: centerY },
    FOR: { x: centerX, y: centerY },
    INT: { x: centerX, y: centerY },
    PRE: { x: centerX, y: centerY },
    VIG: { x: centerX, y: centerY },
  };

  for (const key of Object.keys(PENTAGRAM_COORDS) as AttributeKey[]) {
    const rad = (PENTAGRAM_COORDS[key].angleDeg * Math.PI) / 180;
    points[key] = {
      x: centerX + radius * Math.cos(rad),
      y: centerY + radius * Math.sin(rad),
    };
  }

  const nodeRadius =
    visualStyleId === 'arquivos_secretos'
      ? 0
      : visualStyleId === 'cris_glass'
      ? 14
      : 4;

  const edgeColor =
    visualStyleId === 'cris_glass' ? colors.primary : visualStyle.surfaces.borderStrong;

  return (
    <View style={pentagramStyles.outer} testID="attribute-pentagram-view">
      <View style={[pentagramStyles.board, { width: boardSize, height: boardHeight }]}>
        {/* Anel externo sutil */}
        <View
          pointerEvents="none"
          style={[
            pentagramStyles.outerRing,
            {
              width: ringRadius * 2,
              height: ringRadius * 2,
              borderRadius: ringRadius,
              left: centerX - ringRadius,
              top: centerY - ringRadius,
              borderColor: visualStyle.surfaces.borderStrong,
              borderStyle: visualStyleId === 'cris_glass' ? 'dashed' : 'solid',
            },
          ]}
        />

        {/* Anel interno de destaque */}
        <View
          pointerEvents="none"
          style={[
            pentagramStyles.innerRing,
            {
              width: ringRadius * 1.56,
              height: ringRadius * 1.56,
              borderRadius: ringRadius * 0.78,
              left: centerX - ringRadius * 0.78,
              top: centerY - ringRadius * 0.78,
              borderColor: colors.primary,
            },
          ]}
        />

        {/* Estrela de pentagrama conectando os 5 atributos */}
        {STAR_EDGES.map(([fromKey, toKey]) => {
          const p1 = points[fromKey];
          const p2 = points[toKey];
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const length = Math.sqrt(dx * dx + dy * dy);
          const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;
          return (
            <View
              key={`${fromKey}-${toKey}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: length,
                height: 1.25,
                left: midX - length / 2,
                top: midY - 0.625,
                backgroundColor: edgeColor,
                opacity: visualStyleId === 'cris_glass' ? 0.34 : 0.42,
                transform: [{ rotate: `${angleDeg}deg` }],
              }}
            />
          );
        })}

        {/* Núcleo central estilo Ficha Oficial */}
        <View
          pointerEvents="none"
          style={[
            pentagramStyles.core,
            {
              width: coreSize,
              height: coreSize,
              borderRadius: coreSize / 2,
              left: centerX - coreSize / 2,
              top: centerY - coreSize / 2,
              backgroundColor:
                visualStyleId === 'dossie'
                  ? visualStyle.surfaces.inkBarBg
                  : visualStyle.surfaces.cardElevatedBg,
              borderColor:
                visualStyleId === 'cris_glass'
                  ? colors.primary
                  : visualStyle.surfaces.borderStrong,
            },
          ]}
        >
          {sigilosUri ? (
            <Image
              source={{ uri: sigilosUri }}
              style={pentagramStyles.coreWatermark}
              resizeMode="contain"
            />
          ) : null}
          <Text
            style={[
              pentagramStyles.coreTitle,
              {
                color:
                  visualStyleId === 'dossie'
                    ? visualStyle.surfaces.inkBarText
                    : colors.text,
                fontFamily: visualStyle.fonts.display,
              },
            ]}
          >
            ATRIBUTOS
          </Text>
          {nexLabel ? (
            <Text
              style={[
                pentagramStyles.coreSub,
                {
                  color:
                    visualStyleId === 'dossie'
                      ? visualStyle.surfaces.inkBarText
                      : colors.textMuted,
                  fontFamily: visualStyle.fonts.mono,
                },
              ]}
            >
              {nexLabel}
            </Text>
          ) : null}
        </View>

        {/* Nós interativos dos 5 atributos */}
        {items.map((item) => {
          const pt = points[item.key];
          return (
            <View
              key={item.key}
              style={[
                pentagramStyles.node,
                {
                  width: nodeWidth,
                  minHeight: nodeHeight,
                  left: pt.x - nodeWidth / 2,
                  top: pt.y - nodeHeight / 2,
                  borderRadius: nodeRadius,
                  backgroundColor: visualStyle.surfaces.cardElevatedBg,
                  borderColor:
                    visualStyleId === 'dossie'
                      ? visualStyle.surfaces.borderStrong
                      : visualStyleId === 'cris_glass'
                      ? colors.primary
                      : colors.border,
                  borderWidth: visualStyleId === 'dossie' ? 1.5 : 1,
                },
              ]}
            >
              <Text
                style={[
                  pentagramStyles.nodeCode,
                  {
                    color: colors.textMuted,
                    fontFamily: visualStyle.fonts.mono,
                  },
                ]}
              >
                {item.key}
              </Text>

              <View style={pentagramStyles.stepperRow}>
                <TouchableOpacity
                  onPress={item.onDecrement}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 2 }}
                  accessibilityLabel={`Diminuir ${item.key}`}
                >
                  <Ionicons name="remove-circle-outline" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
                <Text
                  style={[
                    pentagramStyles.nodeValue,
                    {
                      color: colors.text,
                      fontFamily: visualStyle.fonts.display,
                    },
                  ]}
                  testID={`sheet-attr-value-${item.key}`}
                >
                  {item.effectiveValue}
                </Text>
                <TouchableOpacity
                  onPress={item.onIncrement}
                  hitSlop={{ top: 6, bottom: 6, left: 2, right: 4 }}
                  accessibilityLabel={`Aumentar ${item.key}`}
                >
                  <Ionicons name="add-circle-outline" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {item.itemBonus !== 0 ? (
                <Text
                  style={[pentagramStyles.bonusTag, { color: '#10B981' }]}
                  testID={`sheet-attr-base-${item.key}`}
                  numberOfLines={1}
                >
                  Base {item.baseValue} ({item.itemBonus > 0 ? `+${item.itemBonus}` : item.itemBonus})
                </Text>
              ) : null}

              <TouchableOpacity
                style={[
                  pentagramStyles.rollBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                    borderRadius: visualStyle.radii.button,
                  },
                ]}
                testID={`btn-roll-attr-${item.key}`}
                onPress={item.onRoll}
              >
                <Ionicons name="dice-outline" size={11} color={colors.primary} />
                <Text
                  style={[
                    pentagramStyles.rollBtnText,
                    { color: isDark ? colors.text : colors.primary },
                  ]}
                >
                  Rolar
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const bannerStyles = StyleSheet.create({
  textGroup: {
    flex: 1,
    minWidth: 0,
  },
  dossieWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderLeftWidth: 3.5,
    borderRadius: 2,
    marginBottom: 8,
  },
  dossieTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  dossieSub: {
    fontSize: 9.5,
    opacity: 0.78,
    marginTop: 1,
  },
  arquivosWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 0,
    marginBottom: 8,
  },
  arquivosTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  arquivosSub: {
    fontSize: 9.5,
    letterSpacing: 0.6,
    marginTop: 1,
  },
  crisWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 8,
  },
  grimorioWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    marginBottom: 8,
  },
  grimorioLine: {
    flex: 1,
    height: 1,
    opacity: 0.55,
  },
  grimorioTitle: {
    fontSize: 13.5,
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  focoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderLeftWidth: 2.5,
    borderRadius: 4,
    marginBottom: 6,
  },
  focoTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  focoSub: {
    fontSize: 9.5,
    marginTop: 1,
  },
  crisLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  crisDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  crisTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  crisSub: {
    fontSize: 10,
  },
  classicWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  classicTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  classicSub: {
    fontSize: 11,
  },
});

const stampStyles = StyleSheet.create({
  box: {
    borderWidth: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    transform: [{ rotate: '-3deg' }],
    alignSelf: 'flex-start',
  },
  boxCompact: {
    borderWidth: 1.5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  textCompact: {
    fontSize: 8.5,
    letterSpacing: 0.8,
  },
});

const pentagramStyles = StyleSheet.create({
  outer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    width: '100%',
  },
  board: {
    position: 'relative',
  },
  outerRing: {
    position: 'absolute',
    borderWidth: 1.2,
    opacity: 0.55,
  },
  innerRing: {
    position: 'absolute',
    borderWidth: 0.8,
    opacity: 0.25,
  },
  core: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 4,
  },
  coreWatermark: {
    position: 'absolute',
    width: '90%',
    height: '90%',
    opacity: 0.14,
  },
  coreTitle: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  coreSub: {
    fontSize: 8,
    opacity: 0.85,
    marginTop: 1,
    textAlign: 'center',
  },
  node: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 4,
    gap: 2,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  nodeCode: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nodeValue: {
    fontSize: 18,
    fontWeight: '900',
    minWidth: 20,
    textAlign: 'center',
  },
  bonusTag: {
    fontSize: 8,
    fontWeight: '700',
  },
  rollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 1,
  },
  rollBtnText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
});
