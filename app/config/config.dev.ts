/**
 * These are configuration settings for the dev environment.
 *
 * Do not include API secrets in this file or anywhere in your JS.
 *
 * https://reactnative.dev/docs/security#storing-sensitive-info
 */
export default {
  API_URL: process.env.EXPO_PUBLIC_API_URL || "https://api.centraiq.ai",
  
  // Development Google OAuth configuration
  // Uses debug Android client ID for emulator/testing
  googleAuth: {
    iosClientId: "712625744126-n9bgm8ds4g0i1m1qdojevm4bqqsti5ci.apps.googleusercontent.com",
    androidClientId: "712625744126-4kleo1mv21lgg95e16av07rll62ruggl.apps.googleusercontent.com", // Debug Android client ID
    webClientId: "712625744126-al2uqdtj2j200sf04f77gp47tj8v57kk.apps.googleusercontent.com",
  },

  // Kept for callers that still read the merged config shape in dev builds
  PRODUCTION_DOMAIN: "https://androidbuild.d27rf5148zvtld.amplifyapp.com",
}
