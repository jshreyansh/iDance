import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { Icon } from '@/components/Icon'
import { CameraView, useCameraPermissions, CameraType } from 'expo-camera'

export const RecordScreen = () => {
  const navigation = useNavigation()
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('back')

  // Optionally request permission on mount
  useEffect(() => {
    if (!permission) requestPermission()
  }, [])

  if (!permission) {
    // Permission is loading
    return <View style={styles.center}><Text>Loading...</Text></View>
  }

  if (!permission.granted) {
    // Permission not granted yet
    return (
      <View style={styles.center}>
        <Text style={{ color: '#fff', marginBottom: 16 }}>We need your permission to show the camera</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Close"
        >
          <Icon icon="x" size={32} color="#ffffff" />
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* Top right cross button */}
      <TouchableOpacity
        style={styles.closeButton}
        onPress={() => navigation.goBack()}
        accessibilityLabel="Close"
      >
        <Icon icon="x" size={32} color="#ffffff" />
      </TouchableOpacity>
      {/* Camera Feed */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing={facing}
      />
      {/* Flip camera button */}
      <TouchableOpacity
        style={styles.flipButton}
        onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
      >
        <Text style={{ color: '#fff', fontWeight: 'bold' }}>Flip</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  closeButton: {
    position: 'absolute',
    top: Platform.select({ ios: 50, android: 30 }),
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 20,
    padding: 4,
  },
  flipButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 24,
  },
  center: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionButton: {
    backgroundColor: '#333',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
}) 