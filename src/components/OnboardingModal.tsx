import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { LegalDocType } from '../data/legalDocs';
import { LegalDocumentModal } from './LegalDocumentModal';
import { markOnboardingCompleted } from '../utils/onboarding';
import { useWebEscapeClose } from '../utils/webKeyboardShortcuts';

export interface OnboardingModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenPdfAccess?: () => void;
}

const STEPS = [
  {
    id: 'offline',
    badge: 'PASSO 1 DE 3',
    icon: 'cloud-offline-outline',
    title: 'Operação Offline-First',
    subtitle: 'Seus dados ficam com você, no celular ou PC.',
    bullets: [
      'Fichas de agentes, armaria, rolador de dados e diário funcionam 100% sem internet.',
      'Backup opcional criptografado pelo seu próprio Google Drive ou arquivo .json local.',
      'A IA G.L.I.T.C.H. conta com motor local offline mesmo sem chaves de API.',
    ],
  },
  {
    id: 'privacy',
    badge: 'PASSO 2 DE 3',
    icon: 'shield-checkmark-outline',
    title: 'Privacidade (LGPD) & Termos',
    subtitle: 'Transparência total antes da sua primeira missão.',
    bullets: [
      'Zero rastreadores publicitários ou venda de dados pessoais.',
      'Você pode exportar ou apagar todos os seus dados locais e da nuvem a qualquer momento no Perfil.',
      'Consulte na íntegra a Política de Privacidade e os Termos de Serviço abaixo.',
    ],
  },
  {
    id: 'books',
    badge: 'PASSO 3 DE 3',
    icon: 'library-outline',
    title: 'Acervo Oficial & Desbloqueio via PDF',
    subtitle: 'Núcleo essencial liberado; suplementos via seu PDF.',
    bullets: [
      'Classes básicas, 28 perícias e condições vêm prontas para jogar imediatamente.',
      'Importe seus PDFs legítimos na aba Livros para liberar o leitor integrado, rituais, origens, ameaças e suplementos.',
      'No PC/Web você também pode abrir a Busca Rápida global a qualquer momento com Ctrl+K (ou Cmd+K).',
    ],
  },
] as const;

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  visible,
  onClose,
  onOpenPdfAccess,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);

  const [stepIndex, setStepIndex] = useState(0);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  useEffect(() => {
    if (visible) {
      setStepIndex(0);
    }
  }, [visible]);

  const handleFinish = async (skipped = false) => {
    try {
      await markOnboardingCompleted(skipped);
    } catch {}
    onClose();
  };

  useWebEscapeClose(visible && !legalDoc, () => {
    void handleFinish(true);
  });

  useEffect(() => {
    if (Platform.OS === 'web' || typeof document !== 'undefined' || !visible) return;
    const onBackPress = () => {
      if (legalDoc) {
        setLegalDoc(null);
        return true;
      }
      if (stepIndex > 0) {
        setStepIndex((s) => Math.max(0, s - 1));
        return true;
      }
      void handleFinish(true);
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [visible, legalDoc, stepIndex]);

  if (!visible) return null;

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => void handleFinish(true)}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 14),
            paddingBottom: Math.max(insets.bottom, 14),
          },
        ]}
      >
        <View style={styles.container} testID="onboarding-modal">
          <View style={styles.topBar}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{step.badge}</Text>
            </View>
            <TouchableOpacity
              onPress={() => void handleFinish(true)}
              style={styles.skipBtn}
              testID="onboarding-skip-btn"
              accessibilityRole="button"
              accessibilityLabel="Pular introdução"
            >
              <Text style={styles.skipText}>Pular</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.iconCircle}>
              <Ionicons name={step.icon as any} size={34} color={colors.primary} />
            </View>

            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.subtitle}>{step.subtitle}</Text>

            <View style={styles.bulletsWrap}>
              {step.bullets.map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>

            {step.id === 'privacy' && (
              <View style={styles.actionLinksRow}>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setLegalDoc('privacy')}
                  testID="onboarding-open-privacy-btn"
                >
                  <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
                  <Text style={styles.secondaryActionText}>Política de Privacidade</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setLegalDoc('terms')}
                  testID="onboarding-open-terms-btn"
                >
                  <Ionicons name="document-text-outline" size={16} color={colors.primary} />
                  <Text style={styles.secondaryActionText}>Termos de Serviço</Text>
                </TouchableOpacity>
              </View>
            )}

            {step.id === 'books' && onOpenPdfAccess && (
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={async () => {
                  await handleFinish(false);
                  onOpenPdfAccess();
                }}
                testID="onboarding-open-pdf-btn"
              >
                <Ionicons name="cloud-upload-outline" size={16} color={colors.primary} />
                <Text style={styles.secondaryActionText}>Importar PDF Agora</Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          <View style={styles.dotsRow}>
            {STEPS.map((s, idx) => (
              <View
                key={s.id}
                style={[
                  styles.dot,
                  idx === stepIndex && [styles.dotActive, { backgroundColor: colors.primary }],
                ]}
              />
            ))}
          </View>

          <View style={styles.footer}>
            {stepIndex > 0 ? (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => setStepIndex((i) => Math.max(0, i - 1))}
                testID="onboarding-prev-btn"
              >
                <Ionicons name="arrow-back" size={16} color={colors.text} />
                <Text style={styles.backBtnText}>Voltar</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <TouchableOpacity
              style={styles.nextBtn}
              onPress={() => {
                if (isLast) {
                  void handleFinish(false);
                } else {
                  setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
                }
              }}
              testID="onboarding-next-btn"
            >
              <Text style={styles.nextBtnText}>{isLast ? 'Começar Missão' : 'Próximo'}</Text>
              <Ionicons
                name={isLast ? 'checkmark' : 'arrow-forward'}
                size={16}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <LegalDocumentModal
        visible={legalDoc !== null}
        docType={legalDoc}
        onClose={() => setLegalDoc(null)}
        onChangeDocType={(next) => setLegalDoc(next)}
      />
    </Modal>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.82)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 16,
    },
    container: {
      width: '100%',
      maxWidth: 520,
      maxHeight: '90%',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      overflow: 'hidden',
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surfaceElevated,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    badgeText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    skipBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 6,
    },
    skipText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    body: {
      padding: 20,
      alignItems: 'center',
      gap: 10,
    },
    iconCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.primarySoft,
      borderWidth: 1.5,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    title: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '900',
      textAlign: 'center',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 13.5,
      textAlign: 'center',
      marginBottom: 6,
    },
    bulletsWrap: {
      width: '100%',
      gap: 10,
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    bulletText: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      lineHeight: 19,
    },
    actionLinksRow: {
      width: '100%',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 6,
      justifyContent: 'center',
    },
    secondaryActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 8,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    secondaryActionText: {
      color: colors.primary,
      fontSize: 12.5,
      fontWeight: '800',
    },
    dotsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 8,
      paddingBottom: 10,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
    },
    dotActive: {
      width: 22,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    backBtnText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },
    nextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 8,
    },
    nextBtnText: {
      color: '#FFFFFF',
      fontSize: 13.5,
      fontWeight: '800',
    },
  });
}
