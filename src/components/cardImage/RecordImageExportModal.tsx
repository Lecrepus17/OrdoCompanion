import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { CompendiumEntity } from '../../types/compendium';
import { RecordPreviewTarget } from '../../types/recordPreview';
import { extractRecordCardData } from '../../services/cardImage/cardDataExtractor';
import {
  downloadCardImage,
  formatRecordTextForSharing,
  shareCardImage,
} from '../../services/cardImage/cardExportService';
import {
  getAllCardThemes,
  getCardThemeById,
  resolveRecordTheme,
} from '../../services/cardImage/themeRegistry';
import { CardLayoutPreset, CardThemeDefinition } from '../../services/cardImage/types';
import { RecordImageCard } from './RecordImageCard';
import { copyToClipboard } from '../../utils/clipboard';
import { pickRitualSymbolImage } from '../../utils/ritualSymbolImage';
import { resolveElementSymbolUri } from '../../utils/officialRitualSymbols';
import { RitualCardsBatchPrintModal } from '../RitualCardsBatchPrintModal';
import { RitualSymbolPickerModal } from '../RitualSymbolPickerModal';

export interface RecordImageExportModalProps {
  visible: boolean;
  target: CompendiumEntity | RecordPreviewTarget | null;
  onClose: () => void;
}

export const RecordImageExportModal: React.FC<RecordImageExportModalProps> = ({
  visible,
  target,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const isLandscape = windowWidth > windowHeight || windowHeight < 520;

  const cardViewRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1. Extração dos dados do card
  const cardData = useMemo(() => {
    if (!target) return null;
    return extractRecordCardData(target);
  }, [target]);

  // 2. Tema recomendado automaticamente (pelo elemento ou categoria)
  const recommendedTheme = useMemo(() => {
    if (!target) return getCardThemeById('padrao_ordo');
    return resolveRecordTheme(target);
  }, [target]);

  // 3. Tema selecionado atualmente (permite o usuário testar outros estilos)
  const [selectedThemeId, setSelectedThemeId] = useState<string>(recommendedTheme.id);
  const [layoutPreset, setLayoutPreset] = useState<CardLayoutPreset>('standard');
  const [printFriendlyLight, setPrintFriendlyLight] = useState<boolean>(false);
  const [customSymbolUri, setCustomSymbolUri] = useState<string | null | undefined>(undefined);
  const [customBgUri, setCustomBgUri] = useState<string | undefined>(undefined);
  const [symbolGalleryOpen, setSymbolGalleryOpen] = useState<boolean>(false);
  const [batchA4ModalOpen, setBatchA4ModalOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Limpa timer de feedback ao desmontar
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Sincroniza tema recomendado quando o target mudar
  useEffect(() => {
    if (visible && recommendedTheme) {
      setSelectedThemeId(recommendedTheme.id);
      setLayoutPreset(cardData?.category === 'ritual' ? 'ritual_card' : 'standard');
      setPrintFriendlyLight(false);
      setCustomSymbolUri(undefined);
      setCustomBgUri(undefined);
      setFeedbackMsg(null);
    }
  }, [visible, recommendedTheme, cardData?.category, cardData?.id]);

  // Interceptação de hardware back press no Android
  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const activeTheme: CardThemeDefinition = useMemo(() => {
    return getCardThemeById(selectedThemeId);
  }, [selectedThemeId]);

  const allThemes = useMemo(() => getAllCardThemes(), []);

  const effectiveSymbolValue =
    customSymbolUri === null
      ? undefined
      : customSymbolUri ?? cardData?.symbolImageUri;

  const effectiveCardData = useMemo(() => {
    if (!cardData) return null;
    return {
      ...cardData,
      symbolImageUri: effectiveSymbolValue,
      customBgImageUri: customBgUri ?? cardData.customBgImageUri,
    };
  }, [cardData, effectiveSymbolValue, customBgUri]);

  if (!visible || !cardData || !effectiveCardData) return null;

  const isRitual = cardData.category === 'ritual';

  const handleSelectSymbolFromGallery = (nextValue: string | undefined) => {
    setCustomSymbolUri(nextValue ?? null);
    showFeedback(
      nextValue
        ? 'Símbolo aplicado na carta!'
        : 'Símbolo automático restaurado na carta!'
    );
  };

  const handlePickCustomBg = async () => {
    const res = await pickRitualSymbolImage();
    if (res.cancelled) return;
    if (!res.ok || !res.dataUri) {
      showFeedback(res.reason || 'Não foi possível carregar a imagem de fundo.');
      return;
    }
    setCustomBgUri(res.dataUri);
    showFeedback('Imagem de fundo personalizada aplicada!');
  };

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackMsg(null);
    }, 3200);
  };

  // Handler de Download (PNG direto)
  const handleDownload = async () => {
    try {
      setIsExporting(true);
      const res = await downloadCardImage(effectiveCardData, activeTheme, {
        format: 'png',
        cardViewRef,
        layoutPreset,
        printFriendlyLight,
        customBgImageUri: customBgUri,
      });
      if (res.cancelled) {
        return;
      }
      if (res.success) {
        if (Platform.OS === 'web') {
          showFeedback(`Download concluído: ${res.fileName}`);
        } else {
          showFeedback('Card PNG salvo com sucesso!');
        }
      } else {
        showFeedback(`Aviso: ${res.error || 'Não foi possível exportar'}`);
      }
    } catch (err: any) {
      showFeedback(`Erro: ${err?.message || 'Falha ao baixar imagem'}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Handler de Compartilhamento (PNG direto)
  const handleShare = async () => {
    try {
      setIsExporting(true);
      const res = await shareCardImage(effectiveCardData, activeTheme, {
        format: 'png',
        cardViewRef,
        layoutPreset,
        printFriendlyLight,
        customBgImageUri: customBgUri,
      });
      if (res.success) {
        showFeedback(res.sharedAsFile ? 'Imagem compartilhada!' : 'Registro compartilhado!');
      }
    } catch (err: any) {
      showFeedback(`Erro ao compartilhar: ${err?.message || 'Falha'}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Handler de Cópia de Texto
  const handleCopyText = async () => {
    try {
      const text = formatRecordTextForSharing(cardData, activeTheme);
      const ok = await copyToClipboard(text, cardData.name);
      if (ok) {
        showFeedback('Texto do registro copiado/compartilhado com sucesso!');
      } else {
        showFeedback('Falha ao copiar texto.');
      }
    } catch {
      showFeedback('Falha ao copiar texto.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Fechar ao tocar fora"
        />

        <View
          style={[
            styles.modalBox,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              height: isLandscape ? '98%' : '92%',
              maxHeight: isLandscape ? '98%' : '94%',
              maxWidth: isLandscape ? 740 : 620,
            },
          ]}
        >
          {/* 1. Header do Modal */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.border,
                paddingVertical: isLandscape ? 8 : 14,
              },
            ]}
          >
            <View style={styles.headerTitleWrap}>
              <View style={styles.titleWithIcon}>
                <Ionicons name="image" size={isLandscape ? 18 : 20} color={colors.primary} />
                <Text
                  style={[
                    styles.headerTitle,
                    { color: colors.text, fontSize: isLandscape ? 15 : 17 },
                  ]}
                >
                  Gerar Imagem do Registro
                </Text>
              </View>
              {!isLandscape && (
                <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                  Tema automático baseado no {cardData.element ? `elemento (${cardData.element})` : `tipo (${cardData.categoryLabel})`}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: colors.surfaceElevated }]}
              onPress={onClose}
              accessibilityLabel="Fechar modal"
              testID="close-card-modal-btn"
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Feedback Toast */}
          {feedbackMsg && (
            <View style={[styles.feedbackBanner, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
              <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
              <Text style={[styles.feedbackText, { color: colors.text }]}>{feedbackMsg}</Text>
            </View>
          )}

          {/* 2. Seletor de Temas e Fundos (Carrossel Horizontal) */}
          <View
            style={[
              styles.themeSelectorContainer,
              { paddingVertical: isLandscape ? 4 : 10 },
            ]}
          >
            <Text
              style={[
                styles.sectionLabel,
                { color: colors.textMuted, marginBottom: isLandscape ? 4 : 8 },
              ]}
            >
              ESTILO &amp; FUNDO DA IMAGEM:
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.themeScroll}
            >
              {allThemes.map((th) => {
                const isSelected = th.id === selectedThemeId;
                const isRecommended = th.id === recommendedTheme.id;
                const pillSurface = isSelected || isDark ? 'onDark' : 'onLight';
                const themeElemUri =
                  th.kind === 'element'
                    ? resolveElementSymbolUri(th.id, pillSurface)
                    : undefined;

                return (
                  <TouchableOpacity
                    key={th.id}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: isSelected ? th.colors.surfaceBg : colors.surfaceElevated,
                        borderColor: isSelected ? th.colors.borderColor : colors.border,
                        paddingVertical: isLandscape ? 4 : 7,
                        paddingHorizontal: isLandscape ? 9 : 12,
                      },
                    ]}
                    onPress={() => setSelectedThemeId(th.id)}
                    testID={`theme-pill-${th.id}`}
                  >
                    <View style={[styles.themeColorDot, { backgroundColor: th.colors.primary }]} />
                    {themeElemUri ? (
                      <Image
                        source={{ uri: themeElemUri }}
                        style={styles.themeSymbolIcon}
                        resizeMode="contain"
                      />
                    ) : (
                      <Text style={[styles.themeGlyph, { color: th.colors.accent }]}>
                        {th.elementGlyph}
                      </Text>
                    )}
                    <Text
                      style={[
                        styles.themeName,
                        { color: isSelected ? th.colors.textColor : colors.textSecondary },
                      ]}
                    >
                      {th.name}
                    </Text>
                    {isRecommended && (
                      <View style={[styles.recBadge, { backgroundColor: th.colors.badgeBg }]}>
                        <Text style={[styles.recBadgeText, { color: th.colors.accent }]}>
                          Auto
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Controles extras de Carta de Ritual, Imagem Personalizada e Lote A4 */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.ritualOptionsRow}
            >
              {isRitual && (
                <>
                  <TouchableOpacity
                    style={[
                      styles.optionMiniPill,
                      {
                        backgroundColor:
                          layoutPreset === 'ritual_card' ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: layoutPreset === 'ritual_card' ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setLayoutPreset('ritual_card')}
                    testID="preset-btn-ritual-card"
                  >
                    <Ionicons
                      name="albums-outline"
                      size={13}
                      color={layoutPreset === 'ritual_card' ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.optionMiniPillText,
                        {
                          color:
                            layoutPreset === 'ritual_card' ? colors.primary : colors.textSecondary,
                        },
                      ]}
                    >
                      Carta de Ritual
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.optionMiniPill,
                      {
                        backgroundColor:
                          layoutPreset === 'standard' ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: layoutPreset === 'standard' ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setLayoutPreset('standard')}
                    testID="preset-btn-standard-card"
                  >
                    <Ionicons
                      name="card-outline"
                      size={13}
                      color={layoutPreset === 'standard' ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.optionMiniPillText,
                        {
                          color: layoutPreset === 'standard' ? colors.primary : colors.textSecondary,
                        },
                      ]}
                    >
                      Card Clássico
                    </Text>
                  </TouchableOpacity>

                  {layoutPreset === 'ritual_card' && (
                    <TouchableOpacity
                      style={[
                        styles.optionMiniPill,
                        {
                          backgroundColor: printFriendlyLight
                            ? colors.primarySoft
                            : colors.surfaceElevated,
                          borderColor: printFriendlyLight ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => setPrintFriendlyLight((v) => !v)}
                      testID="toggle-ritual-print-light"
                    >
                      <Ionicons
                        name="sunny-outline"
                        size={13}
                        color={printFriendlyLight ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.optionMiniPillText,
                          { color: printFriendlyLight ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        Fundo Branco
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.optionMiniPill,
                      {
                        backgroundColor: effectiveSymbolValue
                          ? colors.primarySoft
                          : colors.surfaceElevated,
                        borderColor: effectiveSymbolValue ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSymbolGalleryOpen(true)}
                    testID="btn-modal-pick-ritual-symbol"
                  >
                    <Ionicons
                      name="shapes-outline"
                      size={13}
                      color={effectiveSymbolValue ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.optionMiniPillText,
                        { color: effectiveSymbolValue ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {effectiveSymbolValue ? 'Trocar Símbolo' : 'Escolher Símbolo'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={[
                  styles.optionMiniPill,
                  {
                    backgroundColor: customBgUri ? colors.primarySoft : colors.surfaceElevated,
                    borderColor: customBgUri ? colors.primary : colors.border,
                  },
                ]}
                onPress={handlePickCustomBg}
                testID="btn-modal-pick-custom-bg"
              >
                <Ionicons
                  name="image-outline"
                  size={13}
                  color={customBgUri ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.optionMiniPillText,
                    { color: customBgUri ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {customBgUri ? 'Trocar Fundo' : '+ Fundo'}
                </Text>
              </TouchableOpacity>

              {(customBgUri || customSymbolUri) && (
                <TouchableOpacity
                  style={[
                    styles.optionMiniPill,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                  onPress={() => {
                    setCustomBgUri(undefined);
                    setCustomSymbolUri(undefined);
                  }}
                  testID="btn-modal-clear-custom-images"
                >
                  <Ionicons name="refresh-outline" size={13} color={colors.textMuted} />
                  <Text style={[styles.optionMiniPillText, { color: colors.textMuted }]}>
                    Limpar Img
                  </Text>
                </TouchableOpacity>
              )}

              {isRitual && (
                <TouchableOpacity
                  style={[
                    styles.optionMiniPill,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                    },
                  ]}
                  onPress={() => setBatchA4ModalOpen(true)}
                  testID="btn-modal-open-a4-batch"
                >
                  <Ionicons name="print-outline" size={13} color={colors.primary} />
                  <Text style={[styles.optionMiniPillText, { color: colors.primary }]}>
                    Folha A4 (Várias Cartas)
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>

          {/* 3. Área de Pré-Visualização do Cartão */}
          <ScrollView
            style={[
              styles.previewScrollView,
              { minHeight: isLandscape ? 80 : 180 },
            ]}
            contentContainerStyle={[
              styles.previewScrollContent,
              { padding: isLandscape ? 10 : 16 },
            ]}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >
            <View
              ref={cardViewRef}
              collapsable={false}
              style={[
                styles.cardWrapper,
                {
                  backgroundColor:
                    layoutPreset === 'ritual_card' && printFriendlyLight ? '#FFFFFF' : '#05070B',
                  borderRadius: layoutPreset === 'ritual_card' ? 12 : 16,
                },
              ]}
            >
              <RecordImageCard
                data={effectiveCardData}
                theme={activeTheme}
                layoutPreset={layoutPreset}
                printFriendlyLight={printFriendlyLight}
                customBgImageUri={customBgUri}
              />
            </View>
          </ScrollView>

          {/* 4. Barra de Ações Inferior (PNG direto sem formato SVG inerte no mobile) */}
          <View
            style={[
              styles.footerBar,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.surfaceElevated,
                paddingVertical: isLandscape ? 8 : 12,
              },
            ]}
          >
            {/* Ações Principais */}
            <View style={styles.mainActionsRow}>
              {/* Copiar Texto */}
              <TouchableOpacity
                style={[
                  styles.secondaryActionBtn,
                  { borderColor: colors.border, flex: 1 },
                ]}
                onPress={handleCopyText}
                accessibilityLabel="Copiar texto formatado"
                testID="btn-copy-card-text"
              >
                <Ionicons name="copy-outline" size={16} color={colors.text} />
                <Text style={[styles.secondaryActionBtnText, { color: colors.text }]} numberOfLines={1}>
                  Copiar
                </Text>
              </TouchableOpacity>

              {/* Compartilhar PNG */}
              <TouchableOpacity
                style={[
                  styles.primaryActionBtn,
                  { backgroundColor: colors.surfaceHighlight, borderColor: colors.accent, flex: 1.35 },
                ]}
                onPress={handleShare}
                disabled={isExporting}
                accessibilityLabel={
                  Platform.OS === 'ios' ? 'Compartilhar ou salvar imagem estilizada' : 'Compartilhar imagem estilizada'
                }
                testID="btn-share-card-image"
              >
                <Ionicons name="share-social-outline" size={17} color={colors.accent || colors.primary} />
                <Text
                  style={[styles.primaryActionBtnText, { color: colors.accent || colors.primary }]}
                  numberOfLines={1}
                >
                  {Platform.OS === 'ios' ? 'Compartilhar / Salvar' : 'Compartilhar'}
                </Text>
              </TouchableOpacity>

              {/* Baixar PNG (no iOS o share sheet já executa Share + Salvar) */}
              {Platform.OS !== 'ios' && (
                <TouchableOpacity
                  style={[
                    styles.downloadBtn,
                    { backgroundColor: colors.primary, flex: 1.15 },
                  ]}
                  onPress={handleDownload}
                  disabled={isExporting}
                  accessibilityLabel="Baixar imagem"
                  testID="btn-download-card-image"
                >
                  {isExporting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="download" size={17} color="#FFFFFF" />
                      <Text style={styles.downloadBtnText} numberOfLines={1}>Baixar</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
      {symbolGalleryOpen && (
        <RitualSymbolPickerModal
          visible={symbolGalleryOpen}
          onClose={() => setSymbolGalleryOpen(false)}
          currentValue={effectiveSymbolValue}
          ritualName={cardData.name}
          ritualElement={cardData.element}
          onSelectSymbol={handleSelectSymbolFromGallery}
        />
      )}
      {batchA4ModalOpen && (
        <RitualCardsBatchPrintModal
          visible={batchA4ModalOpen}
          onClose={() => setBatchA4ModalOpen(false)}
          initialSelectedIds={cardData.id ? [cardData.id] : []}
        />
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  modalBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitleWrap: {
    flex: 1,
    marginRight: 12,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  headerTitle: {
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 12,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  themeSelectorContainer: {
    paddingHorizontal: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  themeScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 2,
  },
  ritualOptionsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 8,
  },
  optionMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  optionMiniPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  themeColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  themeGlyph: {
    fontSize: 13,
  },
  themeSymbolIcon: {
    width: 15,
    height: 15,
  },
  themeName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  recBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    marginLeft: 2,
  },
  recBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  previewScrollView: {
    flex: 1,
    flexGrow: 1,
    backgroundColor: '#05070B',
  },
  previewScrollContent: {
    alignItems: 'center',
    flexGrow: 1,
  },
  cardWrapper: {
    width: '100%',
    maxWidth: 480,
  },
  footerBar: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
  },
  mainActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  secondaryActionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  primaryActionBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  downloadBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
