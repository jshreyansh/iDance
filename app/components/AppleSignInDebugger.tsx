/**
 * Apple Sign-In Debugger Component
 * Helps diagnose Apple Sign-In issues
 */

import React, { useState } from 'react'
import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native'
import { completeAppleSignIn } from '@/services/auth/appleAuth.ios'
import { logAppleAuthDebugInfo, logAppleSignInTestResults } from '@/utils/appleAuthDebugger'
import { getAppleAuthConfig } from '@/config/appleAuth.config'

export const AppleSignInDebugger: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false)
  const [debugInfo, setDebugInfo] = useState<any>(null)

  const runDebugTests = async () => {
    console.log('🔍 Running Apple Sign-In debug tests...')
    
    // Log current configuration
    logAppleAuthDebugInfo()
    await logAppleSignInTestResults()
    
    // Get configuration details
    const config = getAppleAuthConfig()
    setDebugInfo({
      enabled: config.enabled,
      serviceId: config.serviceId,
      hasTeamId: !!config.teamId,
      hasKeyId: !!config.keyId,
      teamId: config.teamId || 'Not set',
      keyId: config.keyId || 'Not set',
    })
  }

  const testAppleSignIn = async () => {
    setIsLoading(true)
    try {
      console.log('🍎 Testing Apple Sign-In...')
      const result = await completeAppleSignIn()
      
      if (result) {
        Alert.alert(
          'Success!', 
          `Apple Sign-In worked! User: ${result.user.email}`
        )
      } else {
        Alert.alert(
          'Failed', 
          'Apple Sign-In failed. Check console logs for details.'
        )
      }
    } catch (error) {
      console.error('🍎 Apple Sign-In test error:', error)
      Alert.alert(
        'Error', 
        `Apple Sign-In error: ${error}`
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <ScrollView style={{ flex: 1, padding: 20, backgroundColor: '#f5f5f5' }}>
      <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>
        🍎 Apple Sign-In Debugger
      </Text>
      
      <TouchableOpacity
        onPress={runDebugTests}
        style={{
          backgroundColor: '#007AFF',
          padding: 15,
          borderRadius: 8,
          marginBottom: 15,
        }}
      >
        <Text style={{ color: 'white', textAlign: 'center', fontWeight: 'bold' }}>
          Run Debug Tests
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={testAppleSignIn}
        disabled={isLoading}
        style={{
          backgroundColor: isLoading ? '#ccc' : '#34C759',
          padding: 15,
          borderRadius: 8,
          marginBottom: 20,
        }}
      >
        <Text style={{ color: 'white', textAlign: 'center', fontWeight: 'bold' }}>
          {isLoading ? 'Testing...' : 'Test Apple Sign-In'}
        </Text>
      </TouchableOpacity>

      {debugInfo && (
        <View style={{ backgroundColor: 'white', padding: 15, borderRadius: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>
            Configuration Status:
          </Text>
          <Text>✅ Enabled: {debugInfo.enabled ? 'Yes' : 'No'}</Text>
          <Text>📱 Service ID: {debugInfo.serviceId}</Text>
          <Text>🔑 Has Team ID: {debugInfo.hasTeamId ? 'Yes' : 'No'}</Text>
          <Text>🔐 Has Key ID: {debugInfo.hasKeyId ? 'Yes' : 'No'}</Text>
          <Text>🏢 Team ID: {debugInfo.teamId}</Text>
          <Text>🔑 Key ID: {debugInfo.keyId}</Text>
        </View>
      )}

      <View style={{ backgroundColor: 'white', padding: 15, borderRadius: 8, marginTop: 15 }}>
        <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>
          Next Steps:
        </Text>
        <Text>1. ✅ Fixed entitlements file</Text>
        <Text>2. 🔄 Clean and rebuild the app</Text>
        <Text>3. 🧪 Test Apple Sign-In</Text>
        <Text>4. 📱 Check Apple Developer Console</Text>
      </View>
    </ScrollView>
  )
}
