import React, { useEffect, useState } from 'react'
import { View, ViewStyle, ActivityIndicator, Alert, TextStyle, TouchableOpacity, Modal, Platform, ScrollView, ToastAndroid, useWindowDimensions, Image } from 'react-native'
import { Screen } from '@/components/Screen'
import { Header } from '@/components/Header'
import { Text } from '@/components/Text'
import { TextField } from '@/components/TextField'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'
import { getToken } from '@/infra/storage/tokenStorage'
import { getUserInfo } from '@/infra/api/endpoints/auth.api'
import { updateUserProfile } from '@/infra/api/endpoints/user.api'
import { useNavigation } from '@react-navigation/native'

export const ProfileScreen = () => {
  const [userData, setUserData] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form fields
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [gender, setGender] = useState('')
  const [birthYear, setBirthYear] = useState<number | null>(null)
  const [city, setCity] = useState('')
  
  // Year picker state
  const [showYearPicker, setShowYearPicker] = useState(false)
  const [tempYear, setTempYear] = useState<number | null>(null)

  const { theme, themed } = useAppTheme()
  const navigation = useNavigation()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024

  // Toast helper function
  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT)
    } else {
      Alert.alert('Info', message)
    }
  }
  
  // Generate years array (from 1950 to current year)
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1949 }, (_, i) => currentYear - i)

  useEffect(() => {
    (async () => {
      setLoading(true)
      
      const token = await getToken()
      
      if (token) {
        try {
          const res = await getUserInfo(token)
          setUserData(res.data)
          
          // Pre-fill form fields with existing data
          const profile = res.data.profile || {}
          setUsername(profile.username || '')
          setDisplayName(profile.displayName || '')
          setBio(profile.bio || '')
          setGender(profile.gender || '')
          setBirthYear(profile.birthYear || null)
          setCity(profile.location?.city || '')
          
        } catch (err: any) {
          let errorMessage = 'Failed to load profile data'
          
          if (err.response?.status === 401) {
            errorMessage = 'Session expired. Please login again'
          } else if (err.response?.status >= 500) {
            errorMessage = 'Server error. Please try again later'
          } else if (err.request) {
            errorMessage = 'Network error. Please check your connection'
          }
          
          setError(errorMessage)
        }
      } else {
        setError('Please login again')
      }
      
      setLoading(false)
    })()
  }, [])

  if (loading) {
    return (
      <Screen preset="fixed" safeAreaEdges={[]} contentContainerStyle={$container}>
        <Header title="Edit Profile" leftIcon="back" onLeftPress={() => navigation.goBack()} />
        <View style={$centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text>Loading...</Text>
        </View>
      </Screen>
    )
  }

  if (error) {
    return (
      <Screen preset="fixed" safeAreaEdges={[]} contentContainerStyle={$container}>
        <Header title="Edit Profile" leftIcon="back" onLeftPress={() => navigation.goBack()} />
        <View style={$centerContainer}>
          <Text style={{ color: theme.colors.error }}>{error}</Text>
        </View>
      </Screen>
    )
  }

  if (!userData) {
    return (
      <Screen preset="fixed" safeAreaEdges={[]} contentContainerStyle={$container}>
        <Header title="Edit Profile" leftIcon="back" onLeftPress={() => navigation.goBack()} />
        <View style={$centerContainer}>
          <Text>No data available</Text>
        </View>
      </Screen>
    )
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const token = await getToken()
      if (!token) {
        showToast('Please login again')
        return
      }

      // Prepare the data for PATCH /user/profile API
      // Request body matches API specification exactly:
      const updateData = {
        username: username.trim(),
        displayName: displayName.trim(),
        avatarUrl: userData?.profile?.avatarUrl || '', // Keep existing avatar URL
        bio: bio.trim(),
        gender: gender.trim(),
        birthYear: birthYear,
        location: {
          city: city.trim(),
          country: userData?.profile?.location?.country || '', // Keep existing country
          geo: userData?.profile?.location?.geo || { // Keep existing geo coordinates
            type: 'Point',
            coordinates: [0.0, 0.0]
          }
        }
      }

      const response = await updateUserProfile(updateData, token)
      
      // Update local user data after successful save
      if (response.data) {
        setUserData(response.data)
        // Update form fields with returned data to ensure consistency
        const updatedProfile = response.data.profile || {}
        setUsername(updatedProfile.username || '')
        setDisplayName(updatedProfile.displayName || '')
        setBio(updatedProfile.bio || '')
        setGender(updatedProfile.gender || '')
        setBirthYear(updatedProfile.birthYear || null)
        setCity(updatedProfile.location?.city || '')
      }
      
      showToast('Profile updated successfully! ✅')
      
      // Redirect back to Activities screen after successful save
      setTimeout(() => {
        navigation.goBack()
      }, 800) // Brief delay to let user see the success message
      
    } catch (err: any) {
      // Handle specific API errors
      let errorMessage = 'Failed to update profile'
      
      if (err.response) {
        // API returned an error response
        const status = err.response.status
        const data = err.response.data
        
        if (status === 400) {
          errorMessage = data.detail || data.message || 'Invalid profile data'
        } else if (status === 401) {
          errorMessage = 'Please login again'
        } else if (status === 422) {
          // Validation errors
          if (data.detail && Array.isArray(data.detail)) {
            errorMessage = data.detail.map((e: any) => e.msg).join(', ')
          } else {
            errorMessage = data.detail || 'Validation failed'
          }
        } else if (status >= 500) {
          errorMessage = 'Server error. Please try again later'
        } else {
          errorMessage = data.detail || data.message || `Error ${status}`
        }
      } else if (err.request) {
        // Network error
        errorMessage = 'Network error. Please check your connection'
      } else {
        // Other error
        errorMessage = err.message || 'Unknown error occurred'
      }
      
      showToast(`Error: ${errorMessage}`)
      
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen preset="scroll" safeAreaEdges={[]} contentContainerStyle={$container}>
      <Header 
        title="Edit Profile" 
        leftIcon="back" 
        onLeftPress={() => navigation.goBack()}
        rightText={saving ? "Saving..." : "Save"}
        onRightPress={handleSave}
      />
      
      <View style={isDesktop ? $desktopContainer : $mobileContainer}>
        <View style={isDesktop ? $desktopCard : $mobileContent}>
          {/* Profile Picture */}
          <View style={$profilePictureContainer}>
            <Image
              source={{
                uri: userData?.profile?.avatarUrl || userData?.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg'
              }}
              style={[
                $profilePicture,
                { borderColor: theme.colors.border }
              ]}
              resizeMode="cover"
            />
          </View>
          
          <View style={$formContainer}>
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>Username</Text>
              <TextField
                value={username}
                onChangeText={setUsername}
                placeholder="Enter username"
                style={isDesktop ? $desktopField : undefined}
              />
            </View>
            
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>Display Name</Text>
              <TextField
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter display name"
                style={isDesktop ? $desktopField : undefined}
              />
            </View>
            
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>Bio</Text>
              <TextField
                value={bio}
                onChangeText={setBio}
                placeholder="Tell us about yourself..."
                multiline
                style={isDesktop ? [$desktopField, $bioField] : $bioField}
              />
            </View>
            
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>Gender</Text>
              <TextField
                value={gender}
                onChangeText={setGender}
                placeholder="Enter gender"
                style={isDesktop ? $desktopField : undefined}
              />
            </View>
            
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>Birth Year</Text>
              <TouchableOpacity 
                style={isDesktop ? themed($desktopYearPickerButton) : themed($yearPickerButton)} 
                onPress={() => {
                  setTempYear(birthYear || currentYear - 25)
                  setShowYearPicker(true)
                }}
              >
                <Text style={themed($yearPickerText)}>
                  {birthYear || 'Select birth year'}
                </Text>
                <Text style={themed($yearPickerArrow)}>▼</Text>
              </TouchableOpacity>
            </View>
            
            <View style={$field}>
              <Text preset="bold" style={$fieldLabel}>City</Text>
              <TextField
                value={city}
                onChangeText={setCity}
                placeholder="Enter city"
                style={isDesktop ? $desktopField : undefined}
              />
            </View>
          </View>
        </View>
      </View>

      {/* Year Picker Modal */}
      <Modal
        visible={showYearPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowYearPicker(false)}
      >
        <View style={themed($modalOverlay)}>
          <View style={themed($modalContent)}>
            <View style={themed($modalHeader)}>
              <TouchableOpacity
                onPress={() => setShowYearPicker(false)}
                style={$modalButton}
              >
                <Text style={[{ color: theme.colors.tint }]}>Cancel</Text>
              </TouchableOpacity>
              
              <Text preset="bold" style={themed($modalTitle)}>Select Birth Year</Text>
              
              <TouchableOpacity
                onPress={() => {
                  setBirthYear(tempYear)
                  setShowYearPicker(false)
                }}
                style={$modalButton}
              >
                <Text style={[{ color: theme.colors.tint, fontWeight: 'bold' }]}>Done</Text>
              </TouchableOpacity>
            </View>

            <ScrollView 
              style={$pickerContainer} 
              showsVerticalScrollIndicator={false}
              contentContainerStyle={$scrollContent}
            >
              <View style={$iosPickerWrapper}>
                {years.map((year) => (
                  <TouchableOpacity
                    key={year}
                    style={[
                      $yearOption,
                      tempYear === year && themed($selectedYearOption)
                    ]}
                    onPress={() => setTempYear(year)}
                  >
                    <Text style={[
                      themed($yearOptionText),
                      tempYear === year && themed($selectedYearText)
                    ]}>
                      {year}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  )
}

const $container: ViewStyle = {
  flexGrow: 1,
  paddingBottom: 40,
}

const $centerContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  padding: 20,
}

// Desktop Layout
const $desktopContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: 40,
  paddingVertical: 20,
}

const $desktopCard: ViewStyle = {
  width: '100%',
  maxWidth: 600,
  backgroundColor: 'rgba(255, 255, 255, 0.03)',
  borderRadius: 24,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.08)',
  padding: 40,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.3,
  shadowRadius: 16,
  elevation: 8,
}

const $desktopTitle: TextStyle = {
  fontSize: 28,
  fontWeight: '900',
  marginBottom: 32,
  textAlign: 'center',
  letterSpacing: -0.5,
}

const $desktopField: ViewStyle = {
  height: 56,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0)',
  backgroundColor: 'rgba(255, 255, 255, 0)',
}

// Mobile Layout
const $mobileContainer: ViewStyle = {
  width: '100%',
}

const $mobileContent: ViewStyle = {
  padding: 20,
  paddingBottom: 40,
  width: '100%',
}

const $profilePictureContainer: ViewStyle = {
  alignItems: 'center',
  marginBottom: 24,
}

const $profilePicture: ViewStyle = {
  width: 120,
  height: 120,
  borderRadius: 60,
  borderWidth: 3,
}

const $mobileTitle: TextStyle = {
  marginBottom: 20,
}

// Common Styles
const $formContainer: ViewStyle = {
  gap: 20,
}

const $field: ViewStyle = {
  marginBottom: 16,
}

const $fieldLabel: TextStyle = {
  marginBottom: 8,
  fontSize: 16,
  fontWeight: '600',
}

const $bioField: ViewStyle = {
  minHeight: 80,
}

const $yearPickerButton: ThemedStyle<ViewStyle> = (theme) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  backgroundColor: theme.colors.palette.neutral200,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: theme.colors.border,
  paddingHorizontal: 16,
  paddingVertical: 12,
  minHeight: 48,
})

const $desktopYearPickerButton: ThemedStyle<ViewStyle> = (theme) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  backgroundColor: 'rgba(255, 255, 255, 0.02)',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.1)',
  paddingHorizontal: 20,
  paddingVertical: 16,
  minHeight: 56,
})

const $yearPickerText: ThemedStyle<TextStyle> = (theme) => ({
  fontSize: 16,
  color: theme.colors.text,
})

const $yearPickerArrow: ThemedStyle<TextStyle> = (theme) => ({
  fontSize: 12,
  opacity: 0.6,
  color: theme.colors.textDim,
})

const $modalOverlay: ThemedStyle<ViewStyle> = (theme) => ({
  flex: 1,
  backgroundColor: theme.isDark ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)',
  justifyContent: 'flex-end' as const,
})

const $modalContent: ThemedStyle<ViewStyle> = (theme) => ({
  backgroundColor: theme.colors.background,
  borderTopLeftRadius: 20,
  borderTopRightRadius: 20,
  maxHeight: '70%',
})

const $modalHeader: ThemedStyle<ViewStyle> = (theme) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingHorizontal: 20,
  paddingVertical: 16,
  borderBottomWidth: 1,
  borderBottomColor: theme.colors.separator,
})

const $modalTitle: ThemedStyle<TextStyle> = (theme) => ({
  fontSize: 18,
  color: theme.colors.text,
})

const $modalButton: ViewStyle = {
  padding: 8,
}

const $pickerContainer: ViewStyle = {
  maxHeight: 300,
}

const $scrollContent: ViewStyle = {
  paddingVertical: 10,
}

const $iosPickerWrapper: ViewStyle = {
  padding: 20,
}

const $androidPickerWrapper: ViewStyle = {
  padding: 20,
}

const $yearOption: ViewStyle = {
  paddingVertical: 12,
  paddingHorizontal: 16,
  borderRadius: 8,
  marginVertical: 2,
}

const $selectedYearOption: ThemedStyle<ViewStyle> = (theme) => ({
  backgroundColor: theme.colors.tint,
})

const $yearOptionText: ThemedStyle<TextStyle> = (theme) => ({
  fontSize: 18,
  textAlign: 'center' as const,
  color: theme.colors.text,
})

const $selectedYearText: ThemedStyle<TextStyle> = (theme) => ({
  color: theme.colors.palette.neutral100,
  fontWeight: 'bold' as const,
})
 