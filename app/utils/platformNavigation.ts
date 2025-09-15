import { Platform } from 'react-native'
import { useWindowDimensions } from 'react-native'

/**
 * Determines which learning playground screen to navigate to based on platform
 * @param breakdownData - The breakdown data to pass to the playground
 * @param videoUrl - Optional video URL to pass to the playground
 * @returns The screen name to navigate to
 */
export const getLearningPlaygroundScreenName = (breakdownData?: any, videoUrl?: string): 'LearningPlayground' | 'AppLearningPlayground' => {
  // Check if we're on web platform
  if (Platform.OS === 'web') {
    // For web, we need to check if it's desktop or mobile browser
    const { width } = useWindowDimensions()
    const isDesktop = width >= 1024
    
    if (isDesktop) {
      return 'LearningPlayground' // Desktop learning playground
    } else {
      return 'AppLearningPlayground' // Mobile browser learning playground
    }
  }
  
  // For native mobile apps (iOS/Android), always use AppLearningPlayground
  return 'AppLearningPlayground'
}

/**
 * Hook to get the appropriate learning playground screen name based on current platform
 * @param breakdownData - The breakdown data to pass to the playground
 * @param videoUrl - Optional video URL to pass to the playground
 * @returns The screen name to navigate to
 */
export const useLearningPlaygroundScreenName = (breakdownData?: any, videoUrl?: string): 'LearningPlayground' | 'AppLearningPlayground' => {
  const { width } = useWindowDimensions()
  
  // Check if we're on web platform
  if (Platform.OS === 'web') {
    // For web, check if it's desktop or mobile browser
    const isDesktop = width >= 1024
    
    if (isDesktop) {
      return 'LearningPlayground' // Desktop learning playground
    } else {
      return 'AppLearningPlayground' // Mobile browser learning playground
    }
  }
  
  // For native mobile apps (iOS/Android), always use AppLearningPlayground
  return 'AppLearningPlayground'
}

