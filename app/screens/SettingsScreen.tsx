import React, { useCallback, useState } from 'react'
import { View, TouchableOpacity, LayoutAnimation, useWindowDimensions, StyleSheet, Alert, Linking, ScrollView } from 'react-native'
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

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently deleted.',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            // Show confirmation message and logout
            Alert.alert(
              'Account Deletion Requested',
              'Your request is under review and will be processed within 24 hours. You will now be logged out.',
              [
                {
                  text: 'OK',
                  onPress: () => logout()
                }
              ]
            )
          }
        }
      ]
    )
  }, [logout])

  const handleBack = useCallback(() => {
    navigation.goBack()
  }, [navigation])

  const handleHelp = useCallback(() => {
    const subject = encodeURIComponent('Dance Buddy - Help & Support Request')
    const body = encodeURIComponent('Hi Dance Buddy Team,\n\nI need help with:\n\n\n\nBest regards')
    const email = 'ministryofdance101@gmail.com'
    const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`
    
    Linking.openURL(mailtoUrl).catch(err => {
      Alert.alert('Error', 'Unable to open email app. Please email us at ministryofdance101@gmail.com')
    })
  }, [])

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
      <ScrollView 
        style={[styles.content, {
          maxWidth: isDesktop ? 600 : undefined,
          alignSelf: isDesktop ? 'center' : undefined,
          width: isDesktop ? '100%' : undefined,
        }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        
        {/* Theme Section */}
        {/* <View style={styles.section}> */}
          {/* <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Appearance
          </Text> */}
          
          {/* Current Theme Display */}
          {/* <View style={[styles.settingCard, {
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
          </View> */}

          {/* Theme Toggle Button */}
          {/* <TouchableOpacity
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
          </TouchableOpacity> */}

          {/* Reset Theme Button */}
          {/* <TouchableOpacity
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
          </TouchableOpacity> */}
        {/* </View> */}

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Support
          </Text>
          
          {/* Help Button */}
          <TouchableOpacity
            onPress={handleHelp}
            style={[styles.settingCard, {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.separator,
            }]}
          >
            <MaterialIcons 
              name="help-outline" 
              size={24} 
              color={theme.colors.tint} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Help & Support
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textDim }]}>
                Email: ministryofdance101@gmail.com{'\n'}
                Phone: +91 8770026706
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
          
          {/* Edit Profile Button */}
          <TouchableOpacity
            onPress={() => (navigation as any).navigate('Profile')}
            style={[styles.settingCard, {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.separator,
            }]}
          >
            <MaterialIcons 
              name="edit" 
              size={24} 
              color={theme.colors.tint} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Edit Profile
              </Text>
              <Text style={[styles.settingSubtitle, { color: theme.colors.textDim }]}>
                Update your profile information
              </Text>
            </View>
            <MaterialIcons 
              name="chevron-right" 
              size={20} 
              color={theme.colors.textDim} 
            />
          </TouchableOpacity>
          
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

          {/* Delete Account Button */}
          <TouchableOpacity
            onPress={handleDeleteAccount}
            style={[styles.settingCard, styles.dangerButton, {
              backgroundColor: theme.colors.errorBackground,
              borderColor: theme.colors.error,
            }]}
          >
            <MaterialIcons 
              name="delete-forever" 
              size={24} 
              color={theme.colors.error} 
              style={styles.settingIcon}
            />
            <View style={styles.settingContent}>
              <Text style={[styles.settingTitle, { color: theme.colors.error }]}>
                Delete Account
              </Text>
              <Text style={[styles.settingSubtitle, { 
                color: theme.colors.error,
                opacity: 0.8,
              }]}>
                Permanently delete your account and data
              </Text>
            </View>
            <MaterialIcons 
              name="chevron-right" 
              size={20} 
              color={theme.colors.error} 
            />
          </TouchableOpacity>
        </View>

      </ScrollView>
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
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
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