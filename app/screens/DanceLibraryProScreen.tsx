import React from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { Header } from '@/components/Header'
import { DanceStyleGrid } from '@/components/DanceLibrary/DanceStyleGrid'
import { danceStyles } from '@/data/danceStyles'
import { hipHopDetail } from '@/data/danceStyleDetails'
import { DanceStyle } from '@/types/danceLibrary.types'
import { useDesktopNavigation } from '@/context/DesktopNavigationContext'
import { useWindowDimensions } from 'react-native'
import { Alert, Linking, Platform } from 'react-native'

export const DanceLibraryProScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // Try to get desktop navigation, fallback to mobile navigation
  let desktopNavigation: any = null
  try {
    desktopNavigation = useDesktopNavigation()
  } catch (error) {
    // Not in desktop context, use mobile navigation
  }

  const openWhatsApp = () => {
    const message = "Hey Dance Buddy user here. Looking to get my personalized dance plan ?"
    const encodedMessage = encodeURIComponent(message)
    const whatsappUrl = Platform.OS === 'web' 
      ? `https://wa.me/14259519883?text=${encodedMessage}`
      : `whatsapp://send?phone=14259519883&text=${encodedMessage}`
    
    Linking.openURL(whatsappUrl).catch((err) => {
      console.error('Error opening WhatsApp:', err)
      Alert.alert(
        'WhatsApp not available',
        'Please install WhatsApp or contact us at +1 (425) 951-9883'
      )
    })
  }

  const openMessages = () => {
    const message = "Hey Dance Buddy user here. Looking to get my personalized dance plan ?"
    const encodedMessage = encodeURIComponent(message)
    const phoneNumber = '14259519883'
    
    const smsUrl = Platform.OS === 'ios'
      ? `sms:${phoneNumber}&body=${encodedMessage}`
      : `sms:${phoneNumber}?body=${encodedMessage}`
    
    Linking.openURL(smsUrl).catch((err) => {
      console.error('Error opening Messages:', err)
      Alert.alert(
        'Messages not available',
        'Please contact us at +1 (425) 951-9883'
      )
    })
  }

  const handleSubscriptionPayment = () => {
    Alert.alert(
      'Creator Subscription',
      'Subscribe for $5/month to unlock all dance styles and premium content.',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Subscribe',
          onPress: () => {
            Alert.alert(
              'Payment',
              'Payment integration coming soon. Please contact us on WhatsApp for now.',
              [
                {
                  text: 'OK',
                  onPress: openWhatsApp
                }
              ]
            )
          }
        }
      ]
    )
  }

  const handleDanceStylePress = (danceStyle: DanceStyle) => {
    // For now, only Hip Hop has detail page
    if (danceStyle.id === 'hip-hop') {
      if (isDesktop && desktopNavigation) {
        desktopNavigation.navigate('DanceStyleDetail', { danceStyle: hipHopDetail })
      } else {
        (navigation as any).navigate('DanceStyleDetail', { danceStyle: hipHopDetail })
      }
    } else {
      Alert.alert(
        danceStyle.name,
        `For premium users, pay $5 subscription, or contact us on WhatsApp or Messages to get a free subscription.`,
        [
          {
            text: 'Cancel',
            style: 'cancel'
          },
          {
            text: 'Pay Subscription $5',
            style: 'default',
            onPress: handleSubscriptionPayment,
          },
          {
            text: 'Contact on WhatsApp',
            style: 'default',
            onPress: openWhatsApp,
          },
          {
            text: 'Contact on Messages',
            style: 'default',
            onPress: openMessages,
          },
        ]
      )
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Header 
        title="Dance Library" 
        leftIcon="back" 
        onLeftPress={() => navigation.goBack()}
      />
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 20 }}>
        <DanceStyleGrid
          danceStyles={danceStyles}
          onDanceStylePress={handleDanceStylePress}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  )
}

