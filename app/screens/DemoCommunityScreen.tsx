import { FC, useState, useEffect } from "react"
import { View, ViewStyle, ActivityIndicator, FlatList, RefreshControl, TextStyle, Alert, Platform, ToastAndroid, TouchableOpacity, ScrollView } from "react-native"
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

      console.log('🔄 Loading challenges from API...')
      const response = await challengeAPI.getChallenges(token, 1, 10, true)
      console.log('✅ Challenges loaded:', response.challenges.length)
      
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
          console.log('🔐 Requesting camera and media permissions...')
          const { status: cameraStatus } = await Camera.requestCameraPermissionsAsync()
          const { status: mediaStatus } = await MediaLibrary.requestPermissionsAsync()
          
          console.log('📷 Camera permission:', cameraStatus)
          console.log('📁 Media permission:', mediaStatus)
          
          if (cameraStatus === 'granted' && mediaStatus === 'granted') {
            console.log('✅ All permissions granted')
          } else {
            console.log('⚠️ Some permissions denied')
          }
          
          setPermissionsRequested(true)
        } catch (error) {
          console.error('❌ Permission request error:', error)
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
    console.log('Challenge pressed:', challenge.title)
    // TODO: Navigate to challenge details or recording screen
  }



  const handleTryChallenge = (challenge: Challenge) => {
    console.log('Try challenge pressed:', challenge.title)
    // Navigate to challenge record screen
    ;(navigation as any).navigate('ChallengeRecord', { challenge })
  }

  const handleRecordChallenge = (challenge: Challenge) => {
    console.log('Record challenge pressed:', challenge.title)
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
      style={themed(selectedCategory === category ? $categoryTabActive : $categoryTab)}
      onPress={() => filterChallengesByCategory(category)}
    >
      <Text 
        text={category} 
        style={themed(selectedCategory === category ? $categoryTabTextActive : $categoryTabText)} 
      />
    </TouchableOpacity>
  )

  const renderChallengeItem = ({ item }: { item: Challenge }) => (
    <ChallengeCard 
      challenge={item} 
      onPress={handleChallengePress}
      onTryChallenge={handleTryChallenge}
      onRecordChallenge={handleRecordChallenge}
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
    <Screen preset="fixed" safeAreaEdges={["top"]} contentContainerStyle={$container}>
      
      <FlatList
        data={challenges}
        renderItem={renderChallengeItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={$listContent}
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
        ListHeaderComponent={
          <View style={themed($headerContent)}>
            <Text preset="heading" text="Show Your Moves!" style={themed($headerTitle)} />
            <Text text="Complete challenges to earn badges and climb the leaderboard" style={themed($headerSubtitle)} />
            
            {/* Category Tabs */}
            {categories.length > 0 && (
              <View style={themed($categoryTabsContainer)}>
                <ScrollView 
                  horizontal 
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={themed($categoryTabsContent)}
                >
                  {renderCategoryTab("All")}
                  {categories.map(renderCategoryTab)}
                </ScrollView>
              </View>
            )}
          </View>
        }
      />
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

const $listContent: ViewStyle = {
  padding: 16,
  paddingBottom: 32,
}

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
const $categoryTab: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  marginRight: spacing.sm,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.background,
})

const $categoryTabActive: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  marginRight: spacing.sm,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
})

const $categoryTabText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 14,
  fontWeight: '500',
})

const $categoryTabTextActive: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: '600',
})

const $categoryTabsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.md,
  marginBottom: spacing.sm,
})

const $categoryTabsContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.sm,
})
