import React, { useState } from 'react'
import { View, ViewStyle, TextStyle, Dimensions, TouchableOpacity, TextInput, Image, ImageStyle, Linking, Platform } from 'react-native'
import { MaterialIcons, FontAwesome } from '@expo/vector-icons'

import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { useLogo } from '@/utils/useLogo'
import type { ThemedStyle } from '@/theme/types'

interface FooterLink {
  label: string
  onPress?: () => void
}

interface FooterSection {
  title: string
  links: FooterLink[]
}

interface FooterProps {
  style?: ViewStyle
}

const platformLinks: FooterLink[] = [
  { label: "Features" },
  { label: "How It Works" },
  { label: "Movement Library" },
  { label: "Challenges" },
  { label: "Community" },
]

const resourceLinks: FooterLink[] = [
  { label: "About Us" },
  { label: "Blog" },
  { label: "Help Center" },
  { 
    label: "Contact", 
    onPress: () => Linking.openURL("mailto:ministryofdance101@gmail.com")
  },
]

const socialLinks = [
  { 
    icon: "instagram", 
    iconSet: "FontAwesome",
    label: "Instagram",
    onPress: () => Linking.openURL("https://www.instagram.com/dancebuddy.ai/")
  },
  { 
    icon: "youtube", 
    iconSet: "FontAwesome",
    label: "YouTube",
    onPress: () => Linking.openURL("https://www.youtube.com/@dansyncai")
  },
  { 
    icon: "whatsapp", 
    iconSet: "FontAwesome",
    label: "WhatsApp",
    onPress: () => {
      const whatsappUrl = Platform.OS === 'web' 
        ? "https://wa.me/918770026706" 
        : "whatsapp://send?phone=918770026706"
      Linking.openURL(whatsappUrl)
    }
  },
]

export const Footer: React.FC<FooterProps> = ({ style }) => {
  const { themed, theme } = useAppTheme()
  const { width } = Dimensions.get('window')
  const isDesktop = width >= 1024
  const isTablet = width >= 768 && width < 1024
  const logoUrl = useLogo()
  
  const [email, setEmail] = useState('')

  const handleSubscribe = () => {
    // TODO: Implement newsletter subscription
    console.log('Subscribe:', email)
  }

  return (
    <View style={[themed($container), style]}>
      {/* Bottom Bar */}
      <View style={themed($bottomBar)}>
        <View style={[
          themed($bottomContent),
          isDesktop ? themed($bottomContentDesktop) : themed($bottomContentMobile)
        ]}>
          {/* Copyright and Social Icons */}
          <View style={[
            themed($copyrightSection),
            isDesktop && themed($copyrightSectionDesktop)
          ]}>
            <Text text="© 2025 Dance Buddy. All rights reserved." style={themed($copyrightText)} />
            
            {/* Social Media Icons */}
            <View style={themed($socialIcons)}>
              {socialLinks.map((social, index) => (
                <TouchableOpacity
                  key={index}
                  style={themed($socialButton)}
                  onPress={social.onPress}
                  activeOpacity={0.7}
                >
                  {social.iconSet === 'FontAwesome' ? (
                    <FontAwesome 
                      name={social.icon as any} 
                      size={20} 
                      color="#FFFFFF" 
                    />
                  ) : (
                    <MaterialIcons 
                      name={social.icon as any} 
                      size={20} 
                      color="#FFFFFF" 
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Policy Links - Desktop only */}
          {isDesktop && (
            <View style={[
              themed($policyLinks),
              themed($policyLinksDesktop)
            ]}>
              <TouchableOpacity style={themed($policyLink)}>
                <Text text="Privacy Policy" style={themed($policyLinkText)} />
              </TouchableOpacity>
              <TouchableOpacity style={themed($policyLink)}>
                <Text text="Terms of Service" style={themed($policyLinkText)} />
              </TouchableOpacity>
              <TouchableOpacity style={themed($policyLink)}>
                <Text text="Cookie Policy" style={themed($policyLinkText)} />
              </TouchableOpacity>
            </View>
          )}

          {/* Powered by AI - Desktop only */}
          {isDesktop && (
            <View style={themed($poweredBySection)}>
              <Text text="Powered by Rhythm and AI" style={themed($poweredByText)} />
              <View style={themed($statusDot)} />
            </View>
          )}
        </View>
      </View>
    </View>
  )
}

// Styles
const $container: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: colors.background,
  width: '100%',
})

const $mainContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.xl,
  gap: spacing.xl,
})

const $mainContentDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
})

const $mainContentMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 32,
})

// Company Section
const $companySection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  maxWidth: 300,
  gap: spacing.md,
  alignItems: 'flex-start',
})

const $logoSection: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
})

const $logoImage: ThemedStyle<ImageStyle> = () => ({
  width: 32,
  height: 32,
})

const $logoText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 24,
  fontWeight: 'bold',
})

const $companyDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 20,
  textAlign: 'left',
})

const $copyrightSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: spacing.sm,
})

const $copyrightSectionDesktop: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.md,
  flexWrap: 'wrap',
})

const $socialIcons: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.sm,
  alignItems: 'center',
})

const $socialButton: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 36,
  height: 36,
  borderRadius: 18,
  backgroundColor: colors.tint,
  justifyContent: 'center',
  alignItems: 'center',
})

// Links Section
const $linksSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.sm,
  minWidth: 120,
  alignItems: 'flex-start',
})

const $sectionTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: 'bold',
  marginBottom: 8,
})

const $linkItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.xs,
})

const $linkText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

// Newsletter Section
const $newsletterSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.sm,
  maxWidth: 300,
  alignItems: 'flex-start',
})

const $newsletterDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 20,
})

const $emailForm: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.sm,
  marginTop: spacing.xs,
})

const $emailInput: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  flex: 1,
  backgroundColor: colors.palette.neutral200,
  borderRadius: 8,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  color: colors.text,
  fontSize: 14,
  borderWidth: 1,
  borderColor: colors.border,
})

const $subscribeButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  borderRadius: 8,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  justifyContent: 'center',
  alignItems: 'center',
  minWidth: 100,
})

const $subscribeButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: '600',
})

const $disclaimerText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
  lineHeight: 16,
})

// Bottom Bar
const $bottomBar: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  borderTopWidth: 1,
  borderTopColor: colors.border,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.md,
})

const $bottomContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.md,
})

const $bottomContentDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
})

const $bottomContentMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
})

const $copyrightText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

const $policyLinks: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.md,
})

const $policyLinksDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  gap: 24,
})

const $policyLinksMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: 16,
})

const $policyLink: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.xs,
})

const $policyLinkText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

const $poweredBySection: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
})

const $poweredByText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

const $statusDot: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 8,
  height: 8,
  borderRadius: 4,
  backgroundColor: '#10B981',
})

const $contactItem: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
}) 