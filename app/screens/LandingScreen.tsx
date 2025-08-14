import { FC } from "react"
import { TextStyle, View, ViewStyle, ScrollView, TouchableOpacity, Platform, useWindowDimensions, Dimensions } from "react-native"
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { Video, ResizeMode } from 'expo-av'

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { useSafeAreaInsetsStyle } from "@/utils/useSafeAreaInsetsStyle"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"

const BACKGROUND_VIDEO_URL = "https://tanmay3188.s3.ap-south-1.amazonaws.com/new+(2).mp4"

interface LandingScreenProps extends AppStackScreenProps<"Landing"> {}

export const LandingScreen: FC<LandingScreenProps> = function LandingScreen(_props) {
  const { themed, theme } = useAppTheme()
  const { navigation } = _props
  const $bottomContainerInsets = useSafeAreaInsetsStyle(["bottom"])
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024

  function goToLogin() {
    navigation.navigate("Login")
  }

  function goToSignUp() {
    navigation.navigate("SignUp")
  }

  return (
    <Screen preset="scroll" contentContainerStyle={{ flex: 1 }}>
      {/* Full-screen background video (static while content scrolls) */}
      <View style={themed($backgroundLayer)} pointerEvents="none">
        <Video
          source={{ uri: BACKGROUND_VIDEO_URL }}
          style={themed($backgroundVideo)}
          resizeMode={ResizeMode.COVER}
          shouldPlay
          isLooping
          isMuted
        />
        <View style={themed($backgroundOverlay)} />
      </View>
      {/* Header */}
      <View style={themed($header)}>
        {Platform.OS === 'ios' ? (
          <BlurView
            tint={theme.isDark ? "dark" : "light"}
            intensity={theme.isDark ? 20 : 30}
            style={themed($headerBlur)}
          >
            <View style={themed($headerContent)}>
              <View style={themed($logoSection)}>
                <MaterialIcons name="music-note" size={24} color={theme.colors.tint} />
                <Text text="iDance" preset="subheading" style={themed($logoText)} />
              </View>
              <View style={themed($headerButtons)}>
                <TouchableOpacity 
                  style={themed($headerButton)}
                  onPress={goToLogin}
                >
                  <Text text="Sign In" style={themed($headerButtonText)} />
                </TouchableOpacity>
                <TouchableOpacity 
                  style={themed($headerSignUpButton)}
                  onPress={goToSignUp}
                >
                  <Text text="Get the app" style={themed($headerSignUpButtonText)} />
                </TouchableOpacity>
              </View>
            </View>
          </BlurView>
        ) : (
          <View style={themed($headerContent)}>
            <View style={themed($logoSection)}>
              <MaterialIcons name="music-note" size={24} color={theme.colors.tint} />
              <Text text="iDance" preset="subheading" style={themed($logoText)} />
            </View>
            <View style={themed($headerButtons)}>
              <TouchableOpacity 
                style={themed($headerButton)}
                onPress={goToLogin}
              >
                <Text text="Sign In" style={themed($headerButtonText)} />
              </TouchableOpacity>
              <TouchableOpacity 
                style={themed($headerSignUpButton)}
                onPress={goToSignUp}
              >
                <Text text="Get the app" style={themed($headerSignUpButtonText)} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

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
            paddingHorizontal: 16 // Small padding for mobile
          }
        ]}>
          <View style={[{ 
            flex: isDesktop ? 1 : undefined, 
            width: isDesktop ? '50%' : '100%',
            alignItems: isDesktop ? 'flex-start' : 'flex-start',
            justifyContent: 'center'
          }]}>
            <Text
              testID="landing-heading"
              style={[
                themed($heroHeading),
                isDesktop ? { fontSize: 48, lineHeight: 56, textAlign: 'left' } : { textAlign: 'left' }
              ]}
              text="Turn your camera into an AI movement coach."
              preset="heading"
            />
            <Text 
              text="Fix your form, get a score, and share a 10-sec before/after that friends can beat."
              preset="subheading" 
              style={[
                themed($heroSubheading),
                isDesktop ? { fontSize: 24, lineHeight: 32, textAlign: 'left' } : { textAlign: 'left' }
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
              <TouchableOpacity style={themed($primaryCta)} onPress={goToSignUp}>
                <Text style={themed($primaryCtaText)}>Get the app</Text>
              </TouchableOpacity>
              <TouchableOpacity style={themed($secondaryCta)} onPress={goToLogin}>
                <Text style={themed($secondaryCtaText)}>Try a demo</Text>
              </TouchableOpacity>
            </View>

            {/* Trust strip */}
            <View style={[
              themed($trustStrip),
              isDesktop ? { alignSelf: 'flex-start', maxWidth: '100%' } : { alignSelf: 'flex-start', maxWidth: '100%' }
            ]}>
              <Text style={[
                themed($trustText),
                isDesktop ? { textAlign: 'left' } : { textAlign: 'left' }
              ]}>
                10,000+ challenges joined • 87 countries • 4.8★ early users
              </Text>
            </View>
          </View>

          {/* Desktop Video Demo Section */}
          {isDesktop && (
            <View style={themed($videoSection)}>
              <View style={themed($videoPlaceholder)}>
                <MaterialIcons name="play-circle-filled" size={64} color="#ffffff" />
                <Text style={themed($videoText)}>Watch Demo</Text>
              </View>
            </View>
          )}
        </View>

        {/* Mobile Video Demo - appears after hero content */}
        {!isDesktop && (
          <View style={themed($mobileVideoSection)}>
            <View style={themed($videoPlaceholder)}>
              <MaterialIcons name="play-circle-filled" size={48} color="#ffffff" />
              <Text style={themed($videoText)}>Watch Demo</Text>
            </View>
          </View>
        )}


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
  color: colors.textDim,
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

const $logoText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  marginLeft: spacing.xs,
  color: colors.text,
  fontWeight: '600',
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
  fontSize: 16,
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

 