import * as amplitude from '@amplitude/analytics-react-native'
import Config from '@/config'

// Conditionally import Session Replay plugin - it's a native module that may not be linked
let SessionReplayPlugin: typeof import('@amplitude/plugin-session-replay-react-native').SessionReplayPlugin | null = null

try {
  // Use dynamic import to safely load the plugin
  const sessionReplayModule = require('@amplitude/plugin-session-replay-react-native')
  SessionReplayPlugin = sessionReplayModule.SessionReplayPlugin
} catch (error) {
  // Plugin not available - this is OK, we'll skip Session Replay
  if (__DEV__) {
    console.warn('⚠️  Session Replay plugin not available - native module may not be linked')
  }
}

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

    console.log('✅ Amplitude core initialized')

    // Add Session Replay plugin after initialization (per official docs)
    // IMPORTANT: Session Replay is a native module - wrap in try-catch to prevent crashes
    if (SessionReplayPlugin) {
      try {
        const sessionReplayConfig = {
          sampleRate: __DEV__ ? 1 : 0.01, // 100% for dev, 1% for production
          enableRemoteConfig: true, // Allow remote sampling rate updates
          autoStart: true, // Start capturing automatically
        }

        await amplitude.add(new SessionReplayPlugin(sessionReplayConfig)).promise
        console.log('✅ Amplitude Session Replay plugin initialized')
      } catch (sessionReplayError: any) {
        // Session Replay plugin failed - log but don't crash
        // This can happen if native module isn't properly linked in production builds
        console.error('❌ Failed to initialize Session Replay plugin:', sessionReplayError?.message || sessionReplayError)
        console.warn('⚠️  Continuing without Session Replay - core Amplitude analytics will still work')
        // Don't throw - allow app to continue without Session Replay
      }
    } else {
      console.warn('⚠️  Session Replay plugin not available - skipping (native module may not be linked)')
    }

    console.log('✅ Amplitude initialized successfully')

    // Send a test event to verify Amplitude is working
    try {
      amplitude.track('App Started', {
        platform: 'react-native',
        timestamp: new Date().toISOString(),
      })

      // Force send events immediately for testing (only in dev)
      if (__DEV__) {
        await amplitude.flush()
        console.log('📊 Test event sent: App Started (flushed)')
      }
    } catch (trackError) {
      console.warn('⚠️  Failed to track initial event:', trackError)
      // Don't throw - analytics failures shouldn't crash the app
    }
  } catch (error: any) {
    // Critical: Don't let Amplitude initialization failures crash the app
    console.error('❌ Failed to initialize Amplitude:', error?.message || error)
    console.warn('⚠️  App will continue without analytics - this is non-critical')
    // Explicitly don't throw - analytics should never crash the app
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
