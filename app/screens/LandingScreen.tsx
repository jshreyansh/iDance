import { FC, useEffect, useRef, useState } from "react"
import { TextStyle, View, ViewStyle, ScrollView, TouchableOpacity, Platform, useWindowDimensions, Dimensions, Image, ImageStyle, Animated } from "react-native"
import { BlurView } from 'expo-blur'
import { Video, ResizeMode } from 'expo-av'

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { HowItWorksSection } from "@/components/HowItWorksSection"
import { LearnFromVideoSection } from "@/components/LearnFromVideoSection"
import { Footer } from "@/components/Footer"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { useSafeAreaInsetsStyle } from "@/utils/useSafeAreaInsetsStyle"
import { useLogo } from "@/utils/useLogo"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"
import { trackPageView, trackButtonClick } from "@/services/analytics"

const BACKGROUND_VIDEO_URL = "https://idanceshreyansh.s3.ap-south-1.amazonaws.com/assetstemp/bg.mp4"
const OVERLAY_VIDEO_URL = "https://idanceshreyansh.s3.ap-south-1.amazonaws.com/assetstemp/overlaybg.mp4"

interface LandingScreenProps extends AppStackScreenProps<"Landing"> {}

export const LandingScreen: FC<LandingScreenProps> = function LandingScreen(_props) {
  const { themed, theme } = useAppTheme()
  const { navigation } = _props
  const $bottomContainerInsets = useSafeAreaInsetsStyle(["bottom"])
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const logoUrl = useLogo()

  // Redirect mobile users away from landing screen
  useEffect(() => {
    if (Platform.OS !== 'web') {
      navigation.replace('Login')
    }
  }, [navigation])

  // Spline loading state
  const [splineLoaded, setSplineLoaded] = useState(false)
  const splineFadeAnim = useRef(new Animated.Value(0)).current

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current
  const slideUpAnim = useRef(new Animated.Value(30)).current
  const scaleAnim = useRef(new Animated.Value(0.95)).current
  const imageFadeAnim = useRef(new Animated.Value(0)).current
  const imageScaleAnim = useRef(new Animated.Value(0.9)).current
  const logoFloatAnim = useRef(new Animated.Value(0)).current
  const headerFadeAnim = useRef(new Animated.Value(0)).current
  const trustPulseAnim = useRef(new Animated.Value(1)).current

  // Handle Spline iframe load
  const handleSplineLoad = () => {
    setSplineLoaded(true)
    Animated.timing(splineFadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start()
  }

    useEffect(() => {
    // Track page view for analytics
    trackPageView('Landing Page', '/')
    
    // Staggered entrance animations
    const animations = [
      // Header animations
      Animated.timing(headerFadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      // Logo floating animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(logoFloatAnim, {
            toValue: 1,
            duration: 3000,
            useNativeDriver: true,
          }),
          Animated.timing(logoFloatAnim, {
            toValue: 0,
            duration: 3000,
            useNativeDriver: true,
          }),
        ])
      ),
      // Trust strip pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(trustPulseAnim, {
            toValue: 1.05,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(trustPulseAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
        }),
        ])
      ),
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(slideUpAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(imageFadeAnim, {
          toValue: 1,
          duration: 1000,
          delay: 300,
          useNativeDriver: true,
        }),
        Animated.timing(imageScaleAnim, {
          toValue: 1,
          duration: 1000,
          delay: 300,
          useNativeDriver: true,
        }),
      ]),
    ]

    Animated.stagger(200, animations).start()
  }, [])

  function goToLogin() {
    trackButtonClick('Login Button', 'Landing Page')
    navigation.navigate("Login")
  }

  function goToSignUp() {
    trackButtonClick('Sign Up Button', 'Landing Page')
    navigation.navigate("SignUp")
  }

  return (
    <Screen preset="scroll" contentContainerStyle={{ flex: 1 }}>
      {/* Full-screen Spline embedding */}
      <View style={themed($backgroundLayer)} pointerEvents="none">
        {/* Spline 3D Design */}
        <Animated.View style={{
          width: '100%',
          height: '100%',
          opacity: splineFadeAnim
        }}>
          <iframe
            src='https://my.spline.design/dancingman-0MfIWVyyYikHH0ziU5OC7aqB/'
            width='100%'
            height='100%'
            loading='eager'
            onLoad={handleSplineLoad}
            style={{
              border: 'none',
              zIndex: 1,
            }}
          />
        </Animated.View>
      </View>

      {/* Desktop Top Banner */}
      {isDesktop && (
        <View style={themed($topBanner)}>
          <Text style={themed($topBannerText)}>
            Join the Early Creators Programme - Send details on our Whatspp or instagram
          </Text>
        </View>
      )}

      {/* Header */}
      <Animated.View style={[
        themed($header),
        { opacity: headerFadeAnim }
      ]}>
        {Platform.OS === 'ios' ? (
          <BlurView
            tint={theme.isDark ? "dark" : "light"}
            intensity={theme.isDark ? 20 : 30}
            style={themed($headerBlur)}
          >
                      <View style={themed($headerContent)}>
            <Animated.View style={[
              themed($logoSection),
              {
                transform: [{
                  translateY: logoFloatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -3],
                  })
                }]
              }
            ]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Image source={require('assets/images/logo.png')} style={{ width: 18, height: 28, borderRadius: 6 }} />
                <Text text="Dance Buddy" preset="subheading" style={themed($logoText)} />
              </View>
            </Animated.View>
              <View style={themed($headerButtons)}>
                <Animated.View style={{
                  transform: [{ scale: scaleAnim }]
                }}>
                  <TouchableOpacity
                    style={themed($headerButton)}
                    onPress={goToLogin}
                    activeOpacity={0.7}
                  >
                    <Text text="Log In" style={themed($headerButtonText)} />
                  </TouchableOpacity>
                </Animated.View>
                <Animated.View style={{
                  transform: [{ scale: scaleAnim }]
                }}>
                  <TouchableOpacity
                    style={themed($headerSignUpButton)}
                    onPress={goToLogin}
                    activeOpacity={0.8}
                  >
                    <Text text="Log in" style={themed($headerSignUpButtonText)} />
                  </TouchableOpacity>
                </Animated.View>
              </View>
            </View>
          </BlurView>
        ) : (
          <View style={themed($headerContent)}>
            <Animated.View style={[
              themed($logoSection),
              {
                transform: [{
                  translateY: logoFloatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -3],
                  })
                }]
              }
            ]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Image source={require('assets/images/logo.png')} style={{ width: 18, height: 28, borderRadius: 6 }} />
                <Text text="Dance Buddy" preset="heading" style={themed($logoText)} />
              </View>
            </Animated.View>
            <View style={themed($headerButtons)}>
              <Animated.View style={{
                transform: [{ scale: scaleAnim }]
               }}>
                <TouchableOpacity
                  style={themed($headerSignUpButton)}
                  onPress={goToLogin}
                  activeOpacity={0.8}
                >
                  <Text text="Log In" style={themed($headerSignUpButtonText)} />
                </TouchableOpacity>
              </Animated.View>
            </View>
          </View>
        )}
      </Animated.View>

      {/* Spacer under banner to avoid overlap */}
      {isDesktop && <View style={themed($topBannerSpacer)} />}

      <ScrollView
        style={themed($scrollView)}
        contentContainerStyle={themed($scrollContent)}
        showsVerticalScrollIndicator={false}
      >
        {/* Learn from Video Section */}
        <LearnFromVideoSection />

        {/* How It Works Section */}
        <HowItWorksSection />
      </ScrollView>

      {/* Footer */}
      <View style={themed($footerContainer)}>
        <Footer />
      </View>
    </Screen>
  )
}

const $scrollView: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $footerContainer: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
})

const $scrollContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingBottom: spacing.xl,
  minHeight: Dimensions.get('window').height, // Ensure full viewport height
})

// Top banner styles (desktop only)
const $topBanner: ThemedStyle<ViewStyle> = ({ colors }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  height: 26,
  backgroundColor: colors.tint,
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
})

const $topBannerText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: '600',
})

const $topBannerSpacer: ThemedStyle<ViewStyle> = () => ({
  height: 36,
})

const $heroSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: "center",
  justifyContent: "center",
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.lg,
  paddingBottom: spacing.md,
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
  minHeight: Dimensions.get('window').height * 0.6, // Shorter on mobile for video visibility
})

const $heroHeading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.xs,
  textAlign: "left",
  color: "#ffffff",
})

const $heroSubheading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.sm,
  textAlign: "left",
  color: "#D8D8D8",
})



// Header Styles
const $backgroundLayer: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 0,
  overflow: 'hidden',
})

const $backgroundVideo: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
})

const $overlayVideo: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  opacity: 1, // 30% opacity
})

const $backgroundOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: "#181818",
  opacity: 0.25,
})
const $header: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.background,
  zIndex: 100,
  paddingTop: Platform.OS === 'web' ? spacing.xl : spacing.sm,
  paddingBottom: Platform.OS === 'web' ? spacing.sm : spacing.xs,
  minHeight: Platform.OS === 'web' ? 80 : 60,
})

const $headerBlur: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
})

const $headerContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  paddingHorizontal: Platform.OS === 'web' ? spacing.lg : spacing.md,
  alignItems: 'flex-start',
  paddingTop: Platform.OS === 'web' ? spacing.sm : spacing.xs,
  minHeight: Platform.OS === 'web' ? 60 : 50,
})

const $logoSection: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'flex-start'
})

const $logoImage: ThemedStyle<ImageStyle> = () => ({
  width: Platform.OS === 'web' ? 36 : 32,
  height: Platform.OS === 'web' ? 36 : 32,
  marginRight: Platform.OS === 'web' ? 2 : 1,
})

const $logoText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  marginLeft: Platform.OS === 'web' ? spacing.xxxs : 0,
  color: "#ffffff",
  fontWeight: '600',
  fontSize: Platform.OS === 'web' ? 30 : 20,
})

const $headerButtons: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
})

const $headerButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: Platform.OS === 'web' ? spacing.sm : spacing.xs,
  paddingVertical: Platform.OS === 'web' ? spacing.xs : spacing.xxs,
})

const $headerButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: Platform.OS === 'web' ? 16 : 14,
  fontWeight: '500',
})

const $headerSignUpButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: Platform.OS === 'web' ? spacing.md : spacing.sm,
  paddingVertical: Platform.OS === 'web' ? spacing.xs : spacing.xxs,
  borderRadius: 6,
  minHeight: Platform.OS === 'web' ? 36 : 32,
  justifyContent: 'center',
  alignItems: 'center',
})

const $headerSignUpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: Platform.OS === 'web' ? 14 : 12,
  fontWeight: '600',
})

const $primaryCta: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  minHeight: 44,
  justifyContent: 'center',
  alignItems: 'center',
})

const $primaryCtaText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 20,
  fontWeight: '600',
})

const $secondaryCta: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.globalBackground,
  borderWidth: 1,
  borderColor: colors.separator,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  minHeight: 44,
  justifyContent: 'center',
  alignItems: 'center',
})

const $secondaryCtaText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: '600',
})

const $trustStrip: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginTop: spacing.md,
  padding: spacing.sm,
  borderRadius: 12,
  backgroundColor: colors.palette.neutral200,
  alignSelf: 'flex-start',
  maxWidth: '90%',
})

const $trustText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'left',
})

const $videoSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  width: '50%',
  alignItems: 'center',
  justifyContent: 'center',
  paddingLeft: spacing.lg,
})

const $mobileVideoSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.md,
  paddingBottom: spacing.lg,
  alignItems: 'center',
})

const $videoPlaceholder: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.palette.neutral800,
  aspectRatio: 16/9,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  maxWidth: 480,
  position: 'relative',
  overflow: 'hidden',
})

const $videoText: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  color: '#ffffff',
  fontSize: 18,
  fontWeight: '600',
  marginTop: spacing.sm,
  textAlign: 'center',
})

const $demoImage: ThemedStyle<ImageStyle> = () => ({
  width: '100%',
  height: 400,
  borderRadius: 12,
  maxWidth: 480,
})

const $youtubeVideoContainer: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
  height: 300,
  borderRadius: 12,
  maxWidth: 550,
  overflow: 'hidden',
  backgroundColor: '#000',
})

const $mobileDemoImage: ThemedStyle<ImageStyle> = () => ({
  width: '100%',
  height: 300,
  borderRadius: 12,
  maxWidth: 400,
})

const $mobileYoutubeVideoContainer: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
  height: 300,
  borderRadius: 12,
  maxWidth: 400,
  overflow: 'hidden',
  backgroundColor: '#000',
})

const $sectionSpacing: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  height: spacing.xxl,
})
