import React, { useCallback } from 'react'
import { View, TouchableOpacity, LayoutAnimation } from 'react-native'
import { Text } from '@/components/Text'
import { useAuth } from '@/context/AuthContext'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export const SettingsScreen = () => {
  const { logout } = useAuth()
  const { theme, setThemeContextOverride, themeContext } = useAppTheme()
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()

  // Theme toggling functionality
  const toggleTheme = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
    setThemeContextOverride(themeContext === 'dark' ? 'light' : 'dark')
  }, [themeContext, setThemeContextOverride])

  const resetTheme = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut)
    setThemeContextOverride(undefined)
  }, [setThemeContextOverride])

  const handleLogout = useCallback(() => {
    logout()
  }, [logout])

  const handleBack = useCallback(() => {
    navigation.goBack()
  }, [navigation])

  return (
    <View style={{ 
      flex: 1, 
      backgroundColor: theme.colors.background,
      paddingTop: insets.top 
    }}>
      {/* Header */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.separator,
      }}>
        <TouchableOpacity
          onPress={handleBack}
          style={{
            padding: 8,
            marginRight: 12,
            borderRadius: 20,
          }}
        >
          <MaterialIcons 
            name="arrow-back" 
            size={24} 
            color={theme.colors.text} 
          />
        </TouchableOpacity>
        <Text style={{
          fontSize: 20,
          fontWeight: 'bold',
          color: theme.colors.text,
          flex: 1,
        }}>
          Settings
        </Text>
      </View>

      {/* Settings Content */}
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 24 }}>
        
        {/* Theme Section */}
        <View style={{ marginBottom: 32 }}>
          <Text style={{
            fontSize: 16,
            fontWeight: 'bold',
            color: theme.colors.text,
            marginBottom: 16,
          }}>
            Appearance
          </Text>
          
          {/* Current Theme Display */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.colors.background,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.colors.separator,
            padding: 16,
            marginBottom: 12,
          }}>
            <MaterialIcons 
              name={themeContext === 'dark' ? 'dark-mode' : 'light-mode'} 
              size={24} 
              color={theme.colors.tint} 
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 16,
                fontWeight: '600',
                color: theme.colors.text,
              }}>
                Current Theme
              </Text>
              <Text style={{
                fontSize: 14,
                color: theme.colors.textDim,
                marginTop: 2,
              }}>
                {themeContext === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
          </View>

          {/* Theme Toggle Button */}
          <TouchableOpacity
            onPress={toggleTheme}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.colors.tint,
              borderRadius: 12,
              padding: 16,
              marginBottom: 12,
            }}
          >
            <MaterialIcons 
              name="palette" 
              size={24} 
              color={theme.colors.background} 
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 16,
                fontWeight: '600',
                color: theme.colors.background,
              }}>
                Switch to {themeContext === 'dark' ? 'Light' : 'Dark'} Mode
              </Text>
              <Text style={{
                fontSize: 14,
                color: theme.colors.background,
                opacity: 0.8,
                marginTop: 2,
              }}>
                Toggle between light and dark themes
              </Text>
            </View>
            <MaterialIcons 
              name="chevron-right" 
              size={20} 
              color={theme.colors.background} 
            />
          </TouchableOpacity>

          {/* Reset Theme Button */}
          <TouchableOpacity
            onPress={resetTheme}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.colors.background,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.colors.separator,
              padding: 16,
            }}
          >
            <MaterialIcons 
              name="settings-backup-restore" 
              size={24} 
              color={theme.colors.textDim} 
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 16,
                fontWeight: '600',
                color: theme.colors.text,
              }}>
                Use System Theme
              </Text>
              <Text style={{
                fontSize: 14,
                color: theme.colors.textDim,
                marginTop: 2,
              }}>
                Follow device appearance settings
              </Text>
            </View>
            <MaterialIcons 
              name="chevron-right" 
              size={20} 
              color={theme.colors.textDim} 
            />
          </TouchableOpacity>
        </View>

        {/* Account Section */}
        <View style={{ marginBottom: 32 }}>
          <Text style={{
            fontSize: 16,
            fontWeight: 'bold',
            color: theme.colors.text,
            marginBottom: 16,
          }}>
            Account
          </Text>
          
          {/* Logout Button */}
          <TouchableOpacity
            onPress={handleLogout}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.colors.errorBackground,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.colors.error,
              padding: 16,
            }}
          >
            <MaterialIcons 
              name="logout" 
              size={24} 
              color={theme.colors.error} 
              style={{ marginRight: 12 }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 16,
                fontWeight: '600',
                color: theme.colors.error,
              }}>
                Log Out
              </Text>
              <Text style={{
                fontSize: 14,
                color: theme.colors.error,
                opacity: 0.8,
                marginTop: 2,
              }}>
                Sign out of your account
              </Text>
            </View>
            <MaterialIcons 
              name="chevron-right" 
              size={20} 
              color={theme.colors.error} 
            />
          </TouchableOpacity>
        </View>

      </View>
    </View>
  )
} 