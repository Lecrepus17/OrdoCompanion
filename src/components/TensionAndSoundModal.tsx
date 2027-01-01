import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TableTensionTimerState } from '../types/virtualTable';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { showAlert } from '../utils/alert';
import {
  formatTensionSeconds,
  getTensionPhase,
  LocalAudioTrack,
  SOUND_PAD_PRESETS,
  SoundPadPresetId,
  TENSION_TIMER_PRESETS_SEC,
  tensionSoundEngine,
} from '../utils/tensionAudio';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';

export interface TensionAndSoundModalProps {
  visible: boolean;
  onClose: () => void;
  onMirrorTimerToVtt?: (timer: TableTensionTimerState | null) => Promise<void> | void;
  isVttConnected?: boolean;
}

export const TensionAndSoundModal: React.FC<TensionAndSoundModalProps> = ({
  visible,
  onClose,
  onMirrorTimerToVtt,
  isVttConnected = false,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  // Timer de Tensão
  const [timerLabel, setTimerLabel] = useState('Contagem de Tensão');
  const [totalSeconds, setTotalSeconds] = useState(180);
  const [remainingSeconds, setRemainingSeconds] = useState(180);
  const [isRunning, setIsRunning] = useState(false);
  const [playAlertOnExpire, setPlayAlertOnExpire] = useState(true);

  // Mesa de Som
  const [volume, setVolume] = useState(tensionSoundEngine.getVolume());
  const [activePresets, setActivePresets] = useState<SoundPadPresetId[]>(
    tensionSoundEngine.getActivePresetIds()
  );
  const [localTracks, setLocalTracks] = useState<LocalAudioTrack[]>(
    tensionSoundEngine.getLocalTracks()
  );
  const [activeLocalId, setActiveLocalId] = useState<string | null>(
    tensionSoundEngine.getActiveLocalTrackId()
  );

  useWebEscapeClose(visible, onClose);

  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      onClose();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, onClose]);

  const expiredHandledRef = React.useRef(false);
  const warningVibratedRef = React.useRef(false);

  useEffect(() => {
    if (!isRunning) {
      expiredHandledRef.current = false;
      warningVibratedRef.current = false;
      return;
    }
    const id = setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning || totalSeconds <= 30 || remainingSeconds !== 30 || warningVibratedRef.current) {
      return;
    }
    warningVibratedRef.current = true;
    if (Platform.OS !== 'web') {
      try {
        Vibration.vibrate([0, 250, 120, 250]);
      } catch {}
    }
  }, [isRunning, totalSeconds, remainingSeconds]);

  useEffect(() => {
    if (!isRunning || remainingSeconds > 0 || expiredHandledRef.current) return;
    expiredHandledRef.current = true;
    setIsRunning(false);
    if (Platform.OS !== 'web') {
      try {
        Vibration.vibrate([0, 250, 120, 250]);
      } catch {}
    }
    if (playAlertOnExpire) {
      tensionSoundEngine.togglePreset('alert');
    }
    if (isVttConnected && onMirrorTimerToVtt) {
      void onMirrorTimerToVtt({
        label: timerLabel.trim() || 'Tempo de Tensão',
        totalSeconds,
        remainingSeconds: 0,
        isRunning: false,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [isRunning, remainingSeconds, playAlertOnExpire, isVttConnected, onMirrorTimerToVtt, totalSeconds, timerLabel]);

  if (!visible) return null;

  const phase = getTensionPhase(remainingSeconds, totalSeconds);
  const phaseColor =
    phase === 'expired' || phase === 'critical'
      ? '#EF4444'
      : phase === 'warning'
      ? '#F59E0B'
      : '#10B981';

  const progressPct =
    totalSeconds > 0 ? Math.min(100, Math.max(0, (remainingSeconds / totalSeconds) * 100)) : 0;

  const syncTimerToVtt = async (runningState: boolean, remSec: number, totSec: number) => {
    if (!isVttConnected || !onMirrorTimerToVtt) return;
    await onMirrorTimerToVtt({
      label: timerLabel.trim() || 'Contagem de Tensão',
      totalSeconds: totSec,
      remainingSeconds: remSec,
      isRunning: runningState,
      endsAtIso: runningState ? new Date(Date.now() + remSec * 1000).toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectPresetSeconds = (sec: number) => {
    setIsRunning(false);
    setTotalSeconds(sec);
    setRemainingSeconds(sec);
  };

  const handleTogglePreset = (id: SoundPadPresetId) => {
    const res = tensionSoundEngine.togglePreset(id);
    if (!res.supported) {
      showAlert('Mesa de Som', res.reason || 'Indisponível nesta plataforma.');
      return;
    }
    setActivePresets(tensionSoundEngine.getActivePresetIds());
  };

  const handleImportLocalAudio = async () => {
    const res = await tensionSoundEngine.importLocalAudioFile();
    if (!res.ok) {
      if (res.reason) showAlert('Áudio Local', res.reason);
      return;
    }
    setLocalTracks(tensionSoundEngine.getLocalTracks());
  };

  const handleStopAllSound = () => {
    tensionSoundEngine.stopAll();
    setActivePresets([]);
    setActiveLocalId(null);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <View style={styles.container} testID="tension-sound-modal">
          <View style={styles.header}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="timer-outline" size={20} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Timer de Tensão & Mesa de Som
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  Contagem regressiva sincronizável e áudio enxuto (zero .mp3 no APK)
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              testID="tension-sound-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Fechar timer de tensão e mesa de som"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Seção 1: Timer de Tensão */}
            <View style={styles.card} testID="tension-timer-section">
              <Text style={styles.sectionTitle}>Timer de Tensão</Text>
              <TextInput
                style={styles.input}
                placeholder="Rótulo (ex: Colapso da Membrana, Ocultista Invocando)"
                placeholderTextColor={colors.textMuted}
                value={timerLabel}
                onChangeText={setTimerLabel}
                testID="tension-timer-label-input"
              />

              <View style={styles.clockBox}>
                <Text style={[styles.clockText, { color: phaseColor }]} testID="tension-clock-display">
                  {formatTensionSeconds(remainingSeconds)}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${progressPct}%`, backgroundColor: phaseColor },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.presetsRow}>
                {TENSION_TIMER_PRESETS_SEC.map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    style={[
                      styles.presetBtn,
                      totalSeconds === sec && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                    ]}
                    onPress={() => handleSelectPresetSeconds(sec)}
                    testID={`tension-preset-${sec}`}
                  >
                    <Text style={styles.presetBtnText}>{sec / 60} min</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.presetBtn}
                  onPress={() => {
                    const nextRem = remainingSeconds + 30;
                    const nextTotal = Math.max(totalSeconds, nextRem);
                    setRemainingSeconds(nextRem);
                    setTotalSeconds(nextTotal);
                    if (isRunning && isVttConnected && onMirrorTimerToVtt) {
                      void onMirrorTimerToVtt({
                        label: timerLabel.trim() || 'Tempo de Tensão',
                        totalSeconds: nextTotal,
                        remainingSeconds: nextRem,
                        isRunning: true,
                        endsAtIso: new Date(Date.now() + nextRem * 1000).toISOString(),
                        updatedAt: new Date().toISOString(),
                      });
                    }
                  }}
                >
                  <Text style={styles.presetBtnText}>+30s</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.timerActionsRow}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, backgroundColor: isRunning ? '#F59E0B' : '#10B981' }]}
                  onPress={() => {
                    const nextRun = !isRunning;
                    setIsRunning(nextRun);
                    void syncTimerToVtt(nextRun, remainingSeconds, totalSeconds);
                  }}
                  testID="tension-start-pause-btn"
                >
                  <Ionicons name={isRunning ? 'pause' : 'play'} size={16} color="#FFF" />
                  <Text style={styles.primaryBtnText}>{isRunning ? 'Pausar' : 'Iniciar'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setIsRunning(false);
                    setRemainingSeconds(totalSeconds);
                    void syncTimerToVtt(false, totalSeconds, totalSeconds);
                  }}
                  testID="tension-reset-btn"
                >
                  <Ionicons name="refresh" size={16} color={colors.text} />
                  <Text style={styles.secondaryBtnText}>Zerar</Text>
                </TouchableOpacity>

                {isVttConnected && onMirrorTimerToVtt && (
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { borderColor: '#10B981' }]}
                    onPress={() => syncTimerToVtt(isRunning, remainingSeconds, totalSeconds)}
                    testID="tension-mirror-vtt-btn"
                  >
                    <Ionicons name="radio" size={15} color="#10B981" />
                    <Text style={[styles.secondaryBtnText, { color: '#10B981' }]}>VTT</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Tocar alarme ao zerar (Web/PC)</Text>
                <Switch
                  value={playAlertOnExpire}
                  onValueChange={setPlayAlertOnExpire}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>
            </View>

            {/* Seção 2: Mesa de Som Opcional Enxuta */}
            <View style={styles.card} testID="soundboard-section">
              <View style={styles.soundHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Mesa de Som Enxuta</Text>
                  <Text style={styles.soundSub}>
                    6 efeitos procedurais (0 KB no APK) + arquivos locais do Mestre
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.stopAllBtn}
                  onPress={handleStopAllSound}
                  testID="sound-stop-all-btn"
                >
                  <Ionicons name="stop-circle-outline" size={15} color="#EF4444" />
                  <Text style={styles.stopAllText}>Parar Tudo</Text>
                </TouchableOpacity>
              </View>

              {/* Controle de Volume */}
              <View style={styles.volumeRow}>
                <Text style={styles.volumeLabel}>Volume: {Math.round(volume * 100)}%</Text>
                <View style={styles.volumeBtns}>
                  {[0.25, 0.55, 0.85, 1.0].map((v) => (
                    <TouchableOpacity
                      key={v}
                      style={[
                        styles.volPill,
                        Math.abs(volume - v) < 0.05 && {
                          backgroundColor: colors.primarySoft,
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => {
                        tensionSoundEngine.setVolume(v);
                        setVolume(v);
                      }}
                    >
                      <Text style={styles.volPillText}>{Math.round(v * 100)}%</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {Platform.OS !== 'web' && (
                <View style={styles.nativeNotice} testID="sound-native-notice">
                  <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
                  <Text style={styles.nativeNoticeText}>
                    Para manter o APK Android leve (sem .mp3 embutidos), os pads procedurais e importação local rodam no App PC/Web.
                  </Text>
                </View>
              )}

              <View style={styles.padsGrid}>
                {SOUND_PAD_PRESETS.map((preset) => {
                  const playing = activePresets.includes(preset.id);
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.padCard,
                        playing && { borderColor: preset.accentColor, backgroundColor: `${preset.accentColor}22` },
                      ]}
                      onPress={() => handleTogglePreset(preset.id)}
                      testID={`sound-pad-${preset.id}`}
                    >
                      <Ionicons
                        name={preset.icon as any}
                        size={20}
                        color={playing ? preset.accentColor : colors.textSecondary}
                      />
                      <Text style={styles.padTitle} numberOfLines={1}>
                        {preset.label}
                      </Text>
                      <Text style={styles.padMode}>
                        {playing ? 'Tocando (Loop)' : preset.mode === 'loop' ? 'Loop' : 'Toque'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {Platform.OS === 'web' && (
                <View style={styles.localAudioBox}>
                  <TouchableOpacity
                    style={styles.importAudioBtn}
                    onPress={handleImportLocalAudio}
                    testID="sound-import-local-btn"
                  >
                    <Ionicons name="folder-open-outline" size={16} color={colors.primary} />
                    <Text style={styles.importAudioText}>Importar Áudio Local (.mp3 / .ogg / .wav)</Text>
                  </TouchableOpacity>

                  {localTracks.map((track) => {
                    const playing = activeLocalId === track.id;
                    return (
                      <View key={track.id} style={styles.localTrackRow}>
                        <TouchableOpacity
                          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                          onPress={() => {
                            const nextPlaying = tensionSoundEngine.toggleLocalTrack(track.id);
                            setActiveLocalId(nextPlaying ? track.id : null);
                          }}
                        >
                          <Ionicons
                            name={playing ? 'pause-circle' : 'play-circle'}
                            size={20}
                            color={playing ? '#10B981' : colors.primary}
                          />
                          <Text style={styles.localTrackName} numberOfLines={1}>
                            {track.name}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            tensionSoundEngine.removeLocalTrack(track.id);
                            setLocalTracks(tensionSoundEngine.getLocalTracks());
                            setActiveLocalId(tensionSoundEngine.getActiveLocalTrackId());
                          }}
                        >
                          <Ionicons name="trash-outline" size={16} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 12,
    },
    container: {
      width: '100%',
      maxWidth: 680,
      maxHeight: '92%',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },
    headerSub: {
      color: colors.textMuted,
      fontSize: 11.5,
      marginTop: 1,
    },
    closeBtn: { padding: 4 },
    body: {
      padding: 14,
      gap: 12,
    },
    card: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
      gap: 10,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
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
    clockBox: {
      alignItems: 'center',
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      gap: 10,
    },
    clockText: {
      fontSize: 42,
      fontWeight: '900',
      letterSpacing: 2,
      fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    },
    progressTrack: {
      width: '100%',
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.surfaceElevated,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 4,
    },
    presetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    presetBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    presetBtnText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    timerActionsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 8,
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    secondaryBtnText: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '700',
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    switchLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    soundHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    soundSub: {
      color: colors.textMuted,
      fontSize: 11.5,
      marginTop: 2,
    },
    stopAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: '#EF4444',
    },
    stopAllText: {
      color: '#EF4444',
      fontSize: 11.5,
      fontWeight: '800',
    },
    volumeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    volumeLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    volumeBtns: {
      flexDirection: 'row',
      gap: 6,
    },
    volPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    volPillText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
    },
    nativeNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 8,
      padding: 10,
    },
    nativeNoticeText: {
      flex: 1,
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    padsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    padCard: {
      flexGrow: 1,
      flexBasis: '30%',
      minWidth: 135,
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 10,
      padding: 10,
      alignItems: 'center',
      gap: 4,
    },
    padTitle: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '800',
      textAlign: 'center',
    },
    padMode: {
      color: colors.textMuted,
      fontSize: 10.5,
      fontWeight: '600',
    },
    localAudioBox: {
      gap: 8,
      marginTop: 4,
    },
    importAudioBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.primary,
      backgroundColor: colors.background,
    },
    importAudioText: {
      color: colors.primary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    localTrackRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    localTrackName: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '700',
      flex: 1,
    },
  });
}
