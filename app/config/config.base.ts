export interface ConfigBaseProps {
  persistNavigation: "always" | "dev" | "prod" | "never"
  catchErrors: "always" | "dev" | "prod" | "never"
  exitRoutes: string[]
  googleAuth: {
    iosClientId: string
    androidClientId: string
    webClientId: string
  }
  vapi: {
    apiKey: string
    assistantId: string
  }
  amplitude: {
    apiKey: string
  }
}

export type PersistNavigationConfig = ConfigBaseProps["persistNavigation"]

const BaseConfig: ConfigBaseProps = {
  // Disable navigation persistence to always start fresh on app restart
  // This ensures app opens like first launch, not from where user closed it
  persistNavigation: "never",

  /**
   * Only enable if we're catching errors in the right environment
   */
  catchErrors: "always",

  /**
   * This is a list of all the route names that will exit the app if the back button
   * is pressed while in that screen. Only affects Android.
   */
  exitRoutes: [],

  /**
   * Google OAuth configuration
   */
  googleAuth: {
    iosClientId: "712625744126-n9bgm8ds4g0i1m1qdojevm4bqqsti5ci.apps.googleusercontent.com",
    androidClientId: "712625744126-4vt6vitepuvdgt79atlnj8ekphjvlsd9.apps.googleusercontent.com", // Android OAuth client ID
    webClientId: "712625744126-al2uqdtj2j200sf04f77gp47tj8v57kk.apps.googleusercontent.com", // Web-specific client ID
  },

  /**
   * Vapi Voice AI configuration
   */
  vapi: {
    apiKey: process.env.EXPO_PUBLIC_VAPI_API_KEY || "",
    assistantId: process.env.EXPO_PUBLIC_VAPI_ASSISTANT_ID || "",
  },

  /**
   * Amplitude Analytics configuration
   */
  amplitude: {
    apiKey: process.env.EXPO_PUBLIC_AMPLITUDE_API_KEY || "",
  },
}

export default BaseConfig
