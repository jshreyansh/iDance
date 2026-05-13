/**
 * These are configuration settings for the production environment.
 *
 * Do not include API secrets in this file or anywhere in your JS.
 *
 * https://reactnative.dev/docs/security#storing-sensitive-info
 */
export default {
  API_URL: process.env.EXPO_PUBLIC_API_URL || "https://api.centraiq.ai",
  
  // Production Google OAuth configuration
  googleAuth: {
    iosClientId: "712625744126-n9bgm8ds4g0i1m1qdojevm4bqqsti5ci.apps.googleusercontent.com",
    androidClientId: "712625744126-4vt6vitepuvdgt79atlnj8ekphjvlsd9.apps.googleusercontent.com",
    webClientId: "712625744126-al2uqdtj2j200sf04f77gp47tj8v57kk.apps.googleusercontent.com",
  },
  
  // Production domain
  PRODUCTION_DOMAIN: "https://androidbuild.d27rf5148zvtld.amplifyapp.com",
}
