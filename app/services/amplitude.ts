import * as amplitude from '@amplitude/analytics-react-native'
import { SessionReplayPlugin } from '@amplitude/plugin-session-replay-react-native'
import Config from '@/config'

/**
 * Initialize Amplitude analytics
 * Call this once at app startup
 */
export async function initAmplitude(): Promise<void> {
  try {
    // Check if API key is configured
    if (!Config.amplitude.apiKey) {
      console.warn('⚠️ Amplitude API key not configured. Analytics disabled.')
      return
    }

    // Initialize Amplitude with React Native specific config
    await amplitude.init(Config.amplitude.apiKey, undefined, {
      // Disable cookies entirely for React Native
      disableCookies: true,
      // Tracking configuration
      trackingOptions: {
        ipAddress: false, // Don't track IP for privacy
      },
      // Debug mode - change to None in production
      logLevel: __DEV__ ? amplitude.Types.LogLevel.Warn : amplitude.Types.LogLevel.None,
    }).promise

    // Add Session Replay plugin after initialization (per official docs)
    const sessionReplayConfig = {
      sampleRate: 1, // 100% for testing - use 0.01 (1%) in production per Amplitude docs
      enableRemoteConfig: true, // Allow remote sampling rate updates
      autoStart: true, // Start capturing automatically
    }

    await amplitude.add(new SessionReplayPlugin(sessionReplayConfig)).promise

    console.log('✅ Amplitude initialized successfully with Session Replay')

    // Send a test event to verify Amplitude is working
    amplitude.track('App Started', {
      platform: 'react-native',
      timestamp: new Date().toISOString(),
    })

    // Force send events immediately for testing
    await amplitude.flush()
    console.log('📊 Test event sent: App Started (flushed)')
  } catch (error) {
    console.error('❌ Failed to initialize Amplitude:', error)
  }
}

/**
 * Identify user in Amplitude
 * Call this after user logs in
 */
export function identifyUser(userId: string, properties?: Record<string, any>): void {
  try {
    amplitude.setUserId(userId)

    if (properties) {
      const identify = new amplitude.Identify()
      Object.entries(properties).forEach(([key, value]) => {
        identify.set(key, value)
      })
      amplitude.identify(identify)
    }

    console.log('👤 Amplitude user identified:', userId)
  } catch (error) {
    console.error('❌ Failed to identify user in Amplitude:', error)
  }
}

/**
 * Reset user identity
 * Call this when user logs out
 */
export function resetUser(): void {
  try {
    amplitude.reset()
    console.log('🔄 Amplitude user reset')
  } catch (error) {
    console.error('❌ Failed to reset Amplitude user:', error)
  }
}

/**
 * Track custom event
 *
 * @example
 * trackEvent('Button Clicked', { button_name: 'Sign Up', location: 'Landing Page' })
 */
export function trackEvent(eventName: string, properties?: Record<string, any>): void {
  try {
    amplitude.track(eventName, properties)
    console.log('📊 Amplitude event tracked:', eventName, properties)
  } catch (error) {
    console.error('❌ Failed to track Amplitude event:', error)
  }
}

/**
 * Set user properties
 * Use this to update user attributes
 *
 * @example
 * setUserProperties({ email: 'user@example.com', plan: 'premium' })
 */
export function setUserProperties(properties: Record<string, any>): void {
  try {
    const identify = new amplitude.Identify()
    Object.entries(properties).forEach(([key, value]) => {
      identify.set(key, value)
    })
    amplitude.identify(identify)
    console.log('👤 Amplitude user properties set:', properties)
  } catch (error) {
    console.error('❌ Failed to set Amplitude user properties:', error)
  }
}

/**
 * Track revenue event
 *
 * @example
 * trackRevenue(9.99, 'USD', { product_id: 'premium_monthly' })
 */
export function trackRevenue(amount: number, currency: string = 'USD', properties?: Record<string, any>): void {
  try {
    const revenue = new amplitude.Revenue()
      .setPrice(amount)
      .setEventProperties(properties || {})

    amplitude.revenue(revenue)
    console.log('💰 Amplitude revenue tracked:', amount, currency)
  } catch (error) {
    console.error('❌ Failed to track Amplitude revenue:', error)
  }
}

// Export commonly used tracking functions
export default {
  init: initAmplitude,
  identify: identifyUser,
  reset: resetUser,
  track: trackEvent,
  setProperties: setUserProperties,
  trackRevenue,
}
