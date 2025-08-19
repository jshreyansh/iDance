import React, { useCallback } from 'react'
import { View, TouchableOpacity, LayoutAnimation, useWindowDimensions, StyleSheet } from 'react-native'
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
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024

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
    <View style={[styles.container, { 
      backgroundColor: theme.colors.background,
      paddingTop: insets.top 
    }]}>
      {/* Header */}
      <View style={[styles.header, {
        borderBottomColor: theme.colors.separator,
        maxWidth: isDesktop ? 600 : undefined,
        alignSelf: isDesktop ? 'center' : undefined,
        width: isDesktop ? '100%' : undefined,
      }]}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
        >
          <MaterialIcons 
            name="arrow-back" 
            size={24} 
            color={theme.colors.text} 
          />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Settings
        </Text>
      </View>

      {/* Settings Content */}
      <View style={[styles.content, {
        maxWidth: isDesktop ? 600 : undefined,
        alignSelf: isDesktop ? 'center' : undefined,
        width: isDesktop ? '100%' : undefined,
      }]}>
        
        {/* Theme Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Appearance
          </Text>
          
          {/* Current Theme Display */}
          <View style={[styles.settingCard, {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.separator,
          }]}>
            <MaterialIcons 
              name={themeContext === 'dark' ? 'dark-mode' : 'light-mode'} 
              size={24} 
              color={theme.colors.tint} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Current Theme
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textDim }]}>
                {themeContext === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
          </View>

          {/* Theme Toggle Button */}
          <TouchableOpacity
            onPress={toggleTheme}
            style={[styles.settingCard, styles.primaryButton, {
              backgroundColor: theme.colors.tint,
            }]}
          >
            <MaterialIcons 
              name="palette" 
              size={24} 
              color={theme.colors.background} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.background }]}>
                Switch to {themeContext === 'dark' ? 'Light' : 'Dark'} Mode
              </Text>
              <Text style={[styles.settingSubtitle, { 
                color: theme.colors.background,
                opacity: 0.8,
              }]}>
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
            style={[styles.settingCard, {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.separator,
            }]}
          >
            <MaterialIcons 
              name="settings-backup-restore" 
              size={24} 
              color={theme.colors.textDim} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Use System Theme
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textDim }]}>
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
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Account
          </Text>
          
          {/* Logout Button */}
          <TouchableOpacity
            onPress={handleLogout}
            style={[styles.settingCard, styles.dangerButton, {
              backgroundColor: theme.colors.errorBackground,
              borderColor: theme.colors.error,
            }]}
          >
            <MaterialIcons 
              name="logout" 
              size={24} 
              color={theme.colors.error} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.error }]}>
                Log Out
              </Text>
              <Text style={[styles.settingSubtitle, { 
                color: theme.colors.error,
                opacity: 0.8,
              }]}>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
    borderRadius: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  settingIcon: {
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  settingSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  primaryButton: {
    // Additional styles for primary buttons if needed
  },
  dangerButton: {
    // Additional styles for danger buttons if needed
  },
}) 