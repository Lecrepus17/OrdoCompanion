import React from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LegalDocumentView } from '../components/LegalDocumentView';
import { useTheme } from '../theme';
import { LegalDocType } from '../data/legalDocs';

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleSwitchDoc = (next: LegalDocType) => {
    if (next === 'terms') {
      router.replace('/terms' as any);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom', 'left', 'right']}>
      <LegalDocumentView
        docType="privacy"
        onSwitchDoc={handleSwitchDoc}
        onBack={handleBack}
        showExternalLink={false}
      />
    </SafeAreaView>
  );
}
