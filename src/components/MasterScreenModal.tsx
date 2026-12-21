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
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';
import { HorizontalScrollView } from './HorizontalScrollView';

export type MasterScreenSectionId =
  | 'dts'
  | 'actions'
  | 'maneuvers'
  | 'cover'
  | 'fear'
  | 'recovery';

export interface MasterScreenRow {
  label: string;
  value: string;
  note?: string;
}

export interface MasterScreenCard {
  id: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
  rows: MasterScreenRow[];
}

export interface MasterScreenSection {
  id: MasterScreenSectionId;
  title: string;
  shortTitle: string;
  icon: string;
  description: string;
  cards: MasterScreenCard[];
}

export const MASTER_SCREEN_SECTIONS: MasterScreenSection[] = [
  {
    id: 'dts',
    title: 'DTs, Fórmulas & Patentes',
    shortTitle: 'DTs & Testes',
    icon: 'speedometer-outline',
    description:
      'Referência rápida de Dificuldades (DT), fórmulas canônicas de Ordem Paranormal v1.1 e limites por Patente.',
    cards: [
      {
        id: 'dts-standard',
        title: 'Tabela de Dificuldades (DT)',
        subtitle: 'Ordem Paranormal v1.1',
        accentColor: '#3B82F6',
        rows: [
          { label: 'Fácil', value: 'DT 10', note: 'Tarefas simples sob pressão leve' },
          { label: 'Média', value: 'DT 15', note: 'Desafios cotidianos de investigação/campo' },
          { label: 'Difícil', value: 'DT 20', note: 'Estabilizar (Medicina), Acalmar (Diplomacia/Religião)' },
          { label: 'Muito Difícil', value: 'DT 25', note: 'Feitos heroicos ou alta complexidade ocultista' },
          { label: 'Formidável', value: 'DT 30', note: 'Testes extremos de agentes experientes' },
          { label: 'Quase Impossível', value: 'DT 35+', note: 'Beira o sobre-humano' },
        ],
      },
      {
        id: 'dts-formulas',
        title: 'Fórmulas Essenciais',
        subtitle: 'Regras de Mesa',
        accentColor: '#8B5CF6',
        rows: [
          { label: 'Limite de PE/turno', value: 'NEX / 5', note: 'Mín. 1; Sobrevivente = 1 PE/rodada fixo' },
          { label: 'DT de Ritual', value: '10 + Limite PE + PRE', note: 'Resistência contra rituais conjurados' },
          { label: 'Defesa Padrão', value: '10 + AGI + Proteções', note: 'Soma bônus de itens, poderes e cobertura' },
          { label: 'Dano Massivo', value: 'Fortitude DT 15', note: 'Ao sofrer ≥ 50% do PV máx. em um único golpe' },
          { label: 'Ação Ajudar', value: 'DT 10 (+1 +1/10 acima)', note: 'Aliado garante bônus no teste (+1 ou +2 com DT 20+)' },
        ],
      },
      {
        id: 'dts-ranks',
        title: 'Patentes & Limite de Itens',
        subtitle: 'Categorias I / II / III / IV',
        accentColor: '#F59E0B',
        rows: [
          { label: 'Civil (Sobrevivente)', value: '1 / 0 / 0 / 0', note: 'Crédito Baixo (SH)' },
          { label: 'Recruta (0%–15%)', value: '2 / 0 / 0 / 0', note: 'Crédito Baixo' },
          { label: 'Operador (20%–45%)', value: '3 / 1 / 0 / 0', note: 'Crédito Médio' },
          { label: 'Agente Especial (50%–60%)', value: '3 / 2 / 1 / 0', note: 'Crédito Médio' },
          { label: 'Oficial de Operações (65%–80%)', value: '3 / 3 / 2 / 1', note: 'Crédito Alto' },
          { label: 'Agente de Elite (85%–99%)', value: '3 / 3 / 3 / 2', note: 'Crédito Ilimitado' },
        ],
      },
    ],
  },
  {
    id: 'actions',
    title: 'Ações em Combate & Alcances',
    shortTitle: 'Ações',
    icon: 'flash-outline',
    description:
      'Economia de turnos (1 Padrão + 1 Movimento + Livres + 1 Reação Especial/rodada) e medidas oficiais de alcance.',
    cards: [
      {
        id: 'actions-turn',
        title: 'Economia de Ações por Turno',
        accentColor: '#10B981',
        rows: [
          { label: 'Ação Padrão', value: '1/turno', note: 'Atacar, conjurar ritual, usar habilidade ou manobra' },
          { label: 'Ação de Movimento', value: '1/turno', note: 'Deslocar-se, levantar, sacar/guardar item, mirar' },
          { label: 'Ação Completa', value: 'Consome Padrão + Mov.', note: 'Investida (+2 ataque CaC, -5 Def), rajada, corrida' },
          { label: 'Ação Livre', value: 'Razoável/turno', note: 'Falar curto, soltar item, cair no chão' },
          { label: 'Reação Especial (Defesa)', value: '1/rodada', note: 'Escolha entre Bloquear, Esquivar ou Contra-Atacar' },
        ],
      },
      {
        id: 'actions-special-def',
        title: 'Reações Especiais de Defesa',
        subtitle: 'Exige ser treinado na perícia',
        accentColor: '#EF4444',
        rows: [
          { label: 'Bloquear', value: 'RD = bônus Fortitude', note: 'Reduz o dano do ataque recebido (1/rodada)' },
          { label: 'Esquivar', value: 'Def + bônus Reflexos', note: 'Aumenta a Defesa contra o ataque (1/rodada)' },
          { label: 'Contra-Atacar', value: 'Ataque CaC imediato', note: 'Se o atacante errar ataque corpo a corpo em você' },
        ],
      },
      {
        id: 'actions-ranges',
        title: 'Alcances & Grade Tática',
        subtitle: '1 quadrado = 1,5 metro',
        accentColor: '#38BDF8',
        rows: [
          { label: 'Adjacente / Toque', value: '1,5m (1 quad.)', note: 'Corpo a corpo padrão' },
          { label: 'Curto', value: '9m (6 quad.)', note: 'Pistolas, arremesso e maioria dos rituais próximos' },
          { label: 'Médio', value: '18m (12 quad.)', note: 'Submetralhadoras, espingardas e rituais táticos' },
          { label: 'Longo', value: '36m (24 quad.)', note: 'Fuzis e disparos à distância' },
          { label: 'Extremo', value: '90m (60 quad.)', note: 'Rifles de precisão / alcance máximo visual' },
        ],
      },
    ],
  },
  {
    id: 'maneuvers',
    title: 'Manobras de Combate',
    shortTitle: 'Manobras',
    icon: 'hand-left-outline',
    description:
      'Testes opostos corpo a corpo (Luta vs. Luta do alvo, salvo indicação). Tamanho modifica o teste (+5 por categoria acima de Médio).',
    cards: [
      {
        id: 'maneuvers-list',
        title: 'Manobras Oficiais',
        accentColor: '#F97316',
        rows: [
          { label: 'Agarrar', value: 'Luta oposto (1 mão)', note: 'Alvo fica Agarrado (-2 ataque, imóvel); manter exige ação padrão' },
          { label: 'Derrubar', value: 'Luta oposto', note: 'Alvo fica Caído (-5 Defesa CaC, +5 Def distância, mov. rastejar)' },
          { label: 'Desarmar', value: 'Luta oposto', note: 'Objeto cai no espaço do alvo (ou a 1,5m se vencer por 5+)' },
          { label: 'Empurrar', value: 'Luta oposto', note: 'Empurra 1,5m (+1,5m a cada 5 pontos de diferença); pode acompanhar' },
          { label: 'Quebrar', value: 'Luta vs. Luta / Def obj.', note: 'Atinge item segurado/vestido; aplica dano no objeto (RD do material)' },
          { label: 'Atropelar', value: 'Durante Investida', note: 'Alvo faz Luta/Reflexos oposto ou cai e sofre passagem' },
        ],
      },
      {
        id: 'maneuvers-tactics',
        title: 'Vantagens Táticas & Fintar',
        accentColor: '#A855F7',
        rows: [
          { label: 'Flanquear', value: '+2 ataque CaC', note: 'Dois aliados em lados opostos do mesmo alvo adjacente' },
          { label: 'Fintar', value: 'Enganação vs. Reflexos', note: 'Ação padrão; alvo fica Desprevenido (-5 Def) até próximo turno' },
          { label: 'Atirar em Corpo a Corpo', value: '-5 no ataque', note: 'Disparar contra alvo engajado em CaC com aliado (sem Mira/habilidade)' },
          { label: 'Ataque Furtivo / Surpresa', value: 'Alvo Desprevenido', note: '-5 Defesa e não pode usar Reações Especiais' },
        ],
      },
    ],
  },
  {
    id: 'cover',
    title: 'Cobertura, Camuflagem & Condições',
    shortTitle: 'Cobertura',
    icon: 'shield-half-outline',
    description:
      'Modificadores ambientais de visibilidade, proteção física e condições de combate mais consultadas.',
    cards: [
      {
        id: 'cover-mods',
        title: 'Cobertura & Camuflagem',
        accentColor: '#10B981',
        rows: [
          { label: 'Cobertura Leve', value: '+5 na Defesa', note: 'Obstáculo cobre ~50% (muro baixo, carro, coluna)' },
          { label: 'Cobertura Total', value: 'Sem linha de efeito', note: 'Alvo não pode ser atacado diretamente' },
          { label: 'Camuflagem Leve', value: '20% de chance de falha', note: 'Penumbra, neblina leve, folhagem (1 em 1d5 / 1-2 em 1d10)' },
          { label: 'Camuflagem Total', value: '50% de chance de falha', note: 'Escuridão total, cegueira, fumaça densa (1-5 em 1d10)' },
          { label: 'Terreno Difícil', value: 'Custo 2× de mov.', note: 'Lama, escombros, água rasa, escadas estreitas' },
        ],
      },
      {
        id: 'cover-conditions',
        title: 'Condições Críticas em Combate',
        accentColor: '#EF4444',
        rows: [
          { label: 'Desprevenido', value: '-5 Defesa / -1d20 Ref', note: 'Sem percepção de ataque ou surpreendido' },
          { label: 'Vulnerável', value: '-2 na Defesa', note: 'Abertura na guarda tática' },
          { label: 'Caído', value: '-5 Def CaC / +5 Def Dist.', note: '-5 ataque CaC; levantar gasta ação de movimento' },
          { label: 'Sangrando', value: '1d6 dano / início turno', note: 'Vigor DT 20 ou Medicina DT 20 encerra' },
          { label: 'Atordoado / Paralisado', value: 'Sem ações / Indefeso', note: 'Impede reações e movimento; Indefeso = -10 Def' },
        ],
      },
    ],
  },
  {
    id: 'fear',
    title: 'Medo, Sanidade & Loucura',
    shortTitle: 'Medo/SAN',
    icon: 'skull-outline',
    description:
      'Regras de Presença Perturbadora, Custo do Paranormal, estados críticos (0 PV / 0 SAN) e Modo PD.',
    cards: [
      {
        id: 'fear-presence',
        title: 'Presença Perturbadora & Sanidade',
        accentColor: '#A855F7',
        rows: [
          { label: 'Presença Perturbadora', value: 'Vontade vs. DT', note: 'Ao ver criatura pela 1ª vez na cena; sucesso reduz dano mental à metade' },
          { label: 'Perturbado', value: '< 50% SAN máx.', note: 'Desencadeia efeito narrativo ou Efeito de Medo' },
          { label: 'Enlouquecendo (0 SAN)', value: '3 rodadas (0/3)', note: 'Diplomacia ou Religião DT 20 estabiliza com 1 SAN (1/cena)' },
          { label: 'Morrendo (0 PV)', value: '3 rodadas (0/3)', note: 'Inconsciente e Sangrando; Medicina DT 20 estabiliza' },
        ],
      },
      {
        id: 'fear-paranormal',
        title: 'Custo do Paranormal & Modo PD',
        subtitle: 'Livro Base + Sobrevivendo ao Horror',
        accentColor: '#DC2626',
        rows: [
          { label: 'Conjurar Ritual', value: 'Ocultismo DT 20 + PE', note: 'Falha perde SAN igual ao custo em PE do ritual' },
          { label: 'Falha por 5 ou mais', value: '-1 SAN permanente', note: 'Além da perda temporária pelo Custo do Paranormal' },
          { label: 'Modo PD (SH p. 105)', value: 'PE + SAN unificados', note: 'Custo de rituais/habilidades e dano mental reduzem PD' },
          { label: 'Sobrevivente (SH p. 31)', value: 'Limite 1 PE/rodada', note: 'Fuga e furtividade recomendadas contra VD ≥ 20' },
        ],
      },
    ],
  },
  {
    id: 'recovery',
    title: 'Cena de Interlúdio & Recuperação',
    shortTitle: 'Recuperação',
    icon: 'bed-outline',
    description:
      'Ações de descanso e recuperação entre cenas de investigação/combate (até 2 ações por Interlúdio).',
    cards: [
      {
        id: 'recovery-sleep',
        title: 'Dormir & Conforto',
        subtitle: 'Recupera PV e PE (ou PD) = Limite de PE × multiplicador',
        accentColor: '#38BDF8',
        rows: [
          { label: 'Precária', value: '0,5× Limite PE (mín. 1)', note: 'Chão frio, relento ou local hostil' },
          { label: 'Normal', value: '1× Limite PE', note: 'Cama simples, motel ou base improvisada' },
          { label: 'Confortável', value: '2× Limite PE', note: 'Hotel bom ou abrigo seguro da Ordem' },
          { label: 'Luxuosa', value: '3× Limite PE', note: 'Suíte ou instalação completa da Ordo Realitas' },
        ],
      },
      {
        id: 'recovery-actions',
        title: 'Outras Ações de Interlúdio & Medicina',
        accentColor: '#10B981',
        rows: [
          { label: 'Relaxar', value: '+SAN = Limite PE (+1/aliado)', note: 'Recupera Sanidade (ou PD no modo SH)' },
          { label: 'Alimentar-se', value: 'Prato Favorito / Nutritivo', note: 'Dobra cura de dormir/relaxar ou concede bônus temporário' },
          { label: 'Exercitar-se / Ler', value: '+1d6 em testes na missão', note: 'Bônus tático de preparação até o fim da missão' },
          { label: 'Manutenção / Revisar Caso', value: 'Reparo ou +pista', note: 'Restaura equipamento ou auxilia investigação travada' },
          { label: 'Cuidados Prolongados', value: 'Medicina DT 15', note: 'Dobra recuperação natural de PV do paciente' },
        ],
      },
    ],
  },
];

interface MasterScreenModalProps {
  visible: boolean;
  onClose: () => void;
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const MasterScreenModal: React.FC<MasterScreenModalProps> = ({
  visible,
  onClose,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const styles = useThemedStyles(createStyles);

  const [activeSection, setActiveSection] = useState<MasterScreenSectionId>('dts');
  const [searchQuery, setSearchQuery] = useState('');

  const isWideLayout = width >= 720;

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    if (!visible) return;
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const normalizedQuery = useMemo(() => normalizeQuery(searchQuery), [searchQuery]);

  const currentSection = useMemo(
    () =>
      MASTER_SCREEN_SECTIONS.find((s) => s.id === activeSection) ||
      MASTER_SCREEN_SECTIONS[0],
    [activeSection]
  );

  const displayedCards = useMemo(() => {
    if (!normalizedQuery) {
      return currentSection.cards.map((card) => ({
        sectionTitle: currentSection.shortTitle,
        card,
      }));
    }

    const matches: Array<{ sectionTitle: string; card: MasterScreenCard }> = [];
    for (const section of MASTER_SCREEN_SECTIONS) {
      const sectionMatches = normalizeQuery(section.title).includes(normalizedQuery);
      for (const card of section.cards) {
        const cardTitleMatches =
          sectionMatches ||
          normalizeQuery(card.title).includes(normalizedQuery) ||
          normalizeQuery(card.subtitle || '').includes(normalizedQuery);

        if (cardTitleMatches) {
          matches.push({ sectionTitle: section.shortTitle, card });
          continue;
        }

        const filteredRows = card.rows.filter(
          (row) =>
            normalizeQuery(row.label).includes(normalizedQuery) ||
            normalizeQuery(row.value).includes(normalizedQuery) ||
            normalizeQuery(row.note || '').includes(normalizedQuery)
        );
        if (filteredRows.length > 0) {
          matches.push({
            sectionTitle: section.shortTitle,
            card: { ...card, rows: filteredRows },
          });
        }
      }
    }
    return matches;
  }, [currentSection, normalizedQuery]);

  if (!visible) return null;

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
        testID="master-screen-modal"
      >
        <View style={styles.sheet}>
          {/* Cabeçalho */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="shield-checkmark" size={20} color="#F59E0B" />
                <Text style={styles.title} numberOfLines={1}>
                  Escudo do Mestre
                </Text>
                <View style={styles.offlineBadge}>
                  <Text style={styles.offlineBadgeText}>100% OFFLINE</Text>
                </View>
              </View>
              <Text style={styles.subtitle}>
                Tabelas rápidas de Ordem Paranormal v1.1 & Sobrevivendo ao Horror
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar Escudo do Mestre"
              testID="master-screen-close-btn"
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Barra de Busca Rápida */}
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar regra, DT, manobra, alcance, cobertura..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              testID="master-screen-search-input"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                accessibilityLabel="Limpar busca do Escudo"
              >
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Chips de Categorias */}
          {!normalizedQuery && (
            <View style={styles.tabsContainer}>
              <HorizontalScrollView indicatorPaddingHorizontal={14}
                contentContainerStyle={styles.tabsRow}
              >
                {MASTER_SCREEN_SECTIONS.map((sec) => {
                  const isActive = sec.id === activeSection;
                  return (
                    <TouchableOpacity
                      key={sec.id}
                      style={[styles.tabChip, isActive && styles.tabChipActive]}
                      onPress={() => setActiveSection(sec.id)}
                      testID={`master-screen-tab-${sec.id}`}
                    >
                      <Ionicons
                        name={sec.icon as any}
                        size={14}
                        color={isActive ? '#FFF' : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.tabChipText,
                          isActive && styles.tabChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {sec.shortTitle}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </HorizontalScrollView>
            </View>
          )}

          {/* Conteúdo das Tabelas */}
          <ScrollView contentContainerStyle={styles.scrollBody}>
            {!normalizedQuery && (
              <Text style={styles.sectionDesc}>{currentSection.description}</Text>
            )}

            {displayedCards.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="search-outline" size={32} color={colors.textMuted} />
                <Text style={styles.emptyText}>
                  Nenhuma referência encontrada para "{searchQuery}".
                </Text>
              </View>
            ) : (
              <View style={[styles.cardsGrid, isWideLayout && styles.cardsGridWide]}>
                {displayedCards.map(({ sectionTitle, card }) => (
                  <View
                    key={card.id}
                    style={[
                      styles.card,
                      isWideLayout && styles.cardWide,
                      card.accentColor
                        ? { borderTopWidth: 3, borderTopColor: card.accentColor }
                        : null,
                    ]}
                    testID={`master-screen-card-${card.id}`}
                  >
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{card.title}</Text>
                        {card.subtitle ? (
                          <Text style={styles.cardSubtitle}>{card.subtitle}</Text>
                        ) : null}
                      </View>
                      {normalizedQuery.length > 0 && (
                        <View style={styles.sectionPill}>
                          <Text style={styles.sectionPillText}>{sectionTitle}</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.rowsContainer}>
                      {card.rows.map((row, idx) => (
                        <View
                          key={`${card.id}-row-${idx}`}
                          style={[
                            styles.rowItem,
                            idx > 0 && styles.rowItemDivider,
                          ]}
                        >
                          <View style={styles.rowTop}>
                            <Text style={styles.rowLabel}>{row.label}</Text>
                            <View style={styles.rowValueBadge}>
                              <Text style={styles.rowValueText}>{row.value}</Text>
                            </View>
                          </View>
                          {row.note ? (
                            <Text style={styles.rowNote}>{row.note}</Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 10,
    },
    sheet: {
      width: '100%',
      maxWidth: 920,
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
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: {
      fontSize: 17,
      fontWeight: '900',
      color: colors.text,
      flexShrink: 1,
    },
    subtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    offlineBadge: {
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
      borderWidth: 1,
      borderColor: '#10B981',
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    offlineBadgeText: {
      fontSize: 9,
      fontWeight: '900',
      color: '#10B981',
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
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 14,
      marginTop: 10,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: {
      flex: 1,
      fontSize: 13,
      color: colors.text,
      padding: 0,
    },
    tabsContainer: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 6,
    },
    tabChip: {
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
    tabChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tabChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    tabChipTextActive: {
      color: '#FFF',
      fontWeight: '800',
    },
    scrollBody: {
      padding: 14,
      paddingBottom: 28,
      gap: 12,
    },
    sectionDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 17,
    },
    cardsGrid: {
      gap: 12,
    },
    cardsGridWide: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 8,
      width: '100%',
    },
    cardWide: {
      width: '48.8%',
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '900',
      color: colors.text,
    },
    cardSubtitle: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 1,
    },
    sectionPill: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 6,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionPillText: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.primary,
    },
    rowsContainer: {
      gap: 6,
    },
    rowItem: {
      paddingTop: 6,
      gap: 3,
    },
    rowItemDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    rowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    rowLabel: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    rowValueBadge: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    rowValueText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.primary,
    },
    rowNote: {
      fontSize: 11,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 36,
      gap: 8,
    },
    emptyText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
