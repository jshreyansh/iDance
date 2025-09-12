import { FC, useState, useEffect } from "react"
import { View, ViewStyle, ActivityIndicator, FlatList, RefreshControl, TextStyle, Alert, Platform, ToastAndroid, TouchableOpacity, ScrollView, useWindowDimensions } from "react-native"
import { Screen } from "@/components/Screen"
import { Header } from "@/components/Header"
import { Text } from "@/components/Text"
import { EmptyState } from "@/components/EmptyState"
import { ChallengeCard } from "@/components/ChallengeCard"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { Challenge } from "@/types/challenge.types"
import { DemoTabScreenProps } from "@/navigators/DemoNavigator"
import { challengeAPI } from "@/infra/api/endpoints/challenge.api"
import { getToken } from "@/infra/storage/tokenStorage"
import { useNavigation } from "@react-navigation/native"
import { Camera } from 'expo-camera'
import * as MediaLibrary from 'expo-media-library'



export const DemoCommunityScreen: FC<DemoTabScreenProps<"DemoCommunity">> = function DemoCommunityScreen(_props) {
  const { themed, theme } = useAppTheme()
  const navigation = useNavigation()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  const isLargeMobile = width >= 768 && width < 1024
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [allChallenges, setAllChallenges] = useState<Challenge[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [permissionsRequested, setPermissionsRequested] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string>("All")
  const [categories, setCategories] = useState<string[]>([])

  // Helper function to show toast/alert
  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT)
    } else {
      Alert.alert('Info', message)
    }
  }

  // Load challenges from API
  const loadChallenges = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const token = await getToken()
      if (!token) {
        setError('Please login to view challenges')
        setLoading(false)
        return
      }

      const response = await challengeAPI.getChallenges(token, 1, 10, true)
      
      // Extract unique categories from all challenges
      const allCategories = new Set<string>()
      response.challenges.forEach(challenge => {
        if (challenge.categories && Array.isArray(challenge.categories)) {
          challenge.categories.forEach(category => {
            allCategories.add(category)
          })
        }
      })
      
      const categoryList = Array.from(allCategories).sort()
      setCategories(categoryList)
      setAllChallenges(response.challenges)
      setChallenges(response.challenges) // Initially show all challenges
    } catch (err: any) {
      console.error('❌ Error loading challenges:', err)
      
      let errorMessage = 'Failed to load challenges'
      if (err.response) {
        const status = err.response.status
        if (status === 401) {
          errorMessage = 'Please login again'
        } else if (status >= 500) {
          errorMessage = 'Server error. Please try again later'
        } else {
          errorMessage = err.response.data?.message || errorMessage
        }
      } else if (err.request) {
        errorMessage = 'Network error. Please check your connection'
      }
      
      setError(errorMessage)
      showToast(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  // Request permissions and load challenges on component mount
  useEffect(() => {
    const requestPermissions = async () => {
      if (!permissionsRequested) {
        try {
          const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync()
          const { status: mediaStatus } = await MediaLibrary.requestPermissionsAsync()
          
          setPermissionsRequested(true)
        } catch (error) {
          setPermissionsRequested(true)
        }
      }
    }

    requestPermissions()
    loadChallenges()
  }, [permissionsRequested])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadChallenges()
    setRefreshing(false)
  }

  const handleChallengePress = (challenge: Challenge) => {
    // TODO: Navigate to challenge details or recording screen
  }

  const handleTryChallenge = (challenge: Challenge) => {
    // Navigate to challenge record screen
    ;(navigation as any).navigate('ChallengeRecord', { challenge })
  }

  const handleRecordChallenge = (challenge: Challenge) => {
    // Navigate to challenge recording screen
    ;(navigation as any).navigate('ChallengeRecording', { challenge })
  }

  // Filter challenges by selected category
  const filterChallengesByCategory = (category: string) => {
    if (category === "All") {
      setChallenges(allChallenges)
    } else {
      const filtered = allChallenges.filter(challenge => 
        challenge.categories && challenge.categories.includes(category)
      )
      setChallenges(filtered)
    }
    setSelectedCategory(category)
  }

  // Render category tab
  const renderCategoryTab = (category: string) => (
    <TouchableOpacity
      key={category}
      style={themed((theme) => selectedCategory === category ? $categoryTabActive(theme, isMobile) : $categoryTab(theme, isMobile))}
      onPress={() => filterChallengesByCategory(category)}
    >
      <Text 
        text={category} 
        style={themed((theme) => selectedCategory === category ? $categoryTabTextActive(theme, isMobile) : $categoryTabText(theme, isMobile))} 
      />
    </TouchableOpacity>
  )

  const renderChallengeItem = ({ item }: { item: Challenge }) => (
    <ChallengeCard 
      challenge={item} 
      onPress={handleChallengePress}
      onTryChallenge={handleTryChallenge}
    />
  )

  const renderEmptyState = () => (
    <EmptyState 
      preset="generic"
      heading="No Challenges Available"
      content="Check back later for new dance challenges!"
    />
  )

  if (loading) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]} contentContainerStyle={$container}>
        <Header title="Daily Challenges" />
        <View style={$centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text text="Loading challenges..." style={$loadingText} />
        </View>
      </Screen>
    )
  }

  if (error) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]} contentContainerStyle={$container}>
        <Header title="Daily Challenges" />
        <View style={$centerContainer}>
          <Text text={error} style={[{ color: theme.colors.error, textAlign: 'center' }]} />
          <TouchableOpacity 
            style={[{ marginTop: 16, padding: 12, backgroundColor: theme.colors.tint, borderRadius: 8 }]}
            onPress={loadChallenges}
          >
            <Text text="Retry" style={[{ color: theme.colors.palette.neutral100, textAlign: 'center', fontWeight: 'bold' }]} />
          </TouchableOpacity>
        </View>
      </Screen>
    )
  }

  return (
    <Screen 
      preset="fixed" 
      safeAreaEdges={["top"]} 
      contentContainerStyle={{
        flex: 1,
        backgroundColor: theme.colors.background,
      }}
    >
      <View style={{ flex: 1 }}>
        {/* Header Section - Fixed at top */}
        <View style={themed((theme) => $headerSection(theme, isMobile))}>
          <Text 
            style={themed((theme) => $mainTitle(theme, isMobile))}
          >
            Show Your Moves!
          </Text>
          <Text 
            style={themed((theme) => $mainSubtitle(theme, isMobile))}
          >
            Complete challenges to earn badges and climb the leaderboard
          </Text>
          
          {/* Category Tabs */}
          {categories.length > 0 && (
            <View style={themed($categoryTabsContainer)}>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={themed((theme) => $categoryTabsContent(theme, isMobile))}
              >
                {renderCategoryTab("All")}
                {categories.map(renderCategoryTab)}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Challenges List */}
        <FlatList
          data={challenges}
          renderItem={renderChallengeItem}
          keyExtractor={(item) => item._id}
          numColumns={isDesktop ? 3 : 1}
          contentContainerStyle={themed((theme) => $listContent(theme, isMobile, isDesktop))}
          showsVerticalScrollIndicator={true}
          bounces={true}
          overScrollMode="always"
          style={{ flex: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.tint}
            />
          }
          ListEmptyComponent={renderEmptyState}
        />
      </View>
    </Screen>
  )
}

const $container: ViewStyle = {
  flexGrow: 1,
}

const $centerContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  padding: 20,
}

const $loadingText: TextStyle = {
  marginTop: 16,
}

const $listContent = ({ spacing }: any, isMobile: boolean, isDesktop: boolean): ViewStyle => ({
  padding: isMobile ? 12 : isDesktop ? 24 : 16,
  paddingBottom: 32,
  alignItems: 'stretch', // Use full width instead of center
  gap: isDesktop ? 20 : 0, // Add gap between columns on desktop
})

// New header section styles (similar to DanceLibraryScreen)
const $headerSection = ({ spacing, colors }: any, isMobile: boolean): ViewStyle => ({
  paddingHorizontal: isMobile ? spacing.md : spacing.xl,
  paddingTop: isMobile ? spacing.md : spacing.lg,
  paddingBottom: isMobile ? spacing.sm : spacing.md,
  backgroundColor: colors.background,
})

const $mainTitle = ({ colors, spacing }: any, isMobile: boolean): TextStyle => ({
  fontSize: isMobile ? 24 : 32,
  fontWeight: 'bold',
  color: colors.text,
  marginBottom: spacing.xs,
})

const $mainSubtitle = ({ colors, spacing }: any, isMobile: boolean): TextStyle => ({
  fontSize: isMobile ? 14 : 16,
  color: colors.textDim,

})

// Legacy styles (keeping for compatibility)
const $headerContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $headerTitle: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.xs,
})

const $headerSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
})

// Category Tab Styles
const $categoryTab = ({ colors, spacing }: any, isMobile: boolean): ViewStyle => ({
  paddingHorizontal: isMobile ? spacing.sm : spacing.md,
  paddingVertical: isMobile ? spacing.xs : spacing.sm,
  marginRight: spacing.sm,
  borderRadius: isMobile ? 16 : 20,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.background,
  minWidth: isMobile ? 60 : 80,
  alignItems: 'center',
  justifyContent: 'center',
})

const $categoryTabActive = ({ colors, spacing }: any, isMobile: boolean): ViewStyle => ({
  paddingHorizontal: isMobile ? spacing.sm : spacing.md,
  paddingVertical: isMobile ? spacing.xs : spacing.sm,
  marginRight: spacing.sm,
  borderRadius: isMobile ? 16 : 20,
  borderWidth: 1,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
  minWidth: isMobile ? 60 : 80,
  alignItems: 'center',
  justifyContent: 'center',
})

const $categoryTabText = ({ colors }: any, isMobile: boolean): TextStyle => ({
  color: colors.text,
  fontSize: isMobile ? 12 : 14,
  fontWeight: '500',
  textAlign: 'center',
})

const $categoryTabTextActive = ({ colors }: any, isMobile: boolean): TextStyle => ({
  color: colors.palette.neutral100,
  fontSize: isMobile ? 12 : 14,
  fontWeight: '600',
  textAlign: 'center',
})

const $categoryTabsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.md,
  marginBottom: spacing.sm,
})

const $categoryTabsContent = ({ spacing }: any, isMobile: boolean): ViewStyle => ({
  paddingHorizontal: isMobile ? spacing.xs : spacing.sm,
  paddingVertical: spacing.xs,
})

const $columnWrapper: ViewStyle = {
  justifyContent: 'space-between',
  gap: 16,
  alignItems: 'flex-start',
}
