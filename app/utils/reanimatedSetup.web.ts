/**
 * Reanimated setup for web platform
 * Provides necessary polyfills and configurations for react-native-reanimated on web
 */

// Set up global configuration for reanimated on web
if (typeof window !== 'undefined') {
  // @ts-ignore
  if (!global._frameTimestamp) {
    // @ts-ignore
    global._frameTimestamp = null
  }
  
  // @ts-ignore
  if (!global._WORKLET) {
    // @ts-ignore
    global._WORKLET = false
  }

  // Polyfill for reanimated logger with proper logFunction
  // @ts-ignore
  if (!global.__reanimatedLoggerConfig) {
    // @ts-ignore
    global.__reanimatedLoggerConfig = {
      level: 1, // warn level
      strict: false,
      logFunction: (data: any) => {
        // Use console methods based on log level
        if (data && data.message && data.message.content) {
          switch (data.level) {
            case 'warn':
              console.warn(data.message.content)
              break
            case 'error':
            case 'fatal':
            case 'syntax':
              console.error(data.message.content)
              break
            default:
              console.log(data.message.content)
          }
        }
      }
    }
  }
}
