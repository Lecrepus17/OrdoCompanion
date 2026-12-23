import React, { useMemo, useState } from 'react';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useTheme } from '../../theme';
import { useApp } from '../../context/AppContext';
import { ThemeSelectorModal } from '../../components/ThemeSelectorModal';
import { UserProfileModal } from '../../components/UserProfileModal';
import { CustomBottomTabBar } from '../../components/CustomBottomTabBar';
import { MoreTabsModal } from '../../components/MoreTabsModal';
import { resolveNavigationTabs } from '../../utils/tabNavigation';

export default function TabsLayout() {
  const { colors, visualStyle, visualStyleId, isDark } = useTheme();
  const { userProfile, syncStatus, syncAuthState, openManual } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const [themeModalVisible, setThemeModalVisible] = useState(false);
  const [userProfileModalVisible, setUserProfileModalVisible] = useState(false);
  const [userProfileTab, setUserProfileTab] = useState<'identidade' | 'nuvem' | 'navegacao' | 'suporte'>('identidade');
  const [moreModalVisible, setMoreModalVisible] = useState(false);

  const allAvailableRoutes = useMemo(
    () => ['index', 'characters', 'weapons', 'books', 'dice', 'favorites', 'master', 'table', 'oracle', 'support'],
    []
  );

  const resolvedTabs = useMemo(() => {
    return resolveNavigationTabs(allAvailableRoutes, userProfile?.navigationConfig);
  }, [allAvailableRoutes, userProfile?.navigationConfig]);

  const getSectionFromPathname = (path: string) => {
    if (path.includes('characters')) return 'characters';
    if (path.includes('weapons')) return 'weapons';
    if (path.includes('books')) return 'books';
    if (path.includes('dice')) return 'dice';
    if (path.includes('table')) return 'table';
    if (path.includes('favorites')) return 'favorites';
    if (path.includes('master')) return 'master';
    if (path.includes('oracle')) return 'oracle';
    if (path.includes('support')) return 'support';
    return 'compendium';
  };

  // Extrai o nome da rota atual a partir do pathname
  const activeRouteName = useMemo(() => {
    const clean = pathname.replace(/^\/(\(tabs\)\/)?/, '').replace(/^\//, '');
    return clean || 'index';
  }, [pathname]);

  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && height < 500;
  const isNarrow = width < 400;

  const isDarkHeader = visualStyleId === 'arquivos_secretos' ? true : isDark;
  const headerTextColor = visualStyleId === 'arquivos_secretos' ? '#F4EDE0' : colors.text;
  const headerBorderColor =
    visualStyleId === 'arquivos_secretos'
      ? colors.primary
      : visualStyleId === 'dossie'
      ? visualStyle.surfaces.borderStrong
      : colors.border;

  const headerBtnStyle = (accentActive = false) => {
    const base = {
      paddingHorizontal: btnPaddingH,
      paddingVertical: btnPaddingV,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      minWidth: btnMinDim,
      minHeight: btnMinDim,
      borderWidth: 1,
    };

    if (visualStyleId === 'dossie') {
      return {
        ...base,
        borderRadius: 2,
        backgroundColor: accentActive ? colors.primarySoft : 'transparent',
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    if (visualStyleId === 'arquivos_secretos') {
      return {
        ...base,
        borderRadius: 0,
        backgroundColor: accentActive ? 'rgba(200, 30, 43, 0.22)' : 'rgba(255,255,255,0.04)',
        borderColor: accentActive ? colors.primary : '#4B3E35',
      };
    }

    if (visualStyleId === 'cris_glass') {
      return {
        ...base,
        borderRadius: 999,
        backgroundColor: accentActive
          ? colors.primarySoft
          : isDark
          ? 'rgba(255,255,255,0.07)'
          : 'rgba(15,23,42,0.06)',
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    if (visualStyleId === 'grimorio_oculto') {
      return {
        ...base,
        borderRadius: 6,
        backgroundColor: accentActive ? colors.primarySoft : 'transparent',
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    if (visualStyleId === 'foco_tatico') {
      return {
        ...base,
        borderRadius: 5,
        backgroundColor: accentActive ? colors.primarySoft : colors.surfaceElevated,
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    if (visualStyleId === 'neo_brutal') {
      return {
        ...base,
        borderRadius: 4,
        backgroundColor: accentActive ? colors.primarySoft : colors.surfaceElevated,
        borderColor: visualStyle.surfaces.borderStrong,
        borderWidth: 1.5,
      };
    }

    if (visualStyleId === 'crt_terminal') {
      return {
        ...base,
        borderRadius: 0,
        backgroundColor: accentActive ? colors.primarySoft : 'transparent',
        borderColor: accentActive ? colors.primary : colors.border,
        borderStyle: 'dashed' as const,
      };
    }

    if (visualStyleId === 'soft_craft' || visualStyleId === 'suico_industrial') {
      return {
        ...base,
        borderRadius: 999,
        backgroundColor: accentActive ? colors.primarySoft : colors.surfaceElevated,
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    if (visualStyleId === 'e_ink') {
      return {
        ...base,
        borderRadius: 2,
        backgroundColor: accentActive ? colors.primarySoft : 'transparent',
        borderColor: visualStyle.surfaces.borderStrong,
        borderWidth: 1.5,
      };
    }

    if (visualStyleId === 'hud_tatico' || visualStyleId === 'art_deco' || visualStyleId === 'caderno_campo') {
      return {
        ...base,
        borderRadius: visualStyle.radii.button,
        backgroundColor: accentActive ? colors.primarySoft : 'transparent',
        borderColor: accentActive ? colors.primary : colors.border,
      };
    }

    // classico
    return {
      ...base,
      borderRadius: 8,
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
    };
  };

  const btnPaddingH = isLandscape ? 5 : isNarrow ? 6 : 9;
  const btnPaddingV = isLandscape ? 3 : isNarrow ? 4 : 6;
  const btnMinDim = isLandscape ? 28 : isNarrow ? 30 : 34;
  const iconSize = isLandscape ? 14 : isNarrow ? 15 : 17;
  const containerGap = isLandscape ? 4 : isNarrow ? 4 : 6;
  const marginRight = isLandscape ? 6 : isNarrow ? 6 : 10;

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <CustomBottomTabBar
            {...props}
            pinnedTabs={resolvedTabs.pinnedTabs}
            overflowTabs={resolvedTabs.overflowTabs}
            onOpenMoreModal={() => setMoreModalVisible(true)}
          />
        )}
        screenOptions={{
          sceneStyle: {
            backgroundColor: colors.background,
          },
          headerStyle: {
            backgroundColor: visualStyle.surfaces.headerBg,
            height: isLandscape ? 40 : undefined,
            borderBottomWidth: visualStyleId === 'arquivos_secretos' ? 2 : 1,
            borderBottomColor: headerBorderColor,
            ...(visualStyleId === 'cris_glass' && visualStyle.surfaces.webBackdropBlur
              ? ({ backdropFilter: visualStyle.surfaces.webBackdropBlur } as any)
              : {}),
          },
          headerStatusBarHeight: isLandscape ? 0 : undefined,
          headerTintColor: headerTextColor,
          headerTitleStyle: {
            fontWeight: '800',
            fontFamily: visualStyle.fonts.display,
            fontSize: isLandscape ? 13 : isNarrow ? 14 : 15.5,
            letterSpacing: visualStyleId === 'dossie' || visualStyleId === 'arquivos_secretos' ? 0.6 : 0,
            color: headerTextColor,
          },
          headerTitleContainerStyle: {
            maxWidth: isNarrow ? '50%' : '65%',
            marginRight: isNarrow ? 4 : 8,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          headerLeft: () => null,
          headerRight: () => {
            const actionIconColor =
              visualStyleId === 'classico'
                ? colors.primary
                : visualStyleId === 'arquivos_secretos'
                ? '#D8C6A8'
                : isDarkHeader
                ? colors.textSecondary
                : colors.text;

            return (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: containerGap,
                  marginRight,
                }}
              >
                {/* Botão de Acesso Rápido ao G.L.I.T.C.H. (IA) — oculto quando já está na tela ou fixado na barra */}
                {activeRouteName !== 'oracle' && !resolvedTabs.pinnedTabs.includes('oracle') && (
                  <TouchableOpacity
                    onPress={() => router.navigate('/(tabs)/oracle' as any)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={headerBtnStyle(true)}
                    accessibilityLabel="G.L.I.T.C.H. - Inteligência Artificial"
                  >
                    <Ionicons
                      name="sparkles"
                      size={iconSize}
                      color={visualStyleId === 'arquivos_secretos' ? '#F4EDE0' : colors.primary}
                    />
                  </TouchableOpacity>
                )}

                {/* Botão de Manual / Guia da Tela Atual */}
                <TouchableOpacity
                  onPress={() => openManual(getSectionFromPathname(pathname))}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={headerBtnStyle(false)}
                  accessibilityLabel="Manual e Guia da Tela Atual"
                >
                  <Ionicons name="help-circle-outline" size={iconSize + 1} color={actionIconColor} />
                </TouchableOpacity>

                {/* Botão de Trocar Tema */}
                <TouchableOpacity
                  onPress={() => setThemeModalVisible(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={headerBtnStyle(false)}
                  accessibilityLabel="Trocar Tema"
                >
                  <Ionicons
                    name="color-palette"
                    size={iconSize}
                    color={visualStyleId === 'classico' ? colors.primary : actionIconColor}
                  />
                </TouchableOpacity>

                {/* Botão de Perfil / Informações Gerais */}
                <TouchableOpacity
                  onPress={() => {
                    setUserProfileTab('identidade');
                    setUserProfileModalVisible(true);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={headerBtnStyle(Boolean(userProfile?.playerName))}
                  accessibilityLabel="Informações do Jogador e Perfil"
                >
                  <Ionicons
                    name={userProfile?.playerName ? 'person' : 'person-outline'}
                    size={iconSize}
                    color={
                      userProfile?.playerName
                        ? visualStyleId === 'arquivos_secretos'
                          ? '#F4EDE0'
                          : colors.primary
                        : actionIconColor
                    }
                  />
                  {(userProfile?.cloudSyncEnabled || syncAuthState?.isAuthenticated) && (
                    <View
                      style={{
                        width: isLandscape ? 5 : 7,
                        height: isLandscape ? 5 : 7,
                        borderRadius: 4,
                        backgroundColor:
                          syncStatus === 'syncing'
                            ? '#3B82F6'
                            : syncStatus === 'error'
                            ? '#EF4444'
                            : '#10B981',
                        position: 'absolute',
                        top: 3,
                        right: 3,
                      }}
                    />
                  )}
                </TouchableOpacity>
              </View>
            );
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Compêndio',
            headerTitle: 'Guia Ordem Paranormal',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="search" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="characters"
          options={{
            title: 'Agentes',
            headerTitle: 'Fichas de Agentes',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="people" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="weapons"
          options={{
            title: 'Armaria',
            headerTitle: 'Armaria & Modificações',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="construct" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="books"
          options={{
            title: 'Livros',
            headerTitle: 'Acervo de Livros (11 PDFs)',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="library" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="dice"
          options={{
            title: 'Dados',
            headerTitle: 'Rolador Ordem Paranormal',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="dice" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Salvos',
            headerTitle: 'Salvos, Listas & Homebrew',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="bookmarks" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="master"
          options={{
            title: 'Mestre',
            headerTitle: 'Central do Mestre & Campanhas',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="skull" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="table"
          options={{
            title: 'Mesa',
            headerTitle: 'Mesa Virtual da Ordem',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="radio" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="oracle"
          options={{
            title: 'G.L.I.T.C.H.',
            headerTitle: 'G.L.I.T.C.H. Paranormal',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="sparkles" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="support"
          options={{
            title: 'Suporte',
            headerTitle: 'Suporte & Feedback',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="bug-outline" size={size} color={String(color)} />
            ),
          }}
        />
      </Tabs>

      {/* Modal Dinâmico de Outras Telas (Mais) */}
      <MoreTabsModal
        visible={moreModalVisible}
        onClose={() => setMoreModalVisible(false)}
        overflowTabs={resolvedTabs.overflowTabs}
        activeRouteName={activeRouteName}
        onSelectTab={(tabKey) => {
          router.navigate(tabKey === 'index' ? '/' : `/(tabs)/${tabKey}`);
        }}
        onOpenCustomize={() => {
          setUserProfileTab('navegacao');
          setUserProfileModalVisible(true);
        }}
      />

      <ThemeSelectorModal
        visible={themeModalVisible}
        onClose={() => setThemeModalVisible(false)}
      />

      <UserProfileModal
        visible={userProfileModalVisible}
        initialTab={userProfileTab}
        onClose={() => setUserProfileModalVisible(false)}
      />
    </>
  );
}
