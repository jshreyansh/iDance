import { FC, useEffect, useRef } from "react"
import { TextStyle, View, ViewStyle, ScrollView, TouchableOpacity, Platform, useWindowDimensions, Dimensions, Image, ImageStyle, Animated } from "react-native"
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { Video, ResizeMode } from 'expo-av'

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { HowItWorksSection } from "@/components/HowItWorksSection"
import { AdvancedMovementIntelligence } from "@/components/AdvancedMovementIntelligence"
import { PerfectForEveryMovementSection } from "@/components/PerfectForEveryMovementSection"
import { JoinMovementRevolutionSection } from "@/components/JoinMovementRevolutionSection"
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

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current
  const slideUpAnim = useRef(new Animated.Value(30)).current
  const scaleAnim = useRef(new Animated.Value(0.95)).current
  const imageFadeAnim = useRef(new Animated.Value(0)).current
  const imageScaleAnim = useRef(new Animated.Value(0.9)).current
  const logoFloatAnim = useRef(new Animated.Value(0)).current
  const headerFadeAnim = useRef(new Animated.Value(0)).current
  const trustPulseAnim = useRef(new Animated.Value(1)).current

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
        {/* <iframe 
          src='https://my.spline.design/dancingman-0MfIWVyyYikHH0ziU5OC7aqB/' 
          frameBorder='0' 
          width='100%' 
          height='100%'
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            border: 'none',
            zIndex: 1,
          }}
        /> */}
        
        {/* Commented out video backgrounds for reference */}
        
        <Video
          source={{ uri: BACKGROUND_VIDEO_URL }}
          style={themed($backgroundVideo)}
          resizeMode={ResizeMode.CONTAIN}
          shouldPlay
          isLooping
          isMuted
          shouldCorrectPitch={true}
        />
        
        <Video
          source={{ uri: OVERLAY_VIDEO_URL }}
          style={themed($overlayVideo)}
          resizeMode={ResizeMode.CONTAIN}
          shouldPlay
          isMuted
          shouldCorrectPitch={true}
        />
       
        
        <View style={themed($backgroundOverlay)} />
      </View>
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
              <Image 
                source={{ uri: logoUrl }}
                style={themed($logoImage)}
                resizeMode="contain"
              />
              
              
              <Text text="Dansync" preset="subheading" style={themed($logoText)} />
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
              <Image 
                source={{ uri: logoUrl }}
                style={themed($logoImage)}
                resizeMode="contain"
              />
              <Text text="Dansync" preset="heading" style={themed($logoText)} />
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
              <Animated.View style={{
                transform: [{ scale: scaleAnim }]
              }}>
                <TouchableOpacity 
                  style={themed($headerButton)}
                  onPress={goToSignUp}
                  activeOpacity={0.7}
                >
                  <Text text="Sign Up" style={themed($headerButtonText)} />
                </TouchableOpacity>
              </Animated.View>
              
            </View>
          </View>
        )}
      </Animated.View>

      <ScrollView 
        style={themed($scrollView)}
        contentContainerStyle={themed($scrollContent)}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section */}
        <View style={[
          themed($heroSection), 
          isDesktop ? { 
            flexDirection: 'row', 
            alignItems: 'center', 
            gap: 32,
            paddingHorizontal: 64 // Large padding for desktop
          } : {
            paddingHorizontal: 16, // Small padding for mobile
            // marginBottom: 16,
            // marginTop: 16,
          }
        ]}>
          <Animated.View style={[{ 
            flex: isDesktop ? 1 : undefined, 
            width: isDesktop ? '50%' : '100%',
            alignItems: isDesktop ? 'flex-start' : 'flex-start',
            justifyContent: 'center',
            opacity: fadeAnim,
            transform: [
              { translateY: slideUpAnim },
              { scale: scaleAnim }
            ]
          }]}>
            <Text
              testID="landing-heading"
              style={[
                themed($heroHeading),
                isDesktop ? { fontSize: 48, lineHeight: 56, textAlign: 'left' } : { textAlign: 'left' ,marginBottom: 20}
              ]}
              text="The World's First AI Dance Studio"
              preset="heading"
            />
            <Text 
              text="for dancers to create, explore styles, and master moves"
              preset="subheading" 
              style={[
                themed($heroSubheading),
                isDesktop ? { fontSize: 24, lineHeight: 32, textAlign: 'left' } : {fontSize: 24, textAlign: 'left' }
              ]}
            />
            <View style={{ 
              flexDirection: isDesktop ? 'row' : 'column', 
              gap: 12, 
              marginTop: isDesktop ? 24 : 16,
              alignItems: isDesktop ? 'flex-start' : 'flex-start',
              justifyContent: isDesktop ? 'flex-start' : 'flex-start',
              alignSelf: 'flex-start'
            }}>
              <Animated.View style={{
                transform: [{ scale: scaleAnim }]
              }}>
                <TouchableOpacity 
                  style={themed($primaryCta)} 
                  onPress={goToLogin}
                  activeOpacity={0.8}
                >
                  <Text style={themed($primaryCtaText)}>Log in</Text>
                </TouchableOpacity>
              </Animated.View>
              <Animated.View style={{
                transform: [{ scale: scaleAnim }]
              }}>
                {/* <TouchableOpacity 
                  style={themed($secondaryCta)} 
                  onPress={goToLogin}
                  activeOpacity={0.8}
                >
                  <Text style={themed($secondaryCtaText)}>Try a demo</Text>
                </TouchableOpacity> */}
              </Animated.View>
            </View>

            {/* Trust strip */}
            <Animated.View style={[
              themed($trustStrip),
              isDesktop ? { alignSelf: 'flex-start', maxWidth: '100%' } : { alignSelf: 'flex-start', maxWidth: '100%' },
              {
                transform: [{ scale: trustPulseAnim }]
              }
            ]}>
              <Text style={[
                themed($trustText),
                isDesktop ? { textAlign: 'left' } : { textAlign: 'left' }
              ]}>
                2,000+ Active Dancers • Curated Dance Library 
              </Text>
            </Animated.View>
          </Animated.View>

          {/* Desktop Video Demo Section */}
          {isDesktop && (
            <Animated.View style={[
              themed($videoSection),
              {
                opacity: imageFadeAnim,
                transform: [{ scale: imageScaleAnim }]
              }
            ]}>
              <View style={themed($youtubeVideoContainer)}>
                <iframe
                  width="100%"
                  height="100%"
                  src="https://www.youtube.com/embed/oyxYeYb-sQM"
                  title="Dansync Master the Art of Dance with AI"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  style={{ border: 0, borderRadius: 12 }}
                />
              </View>
            </Animated.View>
          )}
        </View>

        {/* Mobile Video Demo - appears after hero content */}
        {!isDesktop && (
          <Animated.View style={[
            themed($mobileVideoSection),
            {
              opacity: imageFadeAnim,
              transform: [{ scale: imageScaleAnim }]
            }
          ]}>
            <View style={themed($mobileYoutubeVideoContainer)}>
              <iframe
                width="100%"
                height="100%"
                src="https://www.youtube.com/embed/oyxYeYb-sQM"
                title="Dansync Master the Art of Dance with AI"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                style={{ border: 0, borderRadius: 12 }}
              />
            </View>
          </Animated.View>
        )}

        {/* Spacing between Hero and How It Works */}
        <View style={themed($sectionSpacing)} />
        <View style={themed($sectionSpacing)} />

        {/* How It Works Section */}
        <HowItWorksSection />

        {/* Spacing between How It Works and Advanced Movement Intelligence */}
        <View style={themed($sectionSpacing)} />
        <View style={themed($sectionSpacing)} />

        {/* Advanced Movement Intelligence Section */}
        <AdvancedMovementIntelligence />

        {/* Spacing between Advanced Movement Intelligence and Perfect for Every Movement */}
        <View style={themed($sectionSpacing)} />
        <View style={themed($sectionSpacing)} />

        {/* Perfect for Every Movement Section */}
        {/* <PerfectForEveryMovementSection /> */}

        {/* Spacing between Perfect for Every Movement and Join Movement Revolution */}
        <View style={themed($sectionSpacing)} />

        {/* Join Movement Revolution Section */}
        <JoinMovementRevolutionSection />

        {/* Spacing between Join Movement Revolution and Footer */}
        <View style={themed($sectionSpacing)} />

        {/* Footer */}
        <Footer />

      </ScrollView>
    </Screen>
  )
}

const $scrollView: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $scrollContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingBottom: spacing.xl,
  paddingTop: 120, // Fixed padding to account for header height
  minHeight: Dimensions.get('window').height, // Ensure full viewport height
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
  color: colors.text,
})

const $heroSubheading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.sm,
  textAlign: "left",
  color: colors.text,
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
  opacity: 0.2, // 30% opacity
})

const $backgroundOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: colors.background,
  opacity: 0.25,
})
const $header: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: 'transparent',
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  zIndex: 100,
  paddingTop: spacing.md,
  paddingBottom: spacing.sm,
  minHeight: 80,
})

const $headerBlur: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
})

const $headerContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingHorizontal: spacing.md,
  paddingTop: spacing.sm,
  minHeight: 60,
})

const $logoSection: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
})

const $logoImage: ThemedStyle<ImageStyle> = () => ({
  width: 36,
  height: 36,
  marginRight: 2,
})

const $logoText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  marginLeft: spacing.xxxs,
  color: colors.text,
  fontWeight: '600',
  fontSize: 24,
})

const $headerButtons: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
})

const $headerButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
})

const $headerButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: '500',
})

const $headerSignUpButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 6,
  minHeight: 36,
  justifyContent: 'center',
  alignItems: 'center',
})

const $headerSignUpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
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

 