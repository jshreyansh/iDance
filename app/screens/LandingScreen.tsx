import { FC } from "react"
import { TextStyle, View, ViewStyle, ScrollView, TouchableOpacity, Platform, useWindowDimensions } from "react-native"
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'

import { Button } from "@/components/Button"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { useSafeAreaInsetsStyle } from "@/utils/useSafeAreaInsetsStyle"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"


const heroBefore = require("@assets/images/rnr-image-1.png")
const heroAfter = require("@assets/images/rnr-image-2.png")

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
        <View style={[themed($heroSection), isDesktop ? { flexDirection: 'row', alignItems: 'center', gap: 32 } : {}]}>
          <View style={[{ flex: isDesktop ? 1 : undefined, width: isDesktop ? '50%' : '100%' }]}>
            <Text
              testID="landing-heading"
              style={themed($heroHeading)}
              text="Turn your camera into an AI movement coach."
              preset="heading"
            />
            <Text 
              text="Fix your form, get a score, and share a 10-sec before/after that friends can beat."
              preset="subheading" 
              style={themed($heroSubheading)}
            />
            <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 12, marginTop: 8 }}>
              <TouchableOpacity style={themed($primaryCta)} onPress={goToSignUp}>
                <Text style={themed($primaryCtaText)}>Get the app</Text>
              </TouchableOpacity>
              <TouchableOpacity style={themed($secondaryCta)} onPress={goToLogin}>
                <Text style={themed($secondaryCtaText)}>Try a demo</Text>
              </TouchableOpacity>
            </View>

            {/* Trust strip */}
            <View style={themed($trustStrip)}>
              <Text style={themed($trustText)}>
                10,000+ challenges joined • 87 countries • 4.8★ early users
              </Text>
            </View>
          </View>

          <View style={[{ flex: isDesktop ? 1 : undefined, width: isDesktop ? '50%' : '100%', marginTop: isDesktop ? 0 : 16 }]}>
            <View style={{ backgroundColor: '#f0f0f0', aspectRatio: 16/9, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }}>
              <Text text="Hero Video Placeholder" style={{ color: '#666' }} />
            </View>
          </View>
        </View>


      </ScrollView>
    </Screen>
  )
}

const $scrollView: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $scrollContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingBottom: spacing.xl,
  paddingTop: spacing.xxxl,
})

const $heroSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: "center",
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
  paddingTop: spacing.xl,
  paddingBottom: spacing.xl,
})

const $heroHeading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.sm,
  textAlign: "left",
  color: colors.text,
})

const $heroSubheading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.md,
  textAlign: "left",
  color: colors.textDim,
})



// Header Styles
const $header: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: 'transparent',
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  zIndex: 100,
  paddingTop: spacing.lg,
  paddingBottom: spacing.md,
})

const $headerBlur: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
})

const $headerContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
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
})

const $headerButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  marginRight: spacing.sm,
})

const $headerButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: '500',
})

const $headerSignUpButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  minHeight: 44,
  justifyContent: 'center',
  alignItems: 'center',
})

const $headerSignUpButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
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
  marginTop: spacing.lg,
  padding: spacing.sm,
  borderRadius: 12,
  backgroundColor: colors.palette.neutral200,
  alignSelf: 'stretch',
})

const $trustText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'left',
})

 