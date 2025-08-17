export interface ConfigBaseProps {
  persistNavigation: "always" | "dev" | "prod" | "never"
  catchErrors: "always" | "dev" | "prod" | "never"
  exitRoutes: string[]
  googleAuth: {
    iosClientId: string
    androidClientId: string
    webClientId: string
  }
}

export type PersistNavigationConfig = ConfigBaseProps["persistNavigation"]

const BaseConfig: ConfigBaseProps = {
  // This feature is particularly useful in development mode, but
  // can be used in production as well if you prefer.
  persistNavigation: "dev",

  /**
   * Only enable if we're catching errors in the right environment
   */
  catchErrors: "always",

  /**
   * This is a list of all the route names that will exit the app if the back button
   * is pressed while in that screen. Only affects Android.
   */
  exitRoutes: ["Welcome"],

  /**
   * Google OAuth configuration
   */
  googleAuth: {
    iosClientId: "712625744126-n9bgm8ds4g0i1m1qdojevm4bqqsti5ci.apps.googleusercontent.com",
    androidClientId: "712625744126-n9bgm8ds4g0i1m1qdojevm4bqqsti5ci.apps.googleusercontent.com", // Usually same for Expo
    webClientId: "712625744126-al2uqdtj2j200sf04f77gp47tj8v57kk.apps.googleusercontent.com", // Web-specific client ID
  },
}

export default BaseConfig
