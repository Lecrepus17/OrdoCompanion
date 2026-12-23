import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme';
import { getTabMetadata } from '../types/compendium';

export interface CustomBottomTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string; params?: any }>;
  };
  navigation?: any;
  navigateToTab?: (routeKey: string) => void;
  emitter?: any;
  insets: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  pinnedTabs: string[];
  overflowTabs: string[];
  onOpenMoreModal: () => void;
  [key: string]: any;
}

export function isLandscapeViewport(width: number, height: number): boolean {
  return width > height && height < 500;
}

export function calculateBottomTabBarHeight(isLandscape: boolean, bottomInset = 0): number {
  return isLandscape ? 40 : 56 + bottomInset;
}

export const CustomBottomTabBar: React.FC<CustomBottomTabBarProps> = ({
  state,
  navigation,
  navigateToTab,
  insets,
  pinnedTabs,
  overflowTabs,
  onOpenMoreModal,
}) => {
  const { colors, visualStyle, visualStyleId } = useTheme();
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  // Detecta orientação paisagem em smartphones e telas com altura reduzida
  const isLandscape = isLandscapeViewport(width, height);

  const bottomInset = isLandscape ? 0 : Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 6);
  const tabHeight = calculateBottomTabBarHeight(isLandscape, bottomInset);

  const currentRoute = state.routes[state.index];
  const currentRouteName = currentRoute?.name;

  // Verifica se a tela atual está dentro do modal (overflow)
  const isOverflowActive = overflowTabs.includes(currentRouteName);

  const isArtDeco = visualStyleId === 'art_deco';
  const isNeoBrutal = visualStyleId === 'neo_brutal';
  const isCrt = visualStyleId === 'crt_terminal';
  const isEInk = visualStyleId === 'e_ink';
  const isFloatingGlass = visualStyle.flags.useFloatingTabBar;
  const isDossie = visualStyleId === 'dossie';
  const isArquivos = visualStyleId === 'arquivos_secretos';
  const isGrimorio = visualStyleId === 'grimorio_oculto';
  const isFoco = visualStyleId === 'foco_tatico';

  const inactiveColor = isArquivos ? '#8F8478' : colors.textMuted;
  const activeTextColor = isArquivos
    ? '#F4EDE0'
    : isDossie
    ? colors.text
    : colors.primary;
  const activeIconColor = colors.primary;

  const containerStyle: any = [
    styles.container,
    isFloatingGlass
      ? {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderColor: colors.border,
          borderWidth: 1,
          borderTopWidth: 1,
          borderRadius: isLandscape ? 16 : 22,
          marginHorizontal: isLandscape ? 8 : 12,
          marginBottom: isLandscape ? 2 : Math.max(insets.bottom, 6),
          height: isLandscape ? 40 : 58,
          paddingTop: 2,
          paddingBottom: 2,
          ...(Platform.OS === 'web' && visualStyle.surfaces.webBackdropBlur
            ? { backdropFilter: visualStyle.surfaces.webBackdropBlur }
            : {}),
        }
      : isDossie
      ? {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderTopColor: visualStyle.surfaces.borderStrong,
          borderTopWidth: 1.5,
          height: tabHeight,
          paddingTop: isLandscape ? 2 : 6,
          paddingBottom: bottomInset,
        }
      : isArquivos
      ? {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderTopColor: colors.primary,
          borderTopWidth: 2,
          height: tabHeight,
          paddingTop: isLandscape ? 2 : 6,
          paddingBottom: bottomInset,
        }
      : isNeoBrutal
      ? {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderTopColor: visualStyle.surfaces.borderStrong,
          borderTopWidth: 2,
          height: tabHeight,
          paddingTop: isLandscape ? 2 : 6,
          paddingBottom: bottomInset,
        }
      : isCrt || isEInk
      ? {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderTopColor: isEInk ? visualStyle.surfaces.borderStrong : colors.primary,
          borderTopWidth: 2,
          borderStyle: isCrt ? 'dashed' : 'solid',
          height: tabHeight,
          paddingTop: isLandscape ? 2 : 6,
          paddingBottom: bottomInset,
        }
      : {
          backgroundColor: visualStyle.surfaces.tabBarBg,
          borderTopColor: colors.border,
          height: tabHeight,
          paddingTop: isLandscape ? 2 : 6,
          paddingBottom: bottomInset,
        },
  ];

  const renderTabInner = (
    iconName: string,
    label: string,
    isFocused: boolean,
    overflowCount?: number
  ) => {
    const labelFontFamily =
      isDossie || isArquivos ? visualStyle.fonts.mono : undefined;

    return (
      <View
        style={[
          styles.tabInnerWrap,
          isFloatingGlass &&
            isFocused && {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: 14,
              paddingHorizontal: isLandscape ? 10 : 14,
              paddingVertical: isLandscape ? 2 : 3,
            },
        ]}
      >
        {isDossie && isFocused ? (
          <View
            style={[
              styles.dossieTopBar,
              { backgroundColor: colors.primary },
              isLandscape && { top: -4, width: 16, height: 2 },
            ]}
          />
        ) : null}

        <View style={[styles.iconContainer, isLandscape && { minHeight: 18 }]}>
          <Ionicons
            name={iconName as any}
            size={isLandscape ? 17 : 20}
            color={isFocused ? activeIconColor : inactiveColor}
          />
          {!isDossie && !isFloatingGlass && !isArquivos && !isGrimorio && isFocused && (
            <View
              style={[
                styles.focusedIndicator,
                { backgroundColor: colors.primary },
                isLandscape && { width: 10, height: 2, bottom: -2 },
                isFoco && { width: 20, height: 2 },
              ]}
            />
          )}
          {(isGrimorio || isArtDeco) && isFocused && (
            <View
              style={{
                position: 'absolute',
                bottom: isLandscape ? -4 : -5,
                width: 5,
                height: 5,
                backgroundColor: colors.primary,
                transform: [{ rotate: '45deg' }],
              }}
            />
          )}
          {typeof overflowCount === 'number' && !isFocused && (
            <View
              style={[
                styles.overflowCountBadge,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                  borderRadius: isArquivos ? 0 : 7,
                },
                isLandscape && { top: -2, right: -6, minWidth: 12, height: 12, borderRadius: isArquivos ? 0 : 6 },
              ]}
            >
              <Text
                style={[
                  styles.overflowCountText,
                  { color: isArquivos ? '#F4EDE0' : colors.primary },
                  isLandscape && { fontSize: 7.5 },
                ]}
              >
                {overflowCount}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={[
            styles.tabLabel,
            {
              color: isFocused ? activeTextColor : inactiveColor,
              fontWeight: isFocused ? '800' : '600',
              fontFamily: labelFontFamily,
              fontSize: isLandscape ? 8.5 : isArquivos ? 9 : isDossie ? 9.5 : 10.5,
              marginTop: isLandscape ? 1 : 2,
              letterSpacing: isArquivos ? 0.5 : 0,
              textTransform: isArquivos ? 'uppercase' : 'none',
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    );
  };

  return (
    <View style={isFloatingGlass ? styles.floatingOuter : undefined}>
      <View style={containerStyle}>
        {/* Abas Fixadas na Ordem Definida pelo Usuário */}
        {pinnedTabs.map((tabKey) => {
          const route = state.routes.find((r) => r.name === tabKey);
          const isFocused = currentRouteName === tabKey;
          const meta = getTabMetadata(tabKey);

          const handlePress = () => {
            if (isFocused) return;

            if (route && navigation?.emit) {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (event?.defaultPrevented) return;
            }

            if (route && typeof navigateToTab === 'function') {
              navigateToTab(route.key);
            } else if (navigation?.navigate) {
              navigation.navigate(tabKey);
            } else {
              router.navigate(tabKey === 'index' ? '/' : `/(tabs)/${tabKey}`);
            }
          };

          return (
            <TouchableOpacity
              key={tabKey}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={meta.label}
              testID={`tab-button-${tabKey}`}
              onPress={handlePress}
              style={[styles.tabButton, isLandscape && { paddingVertical: 0 }]}
              activeOpacity={0.7}
            >
              {renderTabInner(
                isFocused ? meta.icon : `${meta.icon}-outline`,
                meta.label,
                isFocused
              )}
            </TouchableOpacity>
          );
        })}

        {/* Botão Dinâmico "Mais" (exibido apenas quando houver abas excedentes) */}
        {overflowTabs.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={isOverflowActive ? { selected: true } : {}}
            accessibilityLabel="Outras Telas"
            testID="tab-button-more"
            onPress={onOpenMoreModal}
            style={[styles.tabButton, isLandscape && { paddingVertical: 0 }]}
            activeOpacity={0.7}
          >
            {renderTabInner(
              isOverflowActive ? 'apps' : 'apps-outline',
              'Mais',
              isOverflowActive,
              overflowTabs.length
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  floatingOuter: {
    backgroundColor: 'transparent',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  tabInnerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    maxWidth: '96%',
  },
  dossieTopBar: {
    position: 'absolute',
    top: -8,
    width: 24,
    height: 2.5,
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 22,
  },
  focusedIndicator: {
    position: 'absolute',
    bottom: -4,
    width: 14,
    height: 2.5,
    borderRadius: 1.5,
  },
  overflowCountBadge: {
    position: 'absolute',
    top: -3,
    right: -7,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  overflowCountText: {
    fontSize: 8.5,
    fontWeight: '900',
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 2,
    textAlign: 'center',
  },
});
