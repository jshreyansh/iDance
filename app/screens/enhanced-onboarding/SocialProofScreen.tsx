import React, { useEffect } from 'react'
import { View, ViewStyle, ScrollView, FlatList, TextStyle, Platform, Linking, Alert } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  interpolate
} from 'react-native-reanimated'
import { MaterialIcons } from '@expo/vector-icons'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'

interface Testimonial {
  id: string
  text: string
  author: string
  date: string
  rating: number
}

const testimonials: Testimonial[] = [
  {
    id: '1',
    text: "Im beginner , this app helped lot. Was learning dance for the first time for a college event, I had the Video, but didn't had any idea how to learn it. It was a little tough to learn by yourself. I think here the platform helped a lot by giving such an amazing player and tools to get the steps and feedback on your takes you can take multiple Takes of any segment or the steps broken and get your feedback on it , helped learning by myself a lot.",
    author: "Aniket budholia",
    date: "Oct 22, 2024",
    rating: 5
  },
  {
    id: '2',
    text: "didn't think i'd get back into dancing tbh. but this app lowkey got me moving again. ai feedback actually makes sense lol not like random stuff. feels nice seeing lil improvement everyday.",
    author: "Ananya - Bengaluru",
    date: "Sept 15, 2024",
    rating: 5
  },
  {
    id: '3',
    text: "used to just watch yt choreos n give up halfway 😭 this one breaks it down so clean. i loop one part till i get it n it finally clicks. mad satisfying fr",
    author: "Mike - Seattle",
    date: "Sept 2, 2024",
    rating: 5
  },
  {
    id: '4',
    text: "ok this app actually boosted my confidence 💀 i was so awkward at first but now i record myself n dont cringe. ai caught my offbeat moments better than my friends ngl 😅",
    author: "Neha - Mumbai",
    date: "August 8, 2024",
    rating: 5
  }
]

export function SocialProofScreen({
  onNext,
  onSkip
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  
  // App Store IDs
  const APP_STORE_ID = '6752668955' // From https://apps.apple.com/in/app/dance-buddy-learn-any-dance/id6752668955
  const PLAY_STORE_PACKAGE_NAME = 'com.shreyansh.imove' // From app.json
  
  // Animation values
  const headerOpacity = useSharedValue(0)
  const statsOpacity = useSharedValue(0)
  const testimonialsOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)

  // Animated styles
  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{
      translateY: interpolate(headerOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const statsStyle = useAnimatedStyle(() => ({
    opacity: statsOpacity.value,
    transform: [{
      translateY: interpolate(statsOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const testimonialsStyle = useAnimatedStyle(() => ({
    opacity: testimonialsOpacity.value,
    transform: [{
      translateY: interpolate(testimonialsOpacity.value, [0, 1], [40, 0])
    }]
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{
      translateY: interpolate(buttonOpacity.value, [0, 1], [30, 0])
    }]
  }))

  const showRatingAlert = () => {
    Alert.alert(
      'Love Dance Buddy?',
      'Help others discover us by rating the app',
      [
        {
          text: 'Maybe Later',
          style: 'cancel',
        },
        {
          text: 'Rate Now',
          style: 'default',
          onPress: handleRateApp,
        },
      ]
    )
  }

  const handleRateApp = async () => {
    try {
      let url = ''
      
      if (Platform.OS === 'ios') {
        // iOS App Store - opens directly to review page
        // Using the exact App Store URL: https://apps.apple.com/in/app/dance-buddy-learn-any-dance/id6752668955
        url = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
      } else if (Platform.OS === 'android') {
        // Android Play Store - try app first, fallback to web
        const playStoreUrl = `market://details?id=${PLAY_STORE_PACKAGE_NAME}`
        try {
          const canOpen = await Linking.canOpenURL(playStoreUrl)
          if (canOpen) {
            Linking.openURL(playStoreUrl).catch(() => {
              // Fallback to web if app fails
              Linking.openURL(`https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_NAME}`)
            })
            return
          }
        } catch (linkError) {
          // Continue to web fallback
        }
        url = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_NAME}`
      } else {
        // Web fallback
        url = Platform.OS === 'ios'
          ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
          : `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_NAME}`
      }
      
      console.log('Opening App Store URL:', url)
      Linking.openURL(url).catch((error) => {
        console.error('Error opening app store:', error)
        // Fallback to the full URL without action parameter
        const fallbackUrl = Platform.OS === 'ios'
          ? `https://apps.apple.com/app/id${APP_STORE_ID}`
          : `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_NAME}`
        Linking.openURL(fallbackUrl).catch((fallbackError) => {
          Alert.alert(
            'Unable to open App Store',
            'Please search for "Dance Buddy" in your app store to rate us!'
          )
        })
      })
    } catch (error) {
      console.error('Error requesting review:', error)
      Alert.alert(
        'Unable to open App Store',
        'Please search for "Dance Buddy" in your app store to rate us!'
      )
    }
  }

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
      headerOpacity.value = withDelay(200, withSpring(1, { duration: 800 }))
      statsOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
      testimonialsOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
      buttonOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
    }
    
    animateIn()
    
    // Show rating alert after a short delay
    const timer = setTimeout(() => {
      showRatingAlert()
    }, 1000)
    
    return () => clearTimeout(timer)
  }, [headerOpacity, statsOpacity, testimonialsOpacity, buttonOpacity])

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, index) => (
      <MaterialIcons
        key={index}
        name={index < rating ? "star" : "star-border"}
        size={16}
        color="#FFD700"
        style={{ marginRight: 2 }}
      />
    ))
  }

  const renderTestimonial = ({ item }: { item: Testimonial }) => (
    <View style={[$testimonialCard, { backgroundColor: colors.palette.neutral100, borderColor: colors.border }]}>
      <View style={$testimonialHeader}>
        <View style={$starContainer}>
          {renderStars(item.rating)}
        </View>
        <Text style={[$testimonialAuthor, { color: colors.textDim }]}>
          {item.author} • {item.date}
        </Text>
      </View>
      <Text style={[$testimonialText, { color: colors.text }]}>
        "{item.text}"
      </Text>
    </View>
  )

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      <ScrollView 
        contentContainerStyle={$scrollContainer}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        {/* Header */}
        <Animated.View style={[headerStyle, $headerContainer]}>
          <Text 
            size="xl" 
            weight="bold" 
            style={[$title, { color: colors.text }]}
          >
            You're in good company
          </Text>
        </Animated.View>

        {/* Social Proof Stats */}
        <Animated.View style={[statsStyle, $statsContainer]}>
          {/* First Stat - Trust */}
          <View style={$statRow}>
            <View style={[$statIconContainer, { backgroundColor: '#4CAF50' + '20' }]}>
              <MaterialIcons name="check-circle" size={20} color="#4CAF50" />
            </View>
            <View style={$statContent}>
              <Text size="xl" weight="bold" style={[$statNumber, { color: colors.text }]}>
                11,000+
              </Text>
              <Text size="xs" style={[$statLabel, { color: colors.textDim }]}>
                dancers already trust Dance Buddy
              </Text>
            </View>
          </View>

          {/* Second Stat - Rating */}
          <View style={$statRow}>
            <View style={[$statIconContainer, { backgroundColor: '#FF6B6B' + '20' }]}>
              <MaterialIcons name="star" size={20} color="#FF6B6B" />
            </View>
            <View style={$statContent}>
              <Text size="xl" weight="bold" style={[$statNumber, { color: colors.text }]}>
                87%
              </Text>
              <Text size="xs" style={[$statLabel, { color: colors.textDim }]}>
                rate their experience as "Amazing"
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Testimonials */}
        <Animated.View style={[testimonialsStyle, $testimonialsContainer]}>
          <Text 
            size="lg" 
            weight="bold" 
            style={[$testimonialsTitle, { color: colors.text }]}
          >
            What our dancers say
          </Text>
          
          <FlatList
            data={testimonials}
            renderItem={renderTestimonial}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={$testimonialsList}
          />
        </Animated.View>
      </ScrollView>

      {/* Continue Button */}
      <Animated.View style={[buttonStyle, $bottomContainer]}>
        <View style={$buttonRow}>
          {onSkip && (
            <Button
              text="Skip"
              preset="default"
              onPress={onSkip}
              style={[
                $skipButton,
                {
                  borderColor: colors.border,
                  backgroundColor: 'transparent',
                }
              ]}
              textStyle={{
                color: colors.textDim,
                fontSize: 16,
                fontWeight: '600'
              }}
            />
          )}
          <Button
            text="Continue"
            preset="filled"
            onPress={onNext}
            style={[
              $continueButton,
              { 
                backgroundColor: colors.palette.neutral900,
                shadowColor: colors.palette.neutral900,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.3,
                shadowRadius: 12,
                elevation: 6,
                flex: 1,
              }
            ]}
            textStyle={{ 
              color: colors.palette.neutral100,
              fontSize: 16,
              fontWeight: 'bold'
            }}
          />
        </View>
      </Animated.View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  paddingHorizontal: 20,
  paddingVertical: 16,
}

const $scrollContainer: ViewStyle = {
  flexGrow: 1,
  paddingBottom: 120, // Space for button
}

const $headerContainer: ViewStyle = {
  alignItems: 'flex-start',
  marginBottom: 32,
  paddingHorizontal: 4,
}

const $title: TextStyle = {
  textAlign: 'left',
  lineHeight: 40,
  letterSpacing: -0.3,
}

const $statsContainer: ViewStyle = {
  alignItems: 'flex-start',
  marginBottom: 32,
  paddingHorizontal: 4,
}

const $statRow: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 16,
  width: '100%',
  justifyContent: 'flex-start',
}

const $statIconContainer: ViewStyle = {
  width: 40,
  height: 40,
  borderRadius: 20,
  alignItems: 'center',
  justifyContent: 'center',
}

const $statContent: ViewStyle = {
  flex: 1,
  marginLeft: 16,
}

const $statNumber: TextStyle = {
  textAlign: 'left',
  marginBottom: 4,
}

const $statLabel: TextStyle = {
  textAlign: 'left',
  lineHeight: 16,
}

const $testimonialsContainer: ViewStyle = {
  marginBottom: 32,
  paddingHorizontal: 4,
}

const $testimonialsTitle: TextStyle = {
  textAlign: 'left',
  marginBottom: 24,
}

const $testimonialsList: ViewStyle = {
  gap: 16,
}

const $testimonialCard: ViewStyle = {
  padding: 20,
  borderRadius: 16,
  borderWidth: 1,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 8,
  elevation: 4,
}

const $testimonialHeader: ViewStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 12,
}

const $starContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
}

const $testimonialAuthor: TextStyle = {
  fontSize: 12,
  fontWeight: '500',
}

const $testimonialText: TextStyle = {
  fontSize: 14,
  lineHeight: 20,
  fontStyle: 'italic',
}

const $bottomContainer: ViewStyle = {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  paddingHorizontal: 20,
  paddingTop: 16,
  paddingBottom: 24,
  borderTopWidth: 1,
  borderTopColor: 'rgba(0,0,0,0.08)',
  backgroundColor: 'transparent',
}

const $buttonRow: ViewStyle = {
  flexDirection: 'row',
  gap: 12,
  alignItems: 'center',
}

const $skipButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  borderWidth: 1,
  paddingHorizontal: 24,
}

const $continueButton: ViewStyle = {
  minHeight: 56,
  borderRadius: 16,
  flex: 1,
}
