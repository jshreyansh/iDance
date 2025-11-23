import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { generatePlayfulCount } from '@/utils/rhythmSense/utils'
import { BlurView } from 'expo-blur'

interface RhythmSensePromptProps {
  delayMs?: number
  displayDurationMs?: number
  onDismiss?: () => void
  onLaunch?: () => void
}

export const RhythmSensePrompt: React.FC<RhythmSensePromptProps> = ({
  delayMs = 5000,
  displayDurationMs = 6000,
  onDismiss,
  onLaunch,
}) => {
  const { theme } = useAppTheme()
  const navigation = useNavigation<any>()
  const [visible, setVisible] = useState(false)
  const [activeCount, setActiveCount] = useState(() => generatePlayfulCount())
  const slideAnim = useRef(new Animated.Value(-160)).current
  const progressAnim = useRef(new Animated.Value(0)).current
  const hideTimeout = useRef<NodeJS.Timeout | null>(null)
  const showTimeout = useRef<NodeJS.Timeout | null>(null)

  const hidePrompt = (withAnimation = true) => {
    const finish = () => {
      setVisible(false)
      onDismiss?.()
    }
    if (withAnimation) {
      Animated.timing(slideAnim, {
        toValue: -240,
        duration: 280,
        useNativeDriver: true,
      }).start(finish)
    } else {
      finish()
    }
  }

  const startHideTimer = () => {
    hideTimeout.current = setTimeout(() => {
      hidePrompt(true)
    }, displayDurationMs)
  }

  useEffect(() => {
    showTimeout.current = setTimeout(() => {
      setVisible(true)
      setActiveCount(generatePlayfulCount())
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start()
      progressAnim.setValue(0)
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: displayDurationMs,
        useNativeDriver: false,
      }).start()
      startHideTimer()
    }, delayMs)

    return () => {
      if (hideTimeout.current) clearTimeout(hideTimeout.current)
      if (showTimeout.current) clearTimeout(showTimeout.current)
    }
  }, [delayMs, displayDurationMs, progressAnim, slideAnim])

  const handleLaunch = () => {
    if (hideTimeout.current) clearTimeout(hideTimeout.current)
    hidePrompt(true)
    const navigate = onLaunch ?? (() => navigation.navigate('RhythmSense'))
    navigate()
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 5,
      onPanResponderMove: (_, gesture) => {
        const newY = Math.min(0, Math.max(-260, gesture.dy))
        slideAnim.setValue(newY)
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -70) {
          hidePrompt(true)
        } else {
          Animated.spring(slideAnim, {
            toValue: 0,
            useNativeDriver: true,
          }).start()
        }
      },
    })
  ).current

  const progressStyle = useMemo(
    () => ({
      width: progressAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
      }),
    }),
    [progressAnim]
  )

  if (!visible) return null

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateY: slideAnim }] }]}
      {...panResponder.panHandlers}
    >
      <TouchableOpacity activeOpacity={0.95} onPress={handleLaunch}>
        <BlurView intensity={70} tint="dark" style={styles.card}>
        <TouchableOpacity style={styles.closeButton} onPress={() => hidePrompt(true)}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Master Music Sense</Text>
            <View style={styles.liveChip}>
              <View style={styles.pulseDot} />
              <Text style={styles.liveText}>LIVE · {activeCount}+ drilling now</Text>
            </View>
            
          </View>
          <Text style={[styles.message, { color: theme.colors.textDim }]}>
            Train your timing instincts. Finish the 2-minute rhythm challenge to unlock pro-level flow.
          </Text>
          <View style={styles.ctaButton}>
            <Text style={styles.ctaText}>Start Rhythm Mode</Text>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, progressStyle]} />
          </View>
        </BlurView>
      </TouchableOpacity>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 150,
    left: 20,
    right: 20,
    zIndex: 30,
  },
  card: {
    borderRadius: 28,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'column',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 91, 127, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  closeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff355d',
    marginRight: 6,
  },
  liveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
    textAlign: 'center',
  },
  ctaButton: {
    backgroundColor: '#E1002D',
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'center',
    marginBottom: 10,
  },
  ctaText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  progressTrack: {
    height: 4,
    width: '100%',
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
})

export default RhythmSensePrompt

