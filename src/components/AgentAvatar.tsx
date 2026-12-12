import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { validateAvatarDataUri } from '../utils/agentAvatar';

export interface AgentAvatarProps {
  uri?: string | null;
  name?: string;
  size?: number;
  borderColor?: string;
  fallbackIcon?: string;
  testID?: string;
}

export const AgentAvatar: React.FC<AgentAvatarProps> = ({
  uri,
  name,
  size = 44,
  borderColor,
  fallbackIcon = 'person',
  testID,
}) => {
  const { colors } = useTheme();
  const isValid = Boolean(uri && validateAvatarDataUri(uri).valid);
  const radius = size / 2;
  const trimmedName = (name || '').trim();
  const initials = trimmedName
    ? trimmedName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('')
    : '';

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: borderColor || colors.primary,
          backgroundColor: colors.primarySoft,
        },
      ]}
      testID={testID}
    >
      {isValid && uri ? (
        <Image
          source={{ uri }}
          style={{
            width: size - 4,
            height: size - 4,
            borderRadius: radius,
          }}
          accessibilityLabel={trimmedName ? `Retrato de ${trimmedName}` : 'Retrato do agente'}
        />
      ) : initials ? (
        <Text
          style={[
            styles.initials,
            {
              color: borderColor || colors.primary,
              fontSize: Math.max(11, Math.round(size * 0.36)),
            },
          ]}
        >
          {initials}
        </Text>
      ) : (
        <Ionicons
          name={fallbackIcon as any}
          size={Math.round(size * 0.48)}
          color={borderColor || colors.primary}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
