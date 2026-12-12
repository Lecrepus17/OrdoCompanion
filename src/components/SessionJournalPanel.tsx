import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SessionLogEntry } from '../types/compendium';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { confirmAction, showAlert } from '../utils/alert';
import {
  createSessionLogEntry,
  filterSessionLogs,
  getTodayIsoDate,
} from '../utils/sessionJournal';

export interface SessionJournalPanelProps {
  logs?: SessionLogEntry[];
  onChangeLogs: (nextLogs: SessionLogEntry[]) => Promise<void> | void;
  contextTitle?: string;
  emptyHint?: string;
}

export const SessionJournalPanel: React.FC<SessionJournalPanelProps> = ({
  logs = [],
  onChangeLogs,
  contextTitle = 'Diário de Sessões',
  emptyHint = 'Registre acontecimentos, pistas, NPCs conhecidos e ganchos de cada sessão por data.',
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sessionNumInput, setSessionNumInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayIsoDate());
  const [titleInput, setTitleInput] = useState('');
  const [summaryInput, setSummaryInput] = useState('');
  const [highlightsInput, setHighlightsInput] = useState('');

  const filteredLogs = useMemo(
    () => filterSessionLogs(logs, searchQuery),
    [logs, searchQuery]
  );

  const resetForm = () => {
    setEditingId(null);
    setSessionNumInput(String(logs.length + 1));
    setDateInput(getTodayIsoDate());
    setTitleInput('');
    setSummaryInput('');
    setHighlightsInput('');
  };

  const handleOpenNew = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleOpenEdit = (entry: SessionLogEntry) => {
    setEditingId(entry.id);
    setSessionNumInput(entry.sessionNumber ? String(entry.sessionNumber) : '');
    setDateInput(entry.date || getTodayIsoDate());
    setTitleInput(entry.title);
    setSummaryInput(entry.summary);
    setHighlightsInput((entry.highlights || []).join(', '));
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!titleInput.trim() && !summaryInput.trim()) {
      showAlert('Atenção', 'Informe ao menos um título ou resumo para a entrada do diário.');
      return;
    }

    const parsedNum = parseInt(sessionNumInput.trim(), 10);
    const sessionNumber = !isNaN(parsedNum) && parsedNum > 0 ? parsedNum : undefined;
    const highlights = highlightsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingId) {
      const now = new Date().toISOString();
      const updated = logs.map((l) =>
        l.id === editingId
          ? {
              ...l,
              sessionNumber,
              date: dateInput.trim() || getTodayIsoDate(),
              title: titleInput.trim() || 'Registro de Sessão',
              summary: summaryInput.trim(),
              highlights,
              updatedAt: now,
            }
          : l
      );
      await onChangeLogs(updated);
    } else {
      const newEntry = createSessionLogEntry({
        sessionNumber,
        date: dateInput,
        title: titleInput,
        summary: summaryInput,
        highlights,
      });
      await onChangeLogs([newEntry, ...logs]);
    }

    setFormOpen(false);
    resetForm();
  };

  const handleDelete = (entry: SessionLogEntry) => {
    confirmAction({
      title: 'Remover Entrada',
      message: `Deseja excluir o registro "${entry.title}" do diário?`,
      confirmText: 'Excluir',
      destructive: true,
      onConfirm: async () => {
        await onChangeLogs(logs.filter((l) => l.id !== entry.id));
      },
    });
  };

  return (
    <View style={styles.container} testID="session-journal-panel">
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{contextTitle}</Text>
          <Text style={styles.subtitle}>
            {logs.length} {logs.length === 1 ? 'registro datado' : 'registros datados'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={formOpen ? () => setFormOpen(false) : handleOpenNew}
          testID="btn-journal-toggle-form"
          accessibilityRole="button"
          accessibilityLabel={formOpen ? 'Cancelar nova entrada' : 'Nova entrada no diário'}
        >
          <Ionicons name={formOpen ? 'close' : 'add'} size={16} color="#FFF" />
          <Text style={styles.addBtnText}>{formOpen ? 'Cancelar' : 'Nova Sessão'}</Text>
        </TouchableOpacity>
      </View>

      {formOpen && (
        <View style={styles.formCard} testID="journal-entry-form">
          <View style={styles.formRow}>
            <View style={{ width: 88 }}>
              <Text style={styles.fieldLabel}>Nº Sessão</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholder="1"
                placeholderTextColor={colors.textMuted}
                value={sessionNumInput}
                onChangeText={setSessionNumInput}
                testID="journal-input-number"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Data (AAAA-MM-DD)</Text>
              <TextInput
                style={styles.input}
                placeholder="2026-12-08"
                placeholderTextColor={colors.textMuted}
                value={dateInput}
                onChangeText={setDateInput}
                testID="journal-input-date"
              />
            </View>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Título da Sessão</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: O Porão do Sanatório"
            placeholderTextColor={colors.textMuted}
            value={titleInput}
            onChangeText={setTitleInput}
            testID="journal-input-title"
          />

          <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Resumo & Eventos</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            multiline
            placeholder="O que aconteceu, decisões críticas, pistas encontradas..."
            placeholderTextColor={colors.textMuted}
            value={summaryInput}
            onChangeText={setSummaryInput}
            testID="journal-input-summary"
          />

          <Text style={[styles.fieldLabel, { marginTop: 8 }]}>
            Destaques / Tags (separados por vírgula)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Relíquia de Sangue, NPC Arthur, Pista #3"
            placeholderTextColor={colors.textMuted}
            value={highlightsInput}
            onChangeText={setHighlightsInput}
            testID="journal-input-highlights"
          />

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSave}
            testID="btn-journal-save"
            accessibilityRole="button"
          >
            <Ionicons name="checkmark" size={16} color="#FFF" />
            <Text style={styles.saveBtnText}>
              {editingId ? 'Atualizar Registro' : 'Salvar no Diário'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {logs.length > 0 && (
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={15} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Filtrar diário por título, data ou tag..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            testID="journal-search-input"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {filteredLogs.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="journal-outline" size={26} color={colors.textMuted} />
          <Text style={styles.emptyText}>
            {logs.length === 0 ? emptyHint : 'Nenhum registro corresponde ao filtro.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {filteredLogs.map((entry) => (
            <View key={entry.id} style={styles.entryCard} testID={`journal-entry-${entry.id}`}>
              <View style={styles.entryHeader}>
                <View style={styles.entryBadges}>
                  {entry.sessionNumber ? (
                    <View style={[styles.badge, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                      <Text style={[styles.badgeText, { color: colors.primary }]}>
                        Sessão #{entry.sessionNumber}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.dateBadge}>
                    <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />
                    <Text style={styles.dateText}>{entry.date}</Text>
                  </View>
                </View>

                <View style={styles.entryActions}>
                  <TouchableOpacity
                    onPress={() => handleOpenEdit(entry)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`Editar ${entry.title}`}
                  >
                    <Ionicons name="pencil-outline" size={16} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDelete(entry)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`Excluir ${entry.title}`}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.entryTitle}>{entry.title}</Text>
              {entry.summary ? <Text style={styles.entrySummary}>{entry.summary}</Text> : null}

              {entry.highlights && entry.highlights.length > 0 && (
                <View style={styles.tagsRow}>
                  {entry.highlights.map((tag, i) => (
                    <View key={i} style={styles.tagChip}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      gap: 10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    title: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    addBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    addBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
    },
    formCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
    },
    formRow: {
      flexDirection: 'row',
      gap: 8,
    },
    fieldLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      marginBottom: 4,
    },
    input: {
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: colors.text,
      fontSize: 13,
    },
    textArea: {
      minHeight: 74,
      textAlignVertical: 'top',
    },
    saveBtn: {
      marginTop: 10,
      backgroundColor: '#10B981',
      borderRadius: 8,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    saveBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 2,
    },
    emptyBox: {
      alignItems: 'center',
      padding: 18,
      borderRadius: 10,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
      gap: 6,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 12,
      textAlign: 'center',
      lineHeight: 17,
    },
    list: {
      gap: 8,
    },
    entryCard: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
      gap: 5,
    },
    entryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    entryBadges: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
    },
    badgeText: {
      fontSize: 11,
      fontWeight: '800',
    },
    dateBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    dateText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    entryActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    entryTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },
    entrySummary: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    tagsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    tagChip: {
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    tagText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },
  });
}
