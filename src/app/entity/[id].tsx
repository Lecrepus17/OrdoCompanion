import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { CATEGORY_LABELS, COLORS, getElementStyle, ThemeColors, useTheme, useThemedStyles, VisualStyleTokens } from '../../theme';
import { getSolidElementSealColors, OrdoClassifiedStamp } from '../../components/OrdoEditorialPrimitives';
import { AtmosphericBackground } from '../../components/AtmosphericBackground';
import { PdfViewerModal, PdfViewerMode } from '../../components/PdfViewerModal';
import {
  NativePdfReader,
  isNativePdfReaderAvailable,
} from '../../components/pdf/NativePdfReader';
import { resolveNativePdfUri } from '../../utils/nativePdfSource';
import { RecordImageExportModal } from '../../components/cardImage/RecordImageExportModal';
import { RitualCardsBatchPrintModal } from '../../components/RitualCardsBatchPrintModal';
import { resolveOfficialRitualSymbol } from '../../utils/officialRitualSymbols';
import { getRenderedPdfPageUrl } from '../../utils/pdfUrl';
import { confirmAction } from '../../utils/alert';

export default function EntityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const {
    books,
    getBookPage,
    getEntityById,
    hasOriginalVersion,
    resetEntityToDefault,
    deleteCustomEntity,
    favoriteIds,
    toggleFavorite,
    savedLists,
    toggleEntityInList,
    rollFormula,
    openManual,
    openPdfAccessModal,
  } = useApp();

  const { colors, isDark, visualStyle, visualStyleId } = useTheme();
  const styles = useThemedStyles(createStyles);
  const entity = getEntityById(id || '');
  const [pageViewerOpen, setPageViewerOpen] = useState(false);
  const [viewerMode, setViewerMode] = useState<PdfViewerMode>('pdf_scroll');
  const [listModalOpen, setListModalOpen] = useState(false);
  const [cardImageModalOpen, setCardImageModalOpen] = useState(false);
  const [ritualBatchPrintOpen, setRitualBatchPrintOpen] = useState(false);
  const [nativePdfUri, setNativePdfUri] = useState<string | null>(null);
  const [nativePreviewFailed, setNativePreviewFailed] = useState<boolean>(false);

  const entityBook = entity
    ? books.find((b) => b.id === entity.bookId) || null
    : null;

  useEffect(() => {
    if (!entityBook || Platform.OS === 'web') {
      setNativePdfUri(null);
      setNativePreviewFailed(false);
      return;
    }
    let isMounted = true;
    setNativePreviewFailed(false);
    resolveNativePdfUri(entityBook)
      .then((uri) => {
        if (isMounted) setNativePdfUri(uri);
      })
      .catch(() => {
        if (isMounted) setNativePdfUri(null);
      });
    return () => {
      isMounted = false;
    };
  }, [entityBook?.id, entityBook?.fileName]);

  if (!entity) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>Registro não encontrado.</Text>
      </View>
    );
  }

  const isFav = favoriteIds.has(entity.id);
  const elStyle = getElementStyle(entity.element, colors);
  const solidSeal = getSolidElementSealColors(entity.element, isDark);
  const catInfo = CATEGORY_LABELS[entity.category] || CATEGORY_LABELS.all;
  const pageData = entityBook && entity.pageNumber ? getBookPage(entityBook.id, entity.pageNumber) : undefined;
  const canRestoreDefault = hasOriginalVersion(entity.id);

  const handleOpenPageReader = (mode: PdfViewerMode = 'pdf_scroll') => {
    setViewerMode(mode);
    setPageViewerOpen(true);
  };

  const handleRestoreOriginal = () => {
    confirmAction({
      title: 'Restaurar versão original do PDF?',
      message: 'Isso desfará suas edições manuais neste registro e restaurará o texto original extraído do livro.',
      confirmText: 'Restaurar',
      destructive: true,
      onConfirm: async () => {
        await resetEntityToDefault(entity.id);
      },
    });
  };

  const handleDeleteCustom = () => {
    confirmAction({
      title: 'Excluir item personalizado?',
      message: `Tem certeza que deseja excluir "${entity.name}"?`,
      confirmText: 'Excluir',
      destructive: true,
      onConfirm: async () => {
        await deleteCustomEntity(entity.id);
        router.back();
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AtmosphericBackground />
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 60 + bottomInset }]}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.badgeRow}>
            <View style={[styles.catBadge, { borderColor: visualStyleId === 'arquivos_secretos' ? colors.border : catInfo.color }]}>
              <Text style={[styles.catBadgeText, { color: visualStyleId === 'arquivos_secretos' ? colors.textSecondary : catInfo.color }]}>
                {visualStyleId === 'arquivos_secretos'
                  ? `[${String(entity.subCategory || catInfo.singular).toUpperCase()}]`
                  : entity.subCategory || catInfo.singular}
              </Text>
            </View>
            {entity.element && entity.element !== 'Nenhum' && (
              <View
                style={[
                  styles.elBadge,
                  visualStyle.flags.useSolidElementSeals
                    ? { backgroundColor: solidSeal.bg, borderColor: solidSeal.border }
                    : { backgroundColor: elStyle.bg, borderColor: elStyle.border },
                ]}
              >
                <Text
                  style={[
                    styles.elBadgeText,
                    {
                      color: visualStyle.flags.useSolidElementSeals ? solidSeal.text : elStyle.text,
                      textTransform: visualStyle.flags.useSolidElementSeals ? 'uppercase' : 'none',
                    },
                  ]}
                >
                  {entity.element}
                </Text>
              </View>
            )}
            {visualStyle.flags.useClassifiedStamps ? (
              <OrdoClassifiedStamp label="RESTRITO" compact />
            ) : null}
            {entity.isCustom && (
              <View style={styles.customBadge}>
                <Text style={styles.customBadgeText}>CRIADO PELO USUÁRIO</Text>
              </View>
            )}
            {entity.isEdited && !entity.isCustom && (
              <View style={[styles.customBadge, { backgroundColor: 'rgba(245,158,11,0.2)' }]}>
                <Text style={[styles.customBadgeText, { color: isDark ? '#FBBF24' : '#92400E' }]}>EDITADO</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{entity.name}</Text>

          <View style={styles.sourceRow}>
            <Ionicons name="book-outline" size={15} color={colors.textSecondary} />
            <Text style={styles.sourceText}>
              Fonte: {entity.bookTitle} • Página {entity.pageNumber}
            </Text>
          </View>

          {/* Barra de Ações Rápidas */}
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={[styles.actionBtn, isFav && styles.actionBtnActive]}
              onPress={() => toggleFavorite(entity.id)}
            >
              <Ionicons
                name={isFav ? 'bookmark' : 'bookmark-outline'}
                size={17}
                color={isFav ? colors.warning : colors.text}
              />
              <Text style={styles.actionBtnText}>{isFav ? 'Favoritado' : 'Favoritar'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => setListModalOpen(true)}
            >
              <Ionicons name="list-outline" size={17} color={colors.text} />
              <Text style={styles.actionBtnText}>Listas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => setCardImageModalOpen(true)}
              accessibilityLabel="Gerar imagem estilizada do registro"
              testID="action-btn-generate-image"
            >
              <Ionicons name="image-outline" size={17} color={colors.accent || colors.primary} />
              <Text style={styles.actionBtnText}>Gerar Imagem</Text>
            </TouchableOpacity>

            {entity.category === 'ritual' && (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => setRitualBatchPrintOpen(true)}
                accessibilityLabel="Imprimir cartas de rituais em folha A4"
                testID="action-btn-print-ritual-cards"
              >
                <Ionicons name="print-outline" size={17} color={colors.primary} />
                <Text style={[styles.actionBtnText, { color: colors.primary }]}>
                  Cartas A4
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() =>
                router.push({ pathname: '/entity/editor', params: { editId: entity.id } })
              }
            >
              <Ionicons name="create-outline" size={17} color={colors.text} />
              <Text style={styles.actionBtnText}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openManual('entity_detail_editor')}
            >
              <Ionicons name="help-circle-outline" size={17} color={colors.primary} />
              <Text style={[styles.actionBtnText, { color: colors.primary }]}>Manual</Text>
            </TouchableOpacity>

            {entity.bookId !== 'custom' && entityBook && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.actionBtnBook]}
                onPress={() => handleOpenPageReader('pdf_scroll')}
              >
                <Ionicons name="document-attach-outline" size={17} color={isDark ? '#FCA5A5' : colors.primary} />
                <Text style={[styles.actionBtnText, { color: isDark ? '#FCA5A5' : colors.primary }]}>
                  Ver no PDF (Pág. {entity.pageNumber})
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Metadados Específicos por Categoria */}
        {entity.category === 'ritual' && (() => {
          const resolvedRitualSymbol = resolveOfficialRitualSymbol(
            {
              name: entity.name,
              element: entity.element,
              symbolImageUri: entity.symbolImageUri,
            },
            isDark ? 'onDark' : 'onLight'
          );
          return (
          <View style={styles.statsCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
              <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Parâmetros do Ritual</Text>
              {resolvedRitualSymbol.uri && (
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 10,
                    padding: 4,
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Image
                    source={{ uri: resolvedRitualSymbol.uri }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="contain"
                    testID="entity-detail-ritual-symbol"
                  />
                </View>
              )}
            </View>
            <View style={styles.gridStats}>
              <StatItem label="Círculo" value={`${entity.circle ?? 1}º Círculo`} />
              <StatItem label="Execução" value={entity.execution || 'Padrão'} />
              <StatItem label="Alcance" value={entity.range || 'Curto'} />
              <StatItem label="Alvo / Área" value={entity.target || 'Veja texto'} />
              <StatItem label="Duração" value={entity.duration || 'Instantânea'} />
              <StatItem label="Resistência" value={entity.resistance || 'Nenhuma'} />
            </View>
          </View>
          );
        })()}

        {entity.category === 'creature' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Estatísticas da Ameaça</Text>
            <View style={styles.gridStats}>
              <StatItem label="VD (Desafio)" value={String(entity.vd ?? '—')} highlight />
              <StatItem label="Pontos de Vida" value={String(entity.pv ?? '—')} />
              <StatItem label="Defesa" value={String(entity.defense ?? '—')} />
              <StatItem
                label="Presença Perturbadora"
                value={entity.disturbingPresence || 'Nenhuma'}
                fullWidth
              />
              {entity.creatureType && <StatItem label="Tipo" value={entity.creatureType} />}
              {entity.size && <StatItem label="Tamanho" value={entity.size} />}
              {entity.displacement && <StatItem label="Deslocamento" value={entity.displacement} />}
              {entity.senses && (
                <StatItem
                  label="Sentidos"
                  fullWidth
                  value={
                    typeof entity.senses === 'string'
                      ? entity.senses
                      : `Perc. ${entity.senses.perception} • Inic. ${entity.senses.initiative}${
                          entity.senses.vision ? ` • ${entity.senses.vision}` : ''
                        }`
                  }
                />
              )}
              {entity.saves && (() => {
                const fmtSave = (v: unknown) => {
                  const s = String(v ?? 0).trim();
                  return /^[+-]/.test(s) ? s : `+${s}`;
                };
                return (
                  <StatItem
                    label="Testes de Resistência"
                    fullWidth
                    value={`Fort ${fmtSave(entity.saves.fortitude)} • Ref ${fmtSave(entity.saves.reflexos)} • Von ${fmtSave(entity.saves.vontade)}`}
                  />
                );
              })()}
              {entity.resistancesText && <StatItem label="RD" value={entity.resistancesText} fullWidth />}
              {entity.immunitiesText && <StatItem label="Imunidades" value={entity.immunitiesText} fullWidth />}
              {entity.vulnerabilitiesText && (
                <StatItem label="Vulnerabilidades" value={entity.vulnerabilitiesText} fullWidth />
              )}
            </View>
            {entity.attributes && Object.keys(entity.attributes).length > 0 && (
              <View style={styles.attrsRow}>
                {(['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).map((attr) => (
                  <View key={attr} style={styles.attrBox}>
                    <Text style={styles.attrLabel}>{attr}</Text>
                    <Text style={styles.attrVal}>{entity.attributes?.[attr] ?? '0'}</Text>
                  </View>
                ))}
              </View>
            )}
            {entity.structuredAttacks && entity.structuredAttacks.length > 0 && (
              <View style={{ marginTop: 10, gap: 8 }}>
                <Text style={styles.sectionTitle}>Ataques Estruturados</Text>
                {entity.structuredAttacks.map((atk) => (
                  <View key={atk.id} style={styles.upgradeBox}>
                    <Text style={styles.upgradeLabel}>
                      [{atk.actionType || 'Ataque'}] {atk.name}
                    </Text>
                    <Text style={styles.upgradeText}>
                      Dano {atk.damageFormula} {atk.damageType || ''} ({atk.critical || '20/x2'})
                    </Text>
                    <View style={[styles.diceButtonsWrap, { marginTop: 6 }]}>
                      <TouchableOpacity
                        style={styles.rollBigBtn}
                        onPress={() => rollFormula(atk.testFormula, `${entity.name}: ${atk.name} (Teste)`)}
                      >
                        <Ionicons name="dice" size={16} color={visualStyle.surfaces.onPrimary} />
                        <Text style={styles.rollBigBtnText}>Teste {atk.testFormula}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.rollBigBtn, { backgroundColor: '#991B1B' }]}
                        onPress={() => rollFormula(atk.damageFormula, `${entity.name}: ${atk.name} (Dano)`)}
                      >
                        <Ionicons name="flame" size={16} color="#FFF" />
                        <Text style={[styles.rollBigBtnText, { color: '#FFF' }]}>Dano {atk.damageFormula}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
            {entity.structuredAbilities && entity.structuredAbilities.length > 0 && (
              <View style={{ marginTop: 10, gap: 6 }}>
                <Text style={styles.sectionTitle}>Habilidades da Ameaça</Text>
                {entity.structuredAbilities.map((ab) => (
                  <View key={ab.id} style={styles.upgradeBox}>
                    <Text style={styles.upgradeLabel}>
                      [{ab.actionType || 'Passiva'}] {ab.name}
                    </Text>
                    <Text style={styles.upgradeText}>{ab.description}</Text>
                  </View>
                ))}
              </View>
            )}
            {entity.fearEnigma ? (
              <View style={[styles.upgradeBox, { borderColor: colors.accent, marginTop: 10 }]}>
                <Text style={[styles.upgradeLabel, { color: colors.accent }]}>ENIGMA DE MEDO</Text>
                <Text style={styles.upgradeText}>{entity.fearEnigma}</Text>
              </View>
            ) : null}
          </View>
        )}

        {(entity.category === 'weapon' || entity.category === 'item') &&
          (entity.damage || entity.itemCategory || entity.spaces) && (
            <View style={styles.statsCard}>
              <Text style={styles.sectionTitle}>Especificações do Equipamento</Text>
              <View style={styles.gridStats}>
                {entity.itemCategory && (
                  <StatItem label="Categoria" value={`Cat. ${entity.itemCategory}`} />
                )}
                {entity.damage && <StatItem label="Dano" value={entity.damage} highlight />}
                {entity.critical && <StatItem label="Crítico" value={entity.critical} />}
                {entity.range && <StatItem label="Alcance" value={entity.range} />}
                {entity.damageType && <StatItem label="Tipo" value={entity.damageType} />}
                {entity.spaces && <StatItem label="Espaços" value={String(entity.spaces)} />}
              </View>
            </View>
          )}

        {entity.category === 'origin' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Benefícios da Origem</Text>
            <StatItem label="Perícias Treinadas" value={entity.trainedSkills || 'Veja descrição'} />
            <StatItem label="Poder de Origem" value={entity.powerName || 'Veja descrição'} />
          </View>
        )}

        {entity.category === 'class' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Características da Classe</Text>
            <View style={styles.gridStats}>
              <StatItem label="PV Iniciais" value={entity.initialPV || '—'} />
              <StatItem label="PV por NEX" value={entity.pvPerNex || '—'} />
              <StatItem label="PE Iniciais" value={entity.initialPE || '—'} />
              <StatItem label="PE por NEX" value={entity.pePerNex || '—'} />
              <StatItem label="SAN Inicial" value={entity.initialSAN || '—'} />
              <StatItem label="SAN por NEX" value={entity.sanPerNex || '—'} />
            </View>
            {entity.proficiencies && (
              <StatItem label="Proficiências" value={entity.proficiencies} />
            )}
          </View>
        )}

        {entity.category === 'track' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Informações da Trilha</Text>
            <View style={styles.gridStats}>
              <StatItem label="Classe Vinculada" value={entity.className || entity.subCategory} highlight />
              <StatItem label="Elemento" value={entity.element || 'Nenhum'} />
            </View>
          </View>
        )}

        {entity.category === 'power' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Parâmetros do Poder</Text>
            <View style={styles.gridStats}>
              <StatItem label="Tipo de Poder" value={entity.subCategory || 'Geral'} />
              <StatItem label="Elemento" value={entity.element || 'Nenhum'} />
              {Boolean(entity.prerequisite) && (
                <StatItem label="Pré-requisito" value={entity.prerequisite || '—'} />
              )}
              {Boolean(entity.affinity) && (
                <StatItem label="Afinidade" value={entity.affinity || '—'} />
              )}
            </View>
          </View>
        )}

        {entity.category === 'skill' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Parâmetros da Perícia</Text>
            <View style={styles.gridStats}>
              {Boolean(entity.baseAttribute) && (
                <StatItem label="Atributo-Chave" value={entity.baseAttribute || '—'} highlight />
              )}
              <StatItem
                label="Somente Treinada"
                value={entity.trainedOnly ? 'Sim (Exige Treinamento)' : 'Não (Permite Teste Puro)'}
              />
              <StatItem
                label="Penalidade de Armadura"
                value={entity.armorPenalty ? 'Sim (Aplica Penalidade)' : 'Não'}
              />
              {entity.requiresKit && (
                <StatItem label="Exige Kit" value="Sim (Requer Kit de Perícia)" />
              )}
            </View>
          </View>
        )}

        {entity.category === 'condition' && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>Detalhes da Condição</Text>
            <View style={styles.gridStats}>
              <StatItem label="Classificação" value={entity.subCategory || 'Condição'} />
              <StatItem label="Elemento" value={entity.element || 'Nenhum'} />
            </View>
          </View>
        )}

        {/* Botões de Rolagem Rápida de Dados (exclui fórmulas já cobertas em Ataques Estruturados) */}
        {(() => {
          const attackFormulasSet = new Set<string>();
          if (entity.category === 'creature' && entity.structuredAttacks) {
            entity.structuredAttacks.forEach((atk) => {
              if (atk.testFormula) attackFormulasSet.add(atk.testFormula);
              if (atk.damageFormula) attackFormulasSet.add(atk.damageFormula);
            });
          }
          const extraDiceFormulas = (entity.diceFormulas || []).filter(
            (f) => !attackFormulasSet.has(f)
          );
          if (extraDiceFormulas.length === 0) return null;
          return (
            <View style={styles.statsCard}>
              <Text style={styles.sectionTitle}>Rolagens Rápidas deste Registro</Text>
              <View style={styles.diceButtonsWrap}>
                {extraDiceFormulas.map((formula) => (
                  <TouchableOpacity
                    key={formula}
                    style={styles.rollBigBtn}
                    onPress={() => rollFormula(formula, `${entity.name} (${formula})`)}
                  >
                    <Ionicons name="dice" size={18} color={visualStyle.surfaces.onPrimary} />
                    <Text style={styles.rollBigBtnText}>Rolar {formula}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          );
        })()}

        {/* Descrição Principal */}
        <View style={styles.descCard}>
          <Text style={styles.sectionTitle}>Descrição e Regras</Text>
          <Text style={styles.descriptionText}>{entity.description}</Text>

          {Boolean(entity.discente) && (
            <View style={styles.upgradeBox}>
              <Text style={styles.upgradeLabel}>DISCENTE</Text>
              <Text style={styles.upgradeText}>{entity.discente}</Text>
            </View>
          )}

          {Boolean(entity.verdadeiro) && (
            <View style={[styles.upgradeBox, { borderColor: colors.accent }]}>
              <Text style={[styles.upgradeLabel, { color: colors.accent }]}>VERDADEIRO</Text>
              <Text style={styles.upgradeText}>{entity.verdadeiro}</Text>
            </View>
          )}
        </View>

        {/* Seção "Ver Mais" — Prévia Visual e Leitor Real da Página do PDF */}
        {entity.bookId !== 'custom' && entityBook && (
          <View style={styles.bookContextCard}>
            <View style={styles.bookContextHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Página Original do PDF</Text>
                <Text style={styles.bookContextSub}>
                  {entity.bookTitle} ({entityBook.fileName}) • Página {entity.pageNumber} de{' '}
                  {entityBook.pageCount}
                </Text>
              </View>
              <View style={styles.contextButtonsRow}>
                <TouchableOpacity
                  style={styles.openTextModeBtn}
                  onPress={() => handleOpenPageReader('text')}
                >
                  <Ionicons name="reader-outline" size={16} color={colors.text} />
                  <Text style={styles.openTextModeBtnText}>Modo Texto</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Miniatura clicável da página real do PDF */}
            <TouchableOpacity
              style={styles.pdfPreviewBox}
              activeOpacity={0.88}
              onPress={() => handleOpenPageReader('pdf_scroll')}
            >
              {Platform.OS !== 'web' &&
              isNativePdfReaderAvailable &&
              nativePdfUri &&
              !nativePreviewFailed ? (
                <View style={styles.pdfPreviewImage} pointerEvents="none">
                  <NativePdfReader
                    uri={nativePdfUri}
                    page={entity.pageNumber || 1}
                    horizontal={true}
                    enablePaging={true}
                    onError={() => setNativePreviewFailed(true)}
                    backgroundColor={colors.surfaceElevated}
                    style={styles.pdfPreviewImage}
                    testID="entity-pdf-page-preview"
                  />
                </View>
              ) : getRenderedPdfPageUrl(entityBook.fileName, entity.pageNumber, 120) ? (
                <Image
                  source={{
                    uri: getRenderedPdfPageUrl(entityBook.fileName, entity.pageNumber, 120),
                  }}
                  style={styles.pdfPreviewImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={{ padding: 20, gap: 10, width: '100%', alignItems: 'center' }}>
                  <Ionicons name="document-attach-outline" size={38} color={colors.primary} />
                  <Text
                    style={{ color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'center' }}
                    numberOfLines={1}
                  >
                    {entity.bookTitle} • Página {entity.pageNumber}
                  </Text>
                  {Boolean(pageData?.section) && (
                    <Text
                      style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600', textAlign: 'center' }}
                      numberOfLines={1}
                    >
                      {pageData?.section}
                    </Text>
                  )}
                  <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
                    Toque para abrir a Página {entity.pageNumber} do documento PDF no leitor integrado
                  </Text>
                </View>
              )}
              <View style={styles.pdfPreviewFooterBadge}>
                <Ionicons name="search-outline" size={14} color="#FFF" />
                <Text style={styles.pdfPreviewFooterText}>
                  Toque para ampliar a página {entity.pageNumber} com Zoom e Sumário
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {entity.bookId !== 'custom' && !entityBook && (
          <View style={styles.bookContextCard} testID="entity-locked-pdf-card">
            <View style={styles.bookContextHeader}>
              <View style={{ flex: 1, minWidth: 180, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="lock-closed-outline" size={16} color={colors.primary} />
                  <Text style={styles.sectionTitle}>Livro PDF Não Enviado</Text>
                </View>
                <Text style={styles.bookContextSub}>
                  Apenas os dados essenciais de {entity.bookTitle || 'Livro Base'} estão ativos por padrão. Envie o arquivo PDF ou use a Senha do Mestre para liberar o leitor e abrir a página {entity.pageNumber}.
                </Text>
              </View>
              <TouchableOpacity
                testID="btn-entity-upload-missing-pdf"
                style={styles.openFullPageBtn}
                onPress={openPdfAccessModal}
              >
                <Ionicons name="cloud-upload-outline" size={16} color={visualStyle.surfaces.onPrimary} />
                <Text style={styles.openFullPageBtnText}>Enviar PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Ações de Restauração / Exclusão */}
        {canRestoreDefault && (
          <TouchableOpacity style={styles.dangerOutlineBtn} onPress={handleRestoreOriginal}>
            <Ionicons name="refresh-outline" size={18} color={colors.warning} />
            <Text style={[styles.dangerOutlineText, { color: colors.warning }]}>
              Restaurar texto original do PDF
            </Text>
          </TouchableOpacity>
        )}

        {entity.isCustom && (
          <TouchableOpacity style={styles.dangerOutlineBtn} onPress={handleDeleteCustom}>
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
            <Text style={styles.dangerOutlineText}>Excluir este registro personalizado</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Modal Gerador de Imagem Estilizada do Registro */}
      <RecordImageExportModal
        visible={cardImageModalOpen}
        target={entity}
        onClose={() => setCardImageModalOpen(false)}
      />

      {/* Modal Visualizador Real do PDF */}
      <PdfViewerModal
        visible={pageViewerOpen}
        onClose={() => setPageViewerOpen(false)}
        book={entityBook}
        initialPage={entity.pageNumber}
        highlightTerm={entity.name}
        initialMode={viewerMode}
      />

      {/* Modal Adicionar a Lista Salva */}
      <Modal
        visible={listModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setListModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { paddingBottom: Math.max(insets.bottom + 16, 20) }]}>
          <View style={styles.listModalCard}>
            <Text style={styles.sectionTitle}>Salvar em Lista / Grimório</Text>
            {savedLists.length === 0 ? (
              <Text style={styles.emptyListHint}>
                Você ainda não criou listas personalizadas. Crie listas na aba "Salvos".
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled">
                {savedLists.map((list) => {
                  const inList = list.entityIds.includes(entity.id);
                  return (
                    <TouchableOpacity
                      key={list.id}
                      style={styles.listOptionRow}
                      onPress={() => toggleEntityInList(list.id, entity.id)}
                    >
                      <Ionicons
                        name={inList ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={inList ? colors.primary : colors.textSecondary}
                      />
                      <Text style={styles.listOptionName}>{list.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={() => setListModalOpen(false)}
            >
              <Text style={styles.closeModalBtnText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {ritualBatchPrintOpen && entity.category === 'ritual' && (
        <RitualCardsBatchPrintModal
          visible={ritualBatchPrintOpen}
          onClose={() => setRitualBatchPrintOpen(false)}
          initialSelectedIds={[entity.id]}
        />
      )}
    </View>
  );
}

const StatItem: React.FC<{
  label: string;
  value: string;
  highlight?: boolean;
  fullWidth?: boolean;
}> = ({ label, value, highlight, fullWidth }) => {
  const { colors, isDark, visualStyle, visualStyleId } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.statBox, fullWidth && { minWidth: '100%', width: '100%', flex: undefined }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, highlight && { color: colors.primary, fontWeight: '900' }]}>
        {value}
      </Text>
    </View>
  );
};

function createStyles(colors: ThemeColors, _isDark: boolean, visualStyle: VisualStyleTokens) {
  const isDossie = visualStyle.id === 'dossie';
  const isArquivos = visualStyle.id === 'arquivos_secretos';
  const webBlur =
    Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
      ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
      : {};

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: 'transparent',
    },
    topBackBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: visualStyle.radii.button,
      backgroundColor: visualStyle.surfaces.cardBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignSelf: 'flex-start',
      marginBottom: 10,
      ...webBlur,
    },
    topBackBarText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: '800',
    },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: 15,
    },
    scrollContent: {
      padding: 14,
      paddingBottom: 100,
      gap: 12,
    },
    headerCard: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: isDossie ? visualStyle.surfaces.borderStrong : colors.border,
      borderTopWidth: isArquivos ? 3 : 1,
      borderTopColor: isArquivos ? colors.primary : isDossie ? visualStyle.surfaces.borderStrong : colors.border,
      padding: 16,
      ...webBlur,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 8,
    },
    catBadge: {
      borderWidth: 1,
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    catBadgeText: {
      fontSize: isArquivos ? 10 : 11,
      fontWeight: '800',
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    elBadge: {
      borderWidth: 1,
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    elBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      fontFamily: isArquivos ? visualStyle.fonts.mono : undefined,
    },
    customBadge: {
      backgroundColor: isArquivos ? visualStyle.surfaces.kraftBg : 'rgba(16, 185, 129, 0.2)',
      borderRadius: visualStyle.radii.badge,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    customBadgeText: {
      color: isArquivos ? visualStyle.surfaces.kraftText : '#34D399',
      fontSize: 10,
      fontWeight: '800',
      fontFamily: isArquivos ? visualStyle.fonts.mono : undefined,
    },
    title: {
      color: colors.text,
      fontSize: isDossie ? 23 : 22,
      fontWeight: '900',
      marginBottom: 6,
      fontFamily: visualStyle.fonts.display,
      letterSpacing: isDossie || isArquivos ? 0.5 : 0,
      paddingBottom: isDossie ? 6 : 0,
      borderBottomWidth: isDossie ? 1.5 : 0,
      borderBottomColor: isDossie ? visualStyle.surfaces.borderStrong : 'transparent',
    },
    sourceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 14,
    },
    sourceText: {
      color: colors.textSecondary,
      fontSize: isDossie || isArquivos ? 12 : 13,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    actionButtonsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    actionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: visualStyle.surfaces.cardElevatedBg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: visualStyle.radii.button,
    },
    actionBtnActive: {
      borderColor: colors.warning,
    },
    actionBtnBook: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    actionBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    statsCard: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      gap: 10,
      ...webBlur,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
      marginBottom: 4,
      fontFamily: visualStyle.fonts.display,
      letterSpacing: isDossie || isArquivos ? 0.4 : 0,
    },
    gridStats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    statBox: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      padding: 10,
      minWidth: '47%',
      flex: 1,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      marginBottom: 2,
    },
    statValue: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    attrsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
      marginTop: 4,
    },
    attrBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 8,
      alignItems: 'center',
    },
    attrLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '800',
    },
    attrVal: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '900',
    },
    diceButtonsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    rollBigBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
      maxWidth: '100%',
    },
    rollBigBtnText: {
      color: visualStyle.surfaces.onPrimary,
      fontWeight: '800',
      fontSize: 13,
      flexShrink: 1,
    },
    descCard: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
      ...webBlur,
    },
    descriptionText: {
      color: colors.text,
      fontSize: isDossie ? 15.5 : isArquivos ? 13 : 14,
      lineHeight: isDossie ? 24 : 22,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.serif : undefined,
    },
    upgradeBox: {
      backgroundColor: isArquivos ? visualStyle.surfaces.kraftBg : visualStyle.surfaces.cardElevatedBg,
      borderLeftWidth: 3.5,
      borderColor: isArquivos ? visualStyle.surfaces.kraftBorder : colors.primary,
      borderRadius: visualStyle.radii.cardCompact,
      padding: 12,
      gap: 4,
    },
    upgradeLabel: {
      color: isArquivos ? visualStyle.surfaces.kraftText : colors.primary,
      fontSize: 11,
      fontWeight: '900',
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.mono : undefined,
    },
    upgradeText: {
      color: isArquivos ? visualStyle.surfaces.kraftText : colors.text,
      fontSize: isDossie ? 14 : 13,
      lineHeight: 20,
      fontFamily: isDossie || isArquivos ? visualStyle.fonts.serif : undefined,
    },
    bookContextCard: {
      backgroundColor: visualStyle.surfaces.cardBg,
      borderRadius: visualStyle.radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      gap: 12,
      ...webBlur,
    },
    bookContextHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 10,
    },
    bookContextSub: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    contextButtonsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    openFullPageBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 10,
    },
    openFullPageBtnText: {
      color: visualStyle.surfaces.onPrimary,
      fontSize: 12,
      fontWeight: '800',
    },
    openTextModeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: 10,
    },
    openTextModeBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    pdfPreviewBox: {
      width: '100%',
      height: 340,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    pdfPreviewImage: {
      width: '100%',
      height: '100%',
    },
    pdfPreviewFooterBadge: {
      position: 'absolute',
      bottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(15, 15, 20, 0.88)',
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
    },
    pdfPreviewFooterText: {
      color: '#FFF',
      fontSize: 11,
      fontWeight: '700',
    },
    dangerOutlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    dangerOutlineText: {
      color: colors.danger,
      fontWeight: '700',
      fontSize: 13,
    },
    readerContainer: {
      flex: 1,
      backgroundColor: colors.background,
    },
    readerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    readerBookTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
    },
    readerPageSub: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    readerCloseBtn: {
      padding: 6,
    },
    readerScroll: {
      padding: 18,
    },
    readerFullText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 23,
    },
    readerFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    pageNavBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
    },
    pageNavText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },
    pageIndicator: {
      color: colors.textSecondary,
      fontWeight: '800',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    listModalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      gap: 10,
    },
    emptyListHint: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
    },
    listOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
    },
    listOptionName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    closeModalBtn: {
      marginTop: 8,
      backgroundColor: colors.surfaceElevated,
      paddingVertical: 11,
      borderRadius: 10,
      alignItems: 'center',
    },
    closeModalBtnText: {
      color: colors.text,
      fontWeight: '700',
    },
  });
}
