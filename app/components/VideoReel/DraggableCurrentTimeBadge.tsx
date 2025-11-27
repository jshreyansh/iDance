import React from 'react'
import { View, Text } from 'react-native'
import { PanGestureHandler, State } from 'react-native-gesture-handler'

interface DraggableCurrentTimeBadgeProps {
  currentTime: number
  currentPosition: number
  timelineWidth: number
  isDragging: boolean
  formatCurrentTime: (seconds: number) => string
  onStartDrag: () => void
  onDrag: (event: any) => void
  onEndDrag: () => void
}

export function DraggableCurrentTimeBadge({
  currentTime,
  currentPosition,
  timelineWidth,
  isDragging,
  formatCurrentTime,
  onStartDrag,
  onDrag,
  onEndDrag,
}: DraggableCurrentTimeBadgeProps) {
  return (
    <PanGestureHandler
      minPointers={1}
      maxPointers={1}
      activeOffsetX={[-5, 5]}
      failOffsetY={[-10, 10]}
      onHandlerStateChange={(event: any) => {
        if (event.nativeEvent.state === State.BEGAN) {
          onStartDrag()
        } else if (event.nativeEvent.state === State.END || event.nativeEvent.state === State.CANCELLED || event.nativeEvent.state === State.FAILED) {
          onEndDrag()
        }
      }}
      onGestureEvent={onDrag}
    >
      <View style={{
        position: 'absolute',
        left: Math.max(0, Math.min(currentPosition - 30, timelineWidth - 60)),
        top: -32,
        backgroundColor: isDragging ? 'rgba(0,0,0,0.95)' : 'rgba(0,0,0,0.85)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        zIndex: 10,
        minWidth: 60,
        alignItems: 'center',
      }}>
        <Text style={{ color: 'white', fontSize: 12, fontWeight: '700' }}>
          {formatCurrentTime(currentTime)}
        </Text>
      </View>
    </PanGestureHandler>
  )
}

