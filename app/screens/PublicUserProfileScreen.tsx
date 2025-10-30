import React, { useEffect, useState } from 'react'
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, FlatList, Dimensions, Platform, Modal, Alert } from 'react-native'
import { useRoute, useNavigation } from '@react-navigation/native'
import { Screen } from '@/components/Screen'
import { Header } from '@/components/Header'
import { useAppTheme } from '@/theme/context'
import { getPublicProfile } from '@/infra/api/endpoints/user.api'
import { followUser, unfollowUser } from '@/infra/api/endpoints/follow.api'
import { getToken, getUserData } from '@/infra/storage/tokenStorage'
import { AutoImage } from '@/components/AutoImage'
import { Icon } from '@/components/Icon'
import { MaterialIcons } from '@expo/vector-icons'
import { VideoPlayer } from '@/components/VideoPlayer.native'
import { ResizeMode } from 'expo-av'
import { BlockUserModal } from '@/components/BlockUserModal'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
// 3 columns like ActivitiesScreen
const CARD_SPACING = 4
const GRID_PADDING = 10
const NUM_COLUMNS = 3
const CARD_WIDTH = (SCREEN_WIDTH - (GRID_PADDING * 2) - (CARD_SPACING * (NUM_COLUMNS - 1))) / NUM_COLUMNS

interface PublicUserProfileScreenProps {
  route: {
    params: {
      userId: string
    }
  }
}

interface PublicProfileData {
  profile: {
    id: string
    displayName: string | null
    avatarUrl: string | null
    username: string
    location: string | null
    bio: string | null
    isPublic: boolean
    createdAt: string
  }
  stats: {
    totalSessions: number
    totalChallenges: number
    totalBreakdowns: number
    totalKcal: number
    totalTimeMinutes: number
    level: number
    starsEarned: number
    currentStreakDays: number
    mostPlayedStyle: string
  }
  content: Array<{
    type: string
    id: string
    title: string
    subtitle: string
    timestamp: string
    previewImage: string
    videoUrl: string
    metadata: any
  }>
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
    contentSummary: {
      sessions: number
      breakdowns: number
      total: number
    }
  }
}

export const PublicUserProfileScreen: React.FC<PublicUserProfileScreenProps> = () => {
  const route = useRoute()
  const navigation = useNavigation()
  const { theme } = useAppTheme()
  const [profileData, setProfileData] = useState<PublicProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState(0) // 0: Sessions, 1: Breakdowns, 2: Submissions
  const [isFollowing, setIsFollowing] = useState<boolean>(false)
  const [isFollower, setIsFollower] = useState<boolean>(false)
  const [isOwnProfile, setIsOwnProfile] = useState<boolean>(false)
  const [followersCount, setFollowersCount] = useState<number>(0)
  const [followingCount, setFollowingCount] = useState<number>(0)
  
  // Web video modal states
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [modalVideoUrl, setModalVideoUrl] = useState<string | null>(null)
  const [modalVideoTitle, setModalVideoTitle] = useState<string>('')
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)

  // Actions modal states
  const [showActions, setShowActions] = useState(false)
  const [showBlockModal, setShowBlockModal] = useState(false)

  const { userId } = route.params as { userId: string }

  useEffect(() => {
    fetchPublicProfile()
    ;(async () => {
      try {
        const current = await getUserData()
        const currentId = current?.id || current?._id
        setIsOwnProfile(!!currentId && currentId === userId)
      } catch {}
    })()
  }, [userId])

  const fetchPublicProfile = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const token = await getToken()
      if (!token) {
        setError('Authentication required')
        return
      }

      const response = await getPublicProfile(userId, token)
      setProfileData(response.data)

      // Attempt to derive follow status + stats from the same response
      const d: any = response?.data || {}
      const status = d.followStatus || d.follow || {}
      const stats = d.followStats || d.follow || {}
      if (typeof status.isFollowing !== 'undefined') setIsFollowing(!!status.isFollowing)
      if (typeof status.isFollower !== 'undefined') setIsFollower(!!status.isFollower)
      if (typeof stats.followingCount === 'number') setFollowingCount(stats.followingCount)
      if (typeof stats.followersCount === 'number') setFollowersCount(stats.followersCount)
    } catch (err: any) {
      console.error('Error fetching public profile:', err)
      setError(err.response?.data?.message || err.message || 'Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const handleBackPress = () => {
    navigation.goBack()
  }

  const handleFollowPress = async () => {
    try {
      const token = await getToken()
      if (!token) return

      // If currently following -> ask to confirm unfollow
      if (isFollowing) {
        Alert.alert(
          'Unfollow user?',
          `Stop following ${profileData?.profile.displayName || profileData?.profile.username}?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Unfollow', 
              style: 'destructive', 
              onPress: async () => {
                try {
                  await unfollowUser(userId, token)
                  setIsFollowing(false)
                  // isFollower remains as is; optionally refresh
                } catch (e) {
                  // optionally show error
                }
              }
            },
          ]
        )
        return
      }

      // Not following -> follow
      await followUser(userId, token)
      setIsFollowing(true)
      // If they already followed us, keep isFollower true; otherwise unchanged
    } catch (e) {
      // optionally show error
    }
  }

  const handleMenuPress = () => {
    setShowActions(true)
  }

  // Filter content by type
  const sessions = profileData?.content.filter(item => item.type === 'session') || []
  const breakdowns = profileData?.content.filter(item => item.type === 'breakdown') || []

  // Calculate grade based on performance (placeholder logic)
  const calculateGrade = (metadata: any) => {
    // Placeholder logic - could be based on score, difficulty, etc.
    const score = metadata?.score || Math.random() * 100
    if (score >= 90) return 'S'
    if (score >= 80) return 'A'
    if (score >= 70) return 'B'
    return 'C'
  }

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'S': return '#FFD700' // Gold
      case 'A': return '#00FF00' // Green
      case 'B': return '#FFA500' // Orange
      default: return '#FF6B6B' // Red
    }
  }

  if (loading) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <Header
          title="Profile"
          leftIcon="back"
          onLeftPress={handleBackPress}
        />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text style={{ color: theme.colors.text, marginTop: 16 }}>Loading profile...</Text>
        </View>
      </Screen>
    )
  }

  if (error) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <Header
          title="Profile"
          leftIcon="back"
          onLeftPress={handleBackPress}
        />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <Text style={{ color: theme.colors.error, fontSize: 16, textAlign: 'center', marginBottom: 16 }}>
            {error}
          </Text>
          <Text 
            style={{ color: theme.colors.tint, fontSize: 16, textAlign: 'center' }}
            onPress={fetchPublicProfile}
          >
            Tap to retry
          </Text>
        </View>
      </Screen>
    )
  }

  if (!profileData) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <Header
          title="Profile"
          leftIcon="back"
          onLeftPress={handleBackPress}
        />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: theme.colors.text }}>No profile data available</Text>
        </View>
      </Screen>
    )
  }

  // Render content card component (3-column grid like ActivitiesScreen)
  const renderContentCard = ({ item, index }: { item: any; index: number }) => {
    const grade = calculateGrade(item.metadata)
    const gradeColor = getGradeColor(grade)
    
    // Get thumbnail URL with fallback
    const thumbnailUrl = item.previewImage || item.videoThumbnailUrl || item.thumbnail || 'https://placehold.co/200x200?text=Video'
    
    // Calculate stats overlay based on type
    let overlayText = ''
    let overlayIcon = 'info'
    
    if (item.type === 'session') {
      overlayText = `${item.metadata?.duration || 0}min`
      overlayIcon = 'access-time'
    } else if (item.type === 'breakdown') {
      overlayText = `${item.metadata?.totalSteps || 0} steps`
      overlayIcon = 'video-library'
    }
    
    // Calculate which column this card is in (0, 1, or 2)
    const columnIndex = index % NUM_COLUMNS
    
    // Add margin: no margin on left edge, half spacing between cards
    const marginLeft = columnIndex === 0 ? 0 : CARD_SPACING / 2
    const marginRight = columnIndex === NUM_COLUMNS - 1 ? 0 : CARD_SPACING / 2
    
    return (
      <TouchableOpacity 
        style={{ 
          width: CARD_WIDTH, 
          marginBottom: CARD_SPACING,
          marginLeft,
          marginRight,
          borderRadius: 4,
          overflow: 'hidden',
          backgroundColor: theme.colors.palette.neutral800
        }}
        onPress={() => handleVideoPress(item)}
      >
        <View style={{ position: 'relative' }}>
          <AutoImage
            source={{ uri: thumbnailUrl }}
            fallbackSource={{ uri: 'https://placehold.co/200x200?text=Video' }}
            style={{ 
              width: CARD_WIDTH, 
              height: CARD_WIDTH * 1.33, // 3:4 aspect ratio like Instagram
              borderRadius: 4
            }}
          />
          
          {/* Stats Overlay */}
          {overlayText && overlayText.length > 0 && (
            <View style={{
              position: 'absolute',
              top: 4,
              left: 4,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(0,0,0,0.6)',
              paddingHorizontal: 6,
              paddingVertical: 3,
              borderRadius: 4,
            }}>
              <MaterialIcons name={overlayIcon as any} size={12} color="#fff" />
              <Text style={{ 
                color: '#fff', 
                fontSize: 10, 
                fontWeight: 'bold',
                marginLeft: 3
              }}>
                {overlayText}
              </Text>
            </View>
          )}
          
          {/* Grade Badge */}
          <View style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: gradeColor,
            justifyContent: 'center',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.3,
            shadowRadius: 4,
            elevation: 4
          }}>
            <Text style={{ 
              color: '#fff', 
              fontSize: 10, 
              fontWeight: 'bold' 
            }}>
              {grade}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    )
  }

  // Render tab content
  const renderTabContent = () => {
    const currentData = activeTab === 0 ? sessions : activeTab === 1 ? breakdowns : []
    
    if (activeTab === 2) {
      // Submissions placeholder
      return (
        <View style={{ 
          flex: 1, 
          justifyContent: 'center', 
          alignItems: 'center', 
          padding: 40 
        }}>
          <Icon icon="view" size={48} color={theme.colors.textDim} />
          <Text style={{ 
            color: theme.colors.textDim, 
            fontSize: 16, 
            marginTop: 16,
            textAlign: 'center'
          }}>
            Submissions coming soon
          </Text>
        </View>
      )
    }

    if (currentData.length === 0) {
      return (
        <View style={{ 
          flex: 1, 
          justifyContent: 'center', 
          alignItems: 'center', 
          padding: 40 
        }}>
          <Icon icon="view" size={48} color={theme.colors.textDim} />
          <Text style={{ 
            color: theme.colors.textDim, 
            fontSize: 16, 
            marginTop: 16,
            textAlign: 'center'
          }}>
            No {activeTab === 0 ? 'sessions' : 'breakdowns'} yet
          </Text>
        </View>
      )
    }

    return (
      <FlatList
        data={currentData}
        renderItem={({ item, index }) => renderContentCard({ item, index })}
        numColumns={NUM_COLUMNS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ 
          paddingBottom: 32,
          paddingTop: 8
        }}
        columnWrapperStyle={{ 
          paddingHorizontal: GRID_PADDING
        }}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
      />
    )
  }

  // Handle video card press
  const handleVideoPress = (item: any) => {
    if (item.videoUrl) {
      if (Platform.OS === 'web') {
        // Show video modal on web
        setModalVideoUrl(item.videoUrl)
        setModalVideoTitle(item.title)
        setShowVideoModal(true)
        setModalVideoError(false)
        setModalVideoLoading(true)
      } else {
        // Navigate to VideoReel with user's content on mobile
        const userContent = activeTab === 0 ? sessions : breakdowns
        const currentIndex = userContent.findIndex(content => content.id === item.id)
        
        ;(navigation as any).navigate('VideoReel', {
          initialPostId: item.id,
          userContent: userContent,
          currentIndex: currentIndex,
          userId: userId,
          userName: profileData.profile.displayName || profileData.profile.username,
          fromScreen: 'PublicUserProfile'
        })
      }
    }
  }

  // Close video modal
  const closeVideoModal = () => {
    setShowVideoModal(false)
    setModalVideoUrl(null)
    setModalVideoTitle('')
    setModalVideoError(false)
    setModalVideoLoading(true)
  }

  return (
    <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
      {/* Custom Header */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 66,
        paddingBottom: 8,
        backgroundColor: theme.colors.background
      }}>
        <TouchableOpacity onPress={handleBackPress}>
          <Icon icon="back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        
        <Text style={{
          color: theme.colors.text,
          fontSize: 18,
          fontWeight: 'bold',
          flex: 1,
          textAlign: 'center',
          marginHorizontal: 16
        }}>
          {profileData.profile.displayName?.substring(0, 8) || profileData.profile.username?.substring(0, 8) || 'Profile'}
        </Text>
        
        <TouchableOpacity onPress={handleMenuPress}>
          <MaterialIcons name="more-vert" size={24} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      {/* Profile Header - Fixed */}
      <View style={{
        paddingHorizontal: 16,
        paddingBottom: 24,
        backgroundColor: theme.colors.background
      }}>
        {/* Avatar and User Info */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 16
        }}>
          <AutoImage
            source={{ 
              uri: profileData.profile.avatarUrl || 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
            }}
            fallbackSource={{ 
              uri: 'https://st2.depositphotos.com/16134942/43206/i/450/depositphotos_432069812-stock-photo-silhouette-dancing-man-watercolor-texture.jpg' 
            }}
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              borderWidth: 3,
              borderColor: theme.colors.tint,
              marginRight: 16
            }}
          />
          
          <View style={{ flex: 1 }}>
            <Text style={{
              color: theme.colors.text,
              fontSize: 20,
              fontWeight: 'bold',
              marginBottom: 4
            }}>
              {profileData.profile.displayName || 'User'}
            </Text>
            <Text style={{
              color: theme.colors.textDim,
              fontSize: 16
            }}>
              @{profileData.profile.username}
            </Text>
          </View>
        </View>

        {/* Stats Row: Activities / Following / Followers */}
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-around',
          marginBottom: 20
        }}>
          <View style={{ alignItems: 'center' }}>
            <Text style={{
              color: theme.colors.text,
              fontSize: 18,
              fontWeight: 'bold'
            }}>
              {(profileData.stats.totalSessions || 0) + (profileData.stats.totalBreakdowns || 0)
              }
            </Text>
            <Text style={{
              color: theme.colors.textDim,
              fontSize: 14
            }}>
              Activities
            </Text>
          </View>
          
          <View style={{ alignItems: 'center' }}>
            <Text style={{
              color: theme.colors.text,
              fontSize: 18,
              fontWeight: 'bold'
            }}>
              {typeof followingCount !== 'undefined' ? followingCount : 0}
            </Text>
            <Text style={{
              color: theme.colors.textDim,
              fontSize: 14
            }}>
              Following
            </Text>
          </View>
          
          <View style={{ alignItems: 'center' }}>
            <Text style={{
              color: theme.colors.text,
              fontSize: 18,
              fontWeight: 'bold'
            }}>
              {typeof followersCount !== 'undefined' ? followersCount : 0}
            </Text>
            <Text style={{
              color: theme.colors.textDim,
              fontSize: 14
            }}>
              Followers
            </Text>
          </View>
        </View>

        {/* Follow Button - hidden on own profile */}
        {!isOwnProfile && (
          <TouchableOpacity
            onPress={handleFollowPress}
            style={{
              backgroundColor: isFollowing ? theme.colors.palette.neutral200 : theme.colors.tint,
              paddingVertical: 12,
              paddingHorizontal: 24,
              borderRadius: 8,
              alignItems: 'center'
            }}
          >
            <Text style={{
              color: isFollowing ? theme.colors.text : '#fff',
              fontSize: 16,
              fontWeight: 'bold'
            }}>
              {isFollowing ? 'Following' : (isFollower ? 'Follow back' : 'Follow')}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Content Grid - Sessions */}
      {renderTabContent()}

      {/* Actions Sheet */}
      {showActions && (
        <Modal visible={showActions} transparent animationType="slide" onRequestClose={() => setShowActions(false)}>
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View style={[{ 
              backgroundColor: theme.colors.background, 
              borderTopColor: theme.colors.separator,
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 28,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderTopWidth: 1,
            }]}> 
              <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 8, textAlign: 'center', color: theme.colors.text }}>
                Choose an action
              </Text>

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderColor: theme.colors.separator
                }}
                onPress={() => { 
                  setShowActions(false)
                  setTimeout(() => setShowBlockModal(true), 50)
                }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="block" size={22} color={theme.colors.error} />
                <Text style={{ fontSize: 16, fontWeight: '500', color: theme.colors.error }}>Block this user</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={{ marginTop: 12, alignItems: 'center' }} 
                onPress={() => setShowActions(false)}
              >
                <Text style={{ fontSize: 14, color: theme.colors.textDim }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Block User Modal */}
      <BlockUserModal
        visible={showBlockModal}
        onClose={() => setShowBlockModal(false)}
        userName={profileData?.profile.displayName || profileData?.profile.username}
      />

      {/* Web Video Modal */}
      {Platform.OS === 'web' && (
        <Modal 
          visible={showVideoModal} 
          animationType="slide" 
          transparent={true} 
          onRequestClose={closeVideoModal}
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.9)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20
          }}>
            <View style={{
              width: '90%',
              maxWidth: 800,
              maxHeight: '90%',
              backgroundColor: '#000',
              borderRadius: 16,
              overflow: 'hidden',
              position: 'relative'
            }}>
              <TouchableOpacity 
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  zIndex: 2,
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: 'rgba(0,0,0,0.7)',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
                onPress={closeVideoModal}
              >
                <MaterialIcons name="close" size={28} color="#fff" />
              </TouchableOpacity>
              
              {modalVideoError ? (
                <View style={{
                  flex: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  backgroundColor: 'rgba(0,0,0,0.7)',
                  padding: 24
                }}>
                  <MaterialIcons name="error" size={48} color="#fff" />
                  <Text style={{
                    color: '#fff',
                    fontSize: 18,
                    fontWeight: 'bold',
                    marginTop: 16,
                    textAlign: 'center'
                  }}>
                    Video not available
                  </Text>
                </View>
              ) : (
                <>
                  <VideoPlayer
                    videoUrl={modalVideoUrl || ''}
                    style={{
                      width: '100%',
                      height: '100%',
                      minHeight: 400
                    }}
                    autoPlay={false}
                    muted={false}
                    controls={true}
                    resizeMode={ResizeMode.CONTAIN}
                    onError={() => setModalVideoError(true)}
                    onLoad={() => setModalVideoLoading(false)}
                  />
                  {modalVideoLoading && (
                    <View style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      marginLeft: -50,
                      marginTop: -50,
                      justifyContent: 'center',
                      alignItems: 'center'
                    }}>
                      <ActivityIndicator size="large" color="#fff" />
                      <Text style={{
                        color: '#fff',
                        marginTop: 8,
                        fontSize: 14
                      }}>
                        Loading video...
                      </Text>
                    </View>
                  )}
                  
                  {/* Video Title */}
                  {/* {modalVideoTitle && (
                    <View style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      backgroundColor: 'rgba(0,0,0,0.9)',
                      padding: 16
                    }}>
                      <Text style={{
                        color: '#fff',
                        fontSize: 16,
                        fontWeight: 'bold',
                        textAlign: 'center'
                      }}>
                        {modalVideoTitle}
                      </Text>
                    </View>
                  )} */}
                </>
              )}
            </View>
          </View>
        </Modal>
      )}
    </Screen>
  )
}
