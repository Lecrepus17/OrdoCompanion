import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import {
  LEGAL_DOCS_UPDATED_AT,
  LEGAL_URLS,
  LegalDocType,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
} from '../data/legalDocs';

interface LegalDocumentViewProps {
  docType: LegalDocType;
  onSwitchDoc?: (next: LegalDocType) => void;
  onBack?: () => void;
  showExternalLink?: boolean;
}

export const LegalDocumentView: React.FC<LegalDocumentViewProps> = ({
  docType,
  onSwitchDoc,
  onBack,
  showExternalLink = true,
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const isPrivacy = docType === 'privacy';
  const title = isPrivacy ? 'Política de Privacidade (LGPD)' : 'Termos de Serviço';
  const subtitle = isPrivacy
    ? 'Conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018)'
    : 'Condições de uso do Ordo Companion (Android, Web e Desktop PWA)';
  const sections = isPrivacy ? PRIVACY_POLICY_SECTIONS : TERMS_OF_SERVICE_SECTIONS;
  const externalUrl = isPrivacy ? LEGAL_URLS.privacy : LEGAL_URLS.terms;

  const handleOpenExternal = async () => {
    try {
      await Linking.openURL(externalUrl);
    } catch {}
  };

  const handleEmailDpo = async () => {
    try {
      await Linking.openURL(`mailto:${LEGAL_URLS.dpoEmail}?subject=LGPD%20-%20Ordo%20Companion`);
    } catch {}
  };

  return (
    <View style={styles.wrapper} testID={`legal-doc-view-${docType}`}>
      {/* Barra de alternância Privacidade / Termos */}
      <View style={styles.switchBar}>
        <TouchableOpacity
          testID="legal-switch-privacy-btn"
          style={[styles.switchBtn, isPrivacy && styles.switchBtnActive]}
          onPress={() => onSwitchDoc?.('privacy')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isPrivacy }}
          accessibilityLabel="Visualizar Política de Privacidade (LGPD)"
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={15}
            color={isPrivacy ? colors.primary : colors.textMuted}
          />
          <Text style={[styles.switchBtnText, isPrivacy && styles.switchBtnTextActive]}>
            Privacidade (LGPD)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="legal-switch-terms-btn"
          style={[styles.switchBtn, !isPrivacy && styles.switchBtnActive]}
          onPress={() => onSwitchDoc?.('terms')}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isPrivacy }}
          accessibilityLabel="Visualizar Termos de Serviço"
        >
          <Ionicons
            name="document-text-outline"
            size={15}
            color={!isPrivacy ? colors.primary : colors.textMuted}
          />
          <Text style={[styles.switchBtnText, !isPrivacy && styles.switchBtnTextActive]}>
            Termos de Serviço
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        {/* Cabeçalho do Documento */}
        <View style={styles.heroCard}>
          <View style={styles.heroTitleRow}>
            <View style={styles.heroBadge}>
              <Ionicons
                name={isPrivacy ? 'lock-closed-outline' : 'reader-outline'}
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle} accessibilityRole="header">
                {title}
              </Text>
              <Text style={styles.heroSubtitle}>{subtitle}</Text>
            </View>
          </View>

          <View style={styles.metaBar}>
            <Text style={styles.metaText}>
              Atualizado em: <Text style={styles.metaBold}>{LEGAL_DOCS_UPDATED_AT}</Text>
            </Text>
            <Text style={styles.metaText}>
              Controlador / DPO: <Text style={styles.metaBold}>{LEGAL_URLS.dpoEmail}</Text>
            </Text>
          </View>

          <View style={styles.heroActionsRow}>
            <TouchableOpacity
              testID="legal-contact-dpo-btn"
              style={styles.heroActionBtn}
              onPress={handleEmailDpo}
              accessibilityRole="button"
              accessibilityLabel={`Enviar e-mail para o Encarregado de Privacidade em ${LEGAL_URLS.dpoEmail}`}
            >
              <Ionicons name="mail-outline" size={14} color={colors.primary} />
              <Text style={styles.heroActionText}>Contatar DPO</Text>
            </TouchableOpacity>

            {showExternalLink && (
              <TouchableOpacity
                testID="legal-open-web-url-btn"
                style={styles.heroActionBtn}
                onPress={handleOpenExternal}
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${title} no navegador`}
              >
                <Ionicons name="open-outline" size={14} color={colors.primary} />
                <Text style={styles.heroActionText}>Versão Web</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Seções do Documento */}
        {sections.map((section) => (
          <View key={section.title} style={styles.sectionCard}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {section.title}
            </Text>
            {section.paragraphs.map((p, idx) => (
              <Text key={idx} style={styles.paragraph}>
                {p}
              </Text>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <View style={styles.bulletList}>
                {section.bullets.map((b, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{b}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))}

        {onBack && (
          <TouchableOpacity
            testID="legal-doc-back-btn"
            style={styles.backBtn}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar ao aplicativo"
          >
            <Ionicons name="arrow-back" size={16} color="#FFFFFF" />
            <Text style={styles.backBtnText}>Voltar ao Ordo Companion</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      flex: 1,
      backgroundColor: colors.background,
    },
    switchBar: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
    },
    switchBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      paddingHorizontal: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceElevated,
    },
    switchBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    switchBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    switchBtnTextActive: {
      color: colors.text,
      fontWeight: '800',
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 28,
      gap: 12,
      maxWidth: 780,
      width: '100%',
      alignSelf: 'center',
    },
    heroCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 10,
    },
    heroTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    heroBadge: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
    },
    heroSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    metaBar: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 8,
      padding: 10,
      gap: 4,
    },
    metaText: {
      fontSize: 11.5,
      color: colors.textSecondary,
    },
    metaBold: {
      color: colors.text,
      fontWeight: '700',
    },
    heroActionsRow: {
      flexDirection: 'row',
      gap: 8,
      flexWrap: 'wrap',
    },
    heroActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    heroActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    paragraph: {
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.textSecondary,
    },
    bulletList: {
      gap: 6,
      marginTop: 2,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    bulletDot: {
      fontSize: 14,
      lineHeight: 19,
      color: colors.primary,
      fontWeight: '900',
    },
    bulletText: {
      flex: 1,
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.textSecondary,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 12,
      marginTop: 4,
    },
    backBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
  });
}
