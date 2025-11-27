import React, { useMemo } from 'react'
import { View, Text, Dimensions } from 'react-native'
import Slider from '@react-native-community/slider'
import type { Theme } from '@/theme/types'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

interface VideoProgressBarProps {
  currentTime: number
  videoDuration: number
  isSeeking: boolean
  onSeek: (value: number) => void
  onSeekStart: () => void
  onSeekComplete: (value: number, videoRef?: any) => void
  formatCurrentTime: (seconds: number) => string
  formatTotalDuration: (seconds: number) => string
  theme: Theme
  videoRef?: React.RefObject<any>
}

export function VideoProgressBar({
  currentTime,
  videoDuration,
  isSeeking,
  onSeek,
  onSeekStart,
  onSeekComplete,
  formatCurrentTime,
  formatTotalDuration,
  theme,
  videoRef,
}: VideoProgressBarProps) {
  // Calculate current time badge position
  const currentTimeBadgePosition = useMemo(() => {
    if (videoDuration <= 0) return 0
    const sliderWidth = SCREEN_WIDTH - 48
    const normalizedTime = Math.max(0, Math.min(currentTime, videoDuration))
    const progress = normalizedTime / videoDuration
    const badgePosition = progress * sliderWidth - 30
    return Math.max(0, Math.min(badgePosition, sliderWidth - 60))
  }, [currentTime, videoDuration])

  const sliderValue = useMemo(() => {
    if (videoDuration <= 0) return 0
    return Math.max(0, Math.min(currentTime, videoDuration))
  }, [currentTime, videoDuration])

  const sliderStep = useMemo(() => {
    return videoDuration > 0 ? Math.max(0.01, videoDuration / 1000) : 0.1
  }, [videoDuration])

  return (
    <View style={{ position: 'relative' }}>
      {/* Current time badge - positioned above the slider thumb */}
      <View style={{
        position: 'absolute',
        left: currentTimeBadgePosition,
        top: -32,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        zIndex: 10
      }}>
        <Text style={{ color: 'white', fontSize: 12, fontWeight: '700' }}>
          {formatCurrentTime(Math.max(0, currentTime))}
        </Text>
      </View>

      {/* Total duration badge - positioned on the right */}
      <View style={{
        position: 'absolute',
        right: 0,
        top: -32,
        backgroundColor: 'rgba(0,0,0,0.75)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        zIndex: 10
      }}>
        <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600' }}>
          {videoDuration > 0 ? formatTotalDuration(videoDuration) : '--:--'}
        </Text>
      </View>

      <Slider
        style={{ width: '100%', height: 20 }}
        minimumValue={0}
        maximumValue={videoDuration > 0 ? videoDuration : 1}
        value={sliderValue}
        onValueChange={onSeek}
        onSlidingStart={onSeekStart}
        onSlidingComplete={(value) => onSeekComplete(value, videoRef)}
        minimumTrackTintColor={theme.colors.tint}
        maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
        thumbTintColor="white"
        disabled={videoDuration <= 0}
        step={sliderStep}
        tapToSeek
      />
    </View>
  )
}

