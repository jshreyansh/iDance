import React, { useEffect, useRef } from 'react'
import { Animated, Text, View } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'

import type { Theme } from '@/theme/types'

interface VoiceVisualizerChipProps {
  isUserSpeaking: boolean
  isAssistantSpeaking: boolean
  theme: Theme
}

export function VoiceVisualizerChip({
  isUserSpeaking,
  isAssistantSpeaking,
  theme,
}: VoiceVisualizerChipProps) {
  const bar1Anim = useRef(new Animated.Value(0.2)).current
  const bar2Anim = useRef(new Animated.Value(0.2)).current
  const bar3Anim = useRef(new Animated.Value(0.2)).current
  const bar4Anim = useRef(new Animated.Value(0.2)).current
  const bar5Anim = useRef(new Animated.Value(0.2)).current

  const isSpeaking = isUserSpeaking || isAssistantSpeaking

  useEffect(() => {
    if (isSpeaking) {
      const createAnimation = (animValue: Animated.Value) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, {
              toValue: Math.random() * 0.8 + 0.2,
              duration: 100 + Math.random() * 150,
              useNativeDriver: false,
            }),
            Animated.timing(animValue, {
              toValue: Math.random() * 0.3 + 0.1,
              duration: 100 + Math.random() * 150,
              useNativeDriver: false,
            }),
          ]),
        )

      const anim1 = createAnimation(bar1Anim)
      const anim2 = createAnimation(bar2Anim)
      const anim3 = createAnimation(bar3Anim)
      const anim4 = createAnimation(bar4Anim)
      const anim5 = createAnimation(bar5Anim)

      setTimeout(() => anim1.start(), 0)
      setTimeout(() => anim2.start(), 50)
      setTimeout(() => anim3.start(), 100)
      setTimeout(() => anim4.start(), 150)
      setTimeout(() => anim5.start(), 200)

      return () => {
        anim1.stop()
        anim2.stop()
        anim3.stop()
        anim4.stop()
        anim5.stop()
      }
    }

    Animated.parallel([
      Animated.timing(bar1Anim, { toValue: 0.2, duration: 200, useNativeDriver: false }),
      Animated.timing(bar2Anim, { toValue: 0.2, duration: 200, useNativeDriver: false }),
      Animated.timing(bar3Anim, { toValue: 0.2, duration: 200, useNativeDriver: false }),
      Animated.timing(bar4Anim, { toValue: 0.2, duration: 200, useNativeDriver: false }),
      Animated.timing(bar5Anim, { toValue: 0.2, duration: 200, useNativeDriver: false }),
    ]).start()
  }, [bar1Anim, bar2Anim, bar3Anim, bar4Anim, bar5Anim, isSpeaking])

  const barColor = isUserSpeaking
    ? theme.colors.palette.primary500
    : isAssistantSpeaking
      ? theme.colors.palette.accent500
      : 'rgba(255, 255, 255, 0.4)'

  return (
    <View
      style={{
        position: 'absolute',
        top: 50,
        left: '50%',
        transform: [{ translateX: -75 }],
        zIndex: 1000,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderColor: isUserSpeaking
          ? theme.colors.palette.primary500
          : isAssistantSpeaking
            ? theme.colors.palette.accent500
            : 'rgba(255, 255, 255, 0.2)',
      }}
    >
      <MaterialIcons
        name="mic"
        size={16}
        color={
          isUserSpeaking
            ? theme.colors.palette.primary500
            : isAssistantSpeaking
              ? theme.colors.palette.accent500
              : 'rgba(255, 255, 255, 0.6)'
        }
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'center',
          height: 20,
          gap: 3,
        }}
      >
        {[bar1Anim, bar2Anim, bar3Anim, bar4Anim, bar5Anim].map((animValue, index) => (
          <Animated.View
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            style={{
              width: 3,
              height: animValue.interpolate({
                inputRange: [0, 1],
                outputRange: [4, 20],
              }),
              backgroundColor: barColor,
              borderRadius: 1.5,
            }}
          />
        ))}
      </View>

      <Text
        style={{
          color: isUserSpeaking
            ? theme.colors.palette.primary500
            : isAssistantSpeaking
              ? theme.colors.palette.accent500
              : 'rgba(255, 255, 255, 0.6)',
          fontSize: 11,
          fontWeight: '600',
          marginLeft: 4,
        }}
      >
        {isUserSpeaking ? 'You' : isAssistantSpeaking ? 'AI' : 'Listening'}
      </Text>
    </View>
  )
}

