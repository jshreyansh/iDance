import { FC } from "react"
import { Image, ImageStyle, TextStyle, View, ViewStyle, ScrollView, Dimensions, TouchableOpacity, Platform } from "react-native"
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'

import { Button } from "@/components/Button"
import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { useAppTheme } from "@/theme/context"
import type { ThemedStyle } from "@/theme/types"
import { useSafeAreaInsetsStyle } from "@/utils/useSafeAreaInsetsStyle"
import type { AppStackScreenProps } from "@/navigators/AppNavigator"

const welcomeLogo = require("@assets/images/logo.png")
const welcomeFace = require("@assets/images/welcome-face.png")

interface LandingScreenProps extends AppStackScreenProps<"Landing"> {}

export const LandingScreen: FC<LandingScreenProps> = function LandingScreen(_props) {
  const { themed, theme } = useAppTheme()
  const { navigation } = _props
  const $bottomContainerInsets = useSafeAreaInsetsStyle(["bottom"])
  const screenHeight = Dimensions.get('window').height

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
                  <Text text="Sign Up" style={themed($headerSignUpButtonText)} />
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
                <Text text="Sign Up" style={themed($headerSignUpButtonText)} />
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
        <View style={themed($heroSection)}>
          <View style={themed($logoContainer)}>
            <MaterialIcons name="music-note" size={64} color={theme.colors.tint} />
          </View>
          <Text
            testID="landing-heading"
            style={themed($heroHeading)}
            text="Welcome to iDance"
            preset="heading"
          />
          <Text 
            text="Your personal dance journey starts here" 
            preset="subheading" 
            style={themed($heroSubheading)}
          />
          <Text 
            text="Learn, practice, and share your dance moves with a community of passionate dancers" 
            size="md"
            style={themed($heroDescription)}
          />
        </View>

        {/* Features Section */}
        <View style={themed($featuresSection)}>
          <Text text="Why Choose iDance?" preset="heading" style={themed($sectionTitle)} />
          
          <View style={themed($featuresGrid)}>
            <View style={themed($featureCard)}>
              <MaterialIcons name="videocam" size={32} color={theme.colors.tint} />
              <Text text="Record & Share" preset="subheading" style={themed($featureTitle)} />
              <Text text="Capture your dance moves and share them with the community" size="sm" style={themed($featureDescription)} />
            </View>

            <View style={themed($featureCard)}>
              <MaterialIcons name="school" size={32} color={theme.colors.tint} />
              <Text text="Learn & Improve" preset="subheading" style={themed($featureTitle)} />
              <Text text="Get feedback and tips to enhance your dance skills" size="sm" style={themed($featureDescription)} />
            </View>

            <View style={themed($featureCard)}>
              <MaterialIcons name="emoji-people" size={32} color={theme.colors.tint} />
              <Text text="Join Community" preset="subheading" style={themed($featureTitle)} />
              <Text text="Connect with dancers from around the world" size="sm" style={themed($featureDescription)} />
            </View>

            <View style={themed($featureCard)}>
              <MaterialIcons name="trending-up" size={32} color={theme.colors.tint} />
              <Text text="Track Progress" preset="subheading" style={themed($featureTitle)} />
              <Text text="Monitor your improvement with detailed analytics" size="sm" style={themed($featureDescription)} />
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
})

const $heroSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: "center",
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
  paddingTop: spacing.xxl,
  paddingBottom: spacing.xl,
})

const $logoContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
  padding: spacing.md,
  borderRadius: 50,
  backgroundColor: "rgba(0, 0, 0, 0.05)",
})

const $heroHeading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.sm,
  textAlign: "center",
  color: colors.text,
})

const $heroSubheading: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.md,
  textAlign: "center",
  color: colors.textDim,
})

const $heroDescription: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  textAlign: "center",
  color: colors.textDim,
  lineHeight: 24,
})

const $featuresSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
  paddingBottom: spacing.xl,
})

const $sectionTitle: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginBottom: spacing.lg,
  textAlign: "center",
  color: colors.text,
})

const $featuresGrid: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  justifyContent: "space-between",
})

const $featureCard: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  width: "48%",
  backgroundColor: colors.palette.neutral100,
  borderRadius: 16,
  padding: spacing.md,
  marginBottom: spacing.md,
  alignItems: "center",
  minHeight: 140,
  justifyContent: "center",
})

const $featureTitle: ThemedStyle<TextStyle> = ({ spacing, colors }) => ({
  marginTop: spacing.sm,
  marginBottom: spacing.xs,
  textAlign: "center",
  color: colors.text,
})

const $featureDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  textAlign: "center",
  color: colors.textDim,
  lineHeight: 18,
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

const $logoSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
})

const $logoText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  marginLeft: spacing.xs,
  color: colors.text,
  fontWeight: '600',
})

const $headerButtons: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
})

const $headerButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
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