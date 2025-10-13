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
    onPress: () => Linking.openURL("https://www.instagram.com/dansync.ai/")
  },
  { 
    icon: "youtube-play", 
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
      {/* Main Footer Content */}
      <View style={[
        themed($mainContent),
        isDesktop ? themed($mainContentDesktop) : themed($mainContentMobile)
      ]}>
        {/* Company Section */}
        <View style={themed($companySection)}>
          <View style={themed($logoSection)}>
            <Image 
              source={{ uri: logoUrl }}
              style={themed($logoImage)}
              resizeMode="contain"
            />
            <Text text="Dance Buddy" style={themed($logoText)} />
          </View>
          
          <Text 
            text="Transform any device into your personal movement coach with AI-powered form analysis and real-time feedback."
            style={themed($companyDescription)}
          />
          
          {/* Social Media Icons */}
          <View style={themed($socialIcons)}>
            {socialLinks.map((social, index) => (
              <TouchableOpacity
                key={index}
                style={themed($socialButton)}
                onPress={social.onPress}
              >
                {social.iconSet === "FontAwesome" ? (
                  <FontAwesome name={social.icon as any} size={20} color="#ffffff" />
                ) : (
                  <MaterialIcons name={social.icon as any} size={20} color="#ffffff" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Platform Links */}
        <View style={themed($linksSection)}>
          <Text text="Platform" style={themed($sectionTitle)} />
          {platformLinks.map((link, index) => (
            <TouchableOpacity key={index} style={themed($linkItem)} onPress={link.onPress}>
              <Text text={link.label} style={themed($linkText)} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Resources Links */}
        <View style={themed($linksSection)}>
          <Text text="Resources" style={themed($sectionTitle)} />
          {resourceLinks.map((link, index) => (
            <TouchableOpacity key={index} style={themed($linkItem)} onPress={link.onPress}>
              <Text text={link.label} style={themed($linkText)} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Contact Section */}
        <View style={themed($linksSection)}>
          <Text text="Contact Us" style={themed($sectionTitle)} />
          <TouchableOpacity 
            style={themed($linkItem)} 
            onPress={() => Linking.openURL("tel:+918770026706")}
          >
            <View style={themed($contactItem)}>
              <MaterialIcons name="phone" size={16} color={theme.colors.textDim} />
              <Text text="+91 8770026706" style={themed($linkText)} />
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            style={themed($linkItem)} 
            onPress={() => Linking.openURL("mailto:ministryofdance101@gmail.com")}
          >
            <View style={themed($contactItem)}>
              <MaterialIcons name="email" size={16} color={theme.colors.textDim} />
              <Text text="ministryofdance101@gmail.com" style={themed($linkText)} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Newsletter Section */}
        <View style={themed($newsletterSection)}>
          <Text text="Stay Updated" style={themed($sectionTitle)} />
          <Text 
            text="Get the latest updates on new features and movement tips."
            style={themed($newsletterDescription)}
          />
          
          <View style={themed($emailForm)}>
            <TextInput
              style={themed($emailInput)}
              placeholder="Enter your email"
              placeholderTextColor={theme.colors.textDim}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TouchableOpacity style={themed($subscribeButton)} onPress={handleSubscribe}>
              <Text text="Subscribe" style={themed($subscribeButtonText)} />
            </TouchableOpacity>
          </View>
          
          <Text 
            text="By subscribing, you agree to receive updates from Dance Buddy. Unsubscribe anytime."
            style={themed($disclaimerText)}
          />
        </View>
      </View>

      {/* Bottom Bar */}
      <View style={themed($bottomBar)}>
        <View style={[
          themed($bottomContent),
          isDesktop ? themed($bottomContentDesktop) : themed($bottomContentMobile)
        ]}>
          {/* Copyright */}
          <Text text="© 2025 Dance Buddy. All rights reserved." style={themed($copyrightText)} />
          
          {/* Policy Links */}
          <View style={[
            themed($policyLinks),
            isDesktop ? themed($policyLinksDesktop) : themed($policyLinksMobile)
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
          
          {/* Powered by AI */}
          <View style={themed($poweredBySection)}>
            <Text text="Powered by Rhythm and Ai" style={themed($poweredByText)} />
            <View style={themed($statusDot)} />
          </View>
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

const $socialIcons: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  gap: 12,
})

const $socialButton: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 40,
  height: 40,
  borderRadius: 20,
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