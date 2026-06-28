import { TextStyle, ViewStyle, ImageStyle, Platform, useWindowDimensions, TouchableOpacity, Image, Linking } from "react-native"
import { useState, useRef, useEffect } from "react"
import { BottomTabScreenProps, createBottomTabNavigator } from "@react-navigation/bottom-tabs"
import { CompositeScreenProps } from "@react-navigation/native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useNavigation, CommonActions } from "@react-navigation/native"
import { LinearGradient } from 'expo-linear-gradient'

import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { View } from 'react-native'
import { Icon } from "@/components/Icon"
import { Text } from "@/components/Text"
import { EpisodeProvider } from "@/context/EpisodeContext"
import { translate } from "@/i18n/translate"
import { DemoCommunityScreen } from "@/screens/DemoCommunityScreen"
import { DemoDebugScreen } from "@/screens/DemoDebugScreen"
import { DemoPodcastListScreen } from "@/screens/DemoPodcastListScreen"
import { DemoShowroomScreen } from "@/screens/DemoShowroomScreen/DemoShowroomScreen"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { RecordScreen } from "@/screens/RecordScreen"
import { FeedScreen } from '@/screens/FeedScreen'
import { VideoReelScreen } from '@/screens/VideoReelScreen'
import { ActivitiesScreen } from '@/screens/ActivitiesScreen'
import { DanceLibraryScreen } from '@/screens/DanceLibraryScreen'
import { DanceStyleDetailScreen } from '@/screens/DanceStyleDetailScreen'
import { MyPlanScreen } from '@/screens/MyPlanScreen'
import { DanceLibraryProScreen } from '@/screens/DanceLibraryProScreen'
import { useAuth } from "@/context/AuthContext"
import { DesktopNavigationProvider, useDesktopNavigation } from "@/context/DesktopNavigationContext"
import { useGuestAuth } from '@/hooks/useGuestAuth'
import { AddContentModal } from '@/components/AddContentModal'
import { useLogo } from "@/utils/useLogo"
import { NotificationBell } from "@/components/NotificationBell"
import { GuestSignupModal } from '@/components/GuestSignupModal'
import { Analytics } from '@/services/analytics'

import { AppStackParamList, AppStackScreenProps } from "./AppNavigator"

export type DemoTabParamList = {
  Home: undefined
  DemoCommunity: undefined
  DemoShowroom: { queryIndex?: string; itemIndex?: string }
  DemoDebug: undefined
  DemoPodcastList: undefined
  Record: undefined
  DanceLibrary: undefined
  Upload: undefined
  Classes: undefined
  MyPlan: undefined
}

/**
 * Helper for automatically generating navigation prop types for each route.
 *
 * More info: https://reactnavigation.org/docs/typescript/#organizing-types
 */
export type DemoTabScreenProps<T extends keyof DemoTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<DemoTabParamList, T>,
  AppStackScreenProps<keyof AppStackParamList>
>

const Tab = createBottomTabNavigator<DemoTabParamList>()
const CLASSES_EXPLORE_URL = "https://dance-studio-os.azurewebsites.net/explore"

// Wrapper components for desktop navigation
const HomeWrapper = () => <FeedScreen />
const RecordWrapper = () => <RecordScreen />
const DebugWrapper = () => <ActivitiesScreen />

// Basic wrappers for screens that need navigation props
const CommunityWrapper = () => <DemoCommunityScreen navigation={{} as any} route={{} as any} />
const PodcastWrapper = () => <DemoPodcastListScreen navigation={{} as any} route={{} as any} />

// Desktop navigation wrapper for My Plan
const MyPlanWrapper = () => {
  return <MyPlanScreen />
}

// Desktop navigation wrapper for Dance Library
const DanceLibraryWrapper = () => {
  const { currentScreen, navigate, goBack, navigationParams } = useDesktopNavigation()
  
  if (currentScreen === 'DanceStyleDetail') {
    return (
      <DanceStyleDetailScreen 
        navigation={{ navigate, goBack } as any} 
        route={{ params: navigationParams } as any} 
      />
    )
  }
  
  return <DanceLibraryScreen navigation={{ navigate } as any} route={{} as any} />
}

/**
 * This is the main navigator for the demo screens with a bottom tab bar.
 * Each tab is a stack navigator with its own set of screens.
 *
 * More info: https://reactnavigation.org/docs/bottom-tab-navigator/
 * @returns {JSX.Element} The rendered `DemoNavigator`.
 */
function DemoNavigatorContent() {
  const { bottom } = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const navigation = useNavigation()
  const { activeTab, setActiveTab } = useDesktopNavigation()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showGuestModal, setShowGuestModal] = useState(false)
  const [showAddContentModal, setShowAddContentModal] = useState(false)
  const tabNavigatorRef = useRef(null)
  const { user, logout } = useAuth()
  const { isGuest } = useGuestAuth()
  const logoUrl = useLogo()
  const {
    themed,
    theme: { colors, isDark },
  } = useAppTheme()

  // Force tab bar visibility when returning from full-page screens
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Force re-render of tab navigator to ensure tab bar is visible
      if (tabNavigatorRef.current) {
        // Small delay to ensure navigation state is settled
        setTimeout(() => {
          // Force a state update to trigger re-render by setting the current active tab
          setActiveTab(activeTab)
        }, 100)
      }
    })

    return unsubscribe
  }, [navigation, setActiveTab, activeTab])

  // Handle guest navigation restrictions
  const handleGuestNavigation = (e: any) => {
    if (isGuest) {
      e.preventDefault()
      setShowGuestModal(true)
    }
  }

  // Platform-specific tab bar background component
  const TabBarBackground = () => {
    if (Platform.OS === 'ios') {
      return (
        <BlurView
          tint={isDark ? "dark" : "light"}
          intensity={isDark ? 50 : 60}
          style={{
            flex: 1,
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
            overflow: 'hidden',
          }}
        />
      )
    } else {
      // Android - use themed background color
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: colors.background,
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
            overflow: 'hidden',
            opacity: 0.95,
          }}
        />
      )
    }
  }

  // Desktop Sidebar Navigation
  if (isDesktop) {
    return (
      <EpisodeProvider>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {/* Sidebar */}
          <View style={themed($sidebar)}>
            <View style={themed($sidebarHeader)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Image 
                  source={{ uri: logoUrl }}
                  style={themed($sidebarLogo)}
                  resizeMode="contain"
                />
                <Text style={themed($sidebarTitle)}>Dansync</Text>
              </View>
              {!isGuest && (
                <NotificationBell 
                  onPress={() => (navigation as any).navigate('NotificationList')}
                  size={22}
                  color={colors.text}
                />
              )}
            </View>
            
            <View style={themed($sidebarContent)}>
              <TouchableOpacity 
                style={[
                  themed($sidebarItem),
                  activeTab === 'Home' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('Home')}
              >
                <MaterialIcons 
                  name="home" 
                  color={activeTab === 'Home' ? colors.palette.neutral900 : colors.tintInactive} 
                  size={24} 
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'Home' && themed($sidebarItemTextActive)
                ]}>Home</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[
                  themed($sidebarItem),
                  activeTab === 'DanceLibrary' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('DanceLibrary')}
              >
                <MaterialIcons 
                  name="library-music" 
                  color={activeTab === 'DanceLibrary' ? colors.palette.neutral900 : colors.tintInactive} 
                  size={24} 
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'DanceLibrary' && themed($sidebarItemTextActive)
                ]}>Explore</Text>
              </TouchableOpacity>
              
              {/* <TouchableOpacity 
                style={[
                  themed($sidebarItem),
                  activeTab === 'DemoCommunity' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('DemoCommunity')}
              >
                <MaterialIcons 
                  name="emoji-people" 
                  color={activeTab === 'DemoCommunity' ? colors.tint : colors.tintInactive} 
                  size={24} 
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'DemoCommunity' && themed($sidebarItemTextActive)
                ]}>Challenge</Text>
              </TouchableOpacity> */}
              
              {/* <TouchableOpacity 
                style={[
                  themed($sidebarItem),
                  activeTab === 'Record' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('Record')}
              >
                <MaterialIcons 
                  name="psychology" 
                  color={activeTab === 'Record' ? colors.tint : colors.tintInactive} 
                  size={24} 
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'Record' && themed($sidebarItemTextActive)
                ]}>AI Coach</Text>
              </TouchableOpacity> */}
              
              {/* Learn - Commented out, now accessible via Add -> Link */}
              {/* <TouchableOpacity
                style={[
                  themed($sidebarItem),
                  activeTab === 'DemoPodcastList' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('DemoPodcastList')}
              >
                <MaterialIcons
                  name="build"
                  color={activeTab === 'DemoPodcastList' ? colors.palette.neutral900 : colors.tintInactive}
                  size={24}
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'DemoPodcastList' && themed($sidebarItemTextActive)
                ]}>Learn</Text>
              </TouchableOpacity> */}
              
              <TouchableOpacity
                style={[
                  themed($sidebarItem),
                  activeTab === 'MyPlan' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('MyPlan')}
              >
                <MaterialIcons
                  name="workspace-premium"
                  color={activeTab === 'MyPlan' ? colors.palette.neutral900 : colors.tintInactive}
                  size={24}
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'MyPlan' && themed($sidebarItemTextActive)
                ]}>Pro</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[
                  themed($sidebarItem),
                  activeTab === 'DemoDebug' && themed($sidebarItemActive)
                ]}
                onPress={() => setActiveTab('DemoDebug')}
              >
                <MaterialIcons 
                  name="person" 
                  color={activeTab === 'DemoDebug' ? colors.palette.neutral900 : colors.tintInactive} 
                  size={24} 
                />
                <Text style={[
                  themed($sidebarItemText),
                  activeTab === 'DemoDebug' && themed($sidebarItemTextActive)
                ]}>You</Text>
              </TouchableOpacity>
            </View>
            
            {/* User Profile Section at Bottom */}
            <View style={themed($userProfileSection)}>
              <LinearGradient
                colors={[colors.tint, colors.palette.neutral200]}
                style={themed($userProfileGradient)}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
              >
                <View style={themed($userProfileContent)}>
                  <View style={themed($userProfileInfo)}>
                    <Image 
                      source={{ 
                        uri: user?.picture || "https://via.placeholder.com/40x40?text=U" 
                      }}
                      style={themed($userProfileImage)}
                      resizeMode="cover"
                    />
                    <View style={themed($userProfileText)}>
                      <Text style={themed($userProfileName)}>
                        {user?.name || 'User'}
                      </Text>
                    </View>
                  </View>
                  {/* <TouchableOpacity 
                    style={themed($hamburgerButton)}
                    onPress={() => setShowUserMenu(!showUserMenu)}
                  >
                    <MaterialIcons 
                      name="more-vert" 
                      color={colors.text} 
                      size={24} 
                    />
                  </TouchableOpacity> */}
                </View>
                
                {/* User Menu Dropdown */}
                {showUserMenu && (
                  <View style={themed($userMenuDropdown)}>
                    <TouchableOpacity 
                      style={themed($userMenuItem)}
                      onPress={() => {
                        logout()
                        setShowUserMenu(false)
                      }}
                    >
                      <MaterialIcons 
                        name="logout" 
                        color={colors.text} 
                        size={20} 
                      />
                      <Text style={themed($userMenuItemText)}>Logout</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </LinearGradient>
            </View>
          </View>
          
          {/* Main Content Area */}
          <View style={themed($mainContent)}>
            {activeTab === 'Home' && <HomeWrapper />}
            {activeTab === 'DemoCommunity' && <CommunityWrapper />}
            {/* {activeTab === 'Record' && <RecordWrapper />} */}
            {activeTab === 'DemoPodcastList' && <PodcastWrapper />}
            {activeTab === 'DanceLibrary' && <DanceLibraryWrapper />}
            {activeTab === 'MyPlan' && <MyPlanWrapper />}
            {activeTab === 'DemoDebug' && <DebugWrapper />}
          </View>
        </View>
      </EpisodeProvider>
    )
  }

  // Mobile Bottom Tab Navigation
  const defaultTabBarStyles = [
    themed([$tabBar, { height: bottom + (Platform.OS === 'ios' ? 38 : 52) }]),
    {
      backgroundColor: 'transparent',
      borderTopWidth: 0.1,
      borderTopColor: colors.separator,
      shadowColor: colors.text,
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: -2 },
      elevation: 8, // Android shadow
      borderTopLeftRadius: 0,
      borderTopRightRadius: 0,
      overflow: 'hidden',
      display: 'flex',
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
    },
  ]

  return (
    <EpisodeProvider>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarShowLabel: false,
          tabBarStyle:
            route.name === 'MyPlan'
              ? [{ display: 'none' }]
              : defaultTabBarStyles,
          tabBarActiveTintColor: colors.palette.neutral900,
          tabBarInactiveTintColor: colors.tintInactive,
          tabBarLabelStyle: themed($tabBarLabel),
          tabBarItemStyle: themed($tabBarItem),
          tabBarBackground: TabBarBackground,
        })}
      >
        <Tab.Screen
          name="Home"
          component={FeedScreen}
          options={{
            tabBarLabel: 'Home',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name="home" color={focused ? colors.palette.neutral900 : colors.tintInactive} size={20} />
            ),
          }}
        />

        <Tab.Screen
          name="DanceLibrary"
          component={DanceLibraryProScreen}
          listeners={() => ({
            tabPress: handleGuestNavigation,
          })}
          options={{
            tabBarLabel: 'Library',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name="library-music" color={focused ? colors.palette.neutral900 : colors.tintInactive} size={20} />
            ),
          }}
        />

        {/* Center Upload Button */}
        <Tab.Screen
          name="Upload"
          component={View}
          listeners={() => ({
            tabPress: (e) => {
              e.preventDefault()
              if (isGuest) {
                setShowGuestModal(true)
              } else {
                setShowAddContentModal(true)
              }
            },
          })}
          options={{
            tabBarLabel: 'Add',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name="add" color={focused ? colors.palette.neutral900 : colors.tintInactive} size={25} />
            ),
          }}
        />

        {/* <Tab.Screen
          name="MyPlan"
          component={MyPlanScreen}
          listeners={() => ({
            tabPress: handleGuestNavigation,
          })}
          options={{
            tabBarLabel: 'Premium',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name={focused ? "workspace-premium" : "workspace-premium"} color={focused ? colors.palette.neutral900 : colors.tintInactive} size={20} />
            ),
          }}
        /> */}

        <Tab.Screen
          name="Classes"
          component={View}
          listeners={() => ({
            tabPress: (e) => {
              e.preventDefault()
              Linking.openURL(CLASSES_EXPLORE_URL).catch((error) => {
                console.warn("Failed to open classes URL:", error)
              })
            },
          })}
          options={{
            tabBarLabel: 'Classes',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name="school" color={focused ? colors.palette.neutral900 : colors.tintInactive} size={20} />
            ),
          }}
        />

        <Tab.Screen
          name="DemoDebug"
          component={ActivitiesScreen}
          listeners={() => ({
            tabPress: handleGuestNavigation,
          })}
          options={{
            tabBarLabel: 'You',
            tabBarIcon: ({ focused }) => (
              <MaterialIcons name={focused ? "person" : "person-outline"} color={focused ? colors.palette.neutral900 : colors.tintInactive} size={20} />
            ),
          }}
        />
      </Tab.Navigator>
      
      {/* Guest Signup Modal */}
      <GuestSignupModal
        visible={showGuestModal}
        onClose={() => setShowGuestModal(false)}
        message="Sign up or log in to access this feature!"
      />

      {/* Add Content Modal */}
      <AddContentModal
        visible={showAddContentModal}
        onClose={() => setShowAddContentModal(false)}
        onVideoPress={() => {
          ;(navigation as any).navigate('AdminPost')
        }}
        onLinkPress={() => {
          // Navigate to LearnFromLink screen (full screen, no bottom nav)
          ;(navigation as any).navigate('LearnFromLink')
        }}
        onAutoCutPress={() => {
          ;(navigation as any).navigate('AutoCut')
        }}
        onRhythmSensePress={() => {
          Analytics.rhythmSenseClick('demo_navigator')
          ;(navigation as any).navigate('RhythmSense')
        }}
        onAvatarDebugPress={() => {
          ;(navigation as any).navigate('Avatar3DDebug')
        }}
      />
    </EpisodeProvider>
  )
}

export function DemoNavigator() {
  return (
    <DesktopNavigationProvider>
      <DemoNavigatorContent />
    </DesktopNavigationProvider>
  )
}

const $tabBar: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: colors.transparent,
})

const $tabBarItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingTop: spacing.xxs,
})

const $tabBarItemHorizontal: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingTop: spacing.xxs,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
})

const $tabBarLabel: ThemedStyle<TextStyle> = ({ colors, typography }) => ({
  fontSize: 10,
  fontFamily: typography.primary.medium,
  lineHeight: 10,
  color: colors.text,
})

// Desktop Sidebar Styles
const $sidebar: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: 280,
  backgroundColor: colors.background,
  borderRightWidth: 1,
  borderRightColor: colors.separator,
  paddingTop: spacing.xl,
  paddingHorizontal: spacing.md,
})

const $sidebarHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: spacing.xl,
  paddingBottom: spacing.lg,
  borderBottomWidth: 1,
  borderBottomColor: 'rgba(255,255,255,0.1)',
})

const $sidebarLogo: ThemedStyle<ImageStyle> = () => ({
  width: 32,
  height: 32,
})

const $sidebarTitle: ThemedStyle<TextStyle> = ({ colors, typography, spacing }) => ({
  fontSize: 20,
  fontWeight: 'bold',
  color: colors.text,
  marginLeft: spacing.sm,
})

const $sidebarContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
})

const $sidebarItem: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.sm,
  borderRadius: 8,
  marginBottom: spacing.xs,
  backgroundColor: 'transparent',
})

const $sidebarItemText: ThemedStyle<TextStyle> = ({ colors, typography, spacing }) => ({
  fontSize: 16,
  fontWeight: '500',
  color: colors.text,
  marginLeft: spacing.md,
})

const $sidebarItemActive: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral900 + '20', // 20% opacity
  borderLeftWidth: 3,
  borderLeftColor: colors.palette.neutral900,
})

const $sidebarItemTextActive: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral900,
  fontWeight: '600',
})

const $mainContent: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  backgroundColor: colors.background,
})

// User Profile Section Styles
const $userProfileSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: 'auto',
  paddingTop: spacing.lg,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0, 0, 0, 0.1)',
})

const $userProfileGradient: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 12,
  padding: spacing.md,
})

const $userProfileContent: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
})

const $userProfileInfo: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  flex: 1,
})

const $userProfileImage: ThemedStyle<ImageStyle> = () => ({
  width: 40,
  height: 40,
  borderRadius: 20,
  marginRight: 12,
})

const $userProfileText: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $userProfileName: ThemedStyle<TextStyle> = ({ colors, typography }) => ({
  fontSize: 14,
  fontWeight: '600',
  color: colors.text,
})

const $hamburgerButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  padding: spacing.xs,
  borderRadius: 6,
  backgroundColor: colors.palette.neutral200,
  justifyContent: 'center',
  alignItems: 'center',
})

const $userMenuDropdown: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  position: 'absolute',
  top: '100%',
  right: 0,
  backgroundColor: colors.background,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.separator,
  shadowColor: colors.text,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
  zIndex: 1000,
  marginTop: spacing.xs,
})

const $userMenuItem: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  minWidth: 120,
})

const $userMenuItemText: ThemedStyle<TextStyle> = ({ colors, typography, spacing }) => ({
  fontSize: 14,
  fontWeight: '500',
  color: colors.text,
  marginLeft: spacing.sm,
})
