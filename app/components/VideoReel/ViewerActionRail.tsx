import React from 'react'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'

import type { Theme } from '@/theme/types'

interface ViewerActionRailProps {
  muted: boolean
  onToggleMute: () => void
  liked: boolean
  likeCount: number
  onLike: () => void
  onOpenActions: () => void
  showEngagement: boolean
  theme: Theme
}

export function ViewerActionRail({
  muted,
  onToggleMute,
  liked,
  likeCount,
  onLike,
  onOpenActions,
  showEngagement,
  theme,
}: ViewerActionRailProps) {
  return (
    <View style={{ 
      position: 'absolute', 
      right: 20, 
      bottom: 180, 
      alignItems: 'center',
      zIndex: 10,
      elevation: Platform.OS === 'android' ? 10 : 0,
    }}>
      <TouchableOpacity
        onPress={onToggleMute}
        activeOpacity={0.8}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: 'rgba(0, 0, 0, 0)',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
        }}
      >
        <MaterialIcons name={muted ? 'volume-off' : 'volume-up'} size={24} color="white" />
      </TouchableOpacity>

      {showEngagement && (
        <>
          <TouchableOpacity onPress={onLike} activeOpacity={0.8}>
            <MaterialIcons
              name={liked ? 'favorite' : 'favorite-border'}
              size={26}
              color={liked ? theme.colors.tint : 'white'}
            />
          </TouchableOpacity>
          <Text style={{ color: '#fff', marginTop: 6, fontWeight: '600' }}>{likeCount}</Text>

          <TouchableOpacity
            onPress={onOpenActions}
            activeOpacity={0.8}
            style={{ marginTop: 20 }}
          >
            <MaterialIcons name="more-vert" size={26} color="white" />
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}

