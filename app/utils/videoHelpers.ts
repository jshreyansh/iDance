/**
 * Video Dimensions Utility Functions
 * 
 * Provides helper functions for handling video dimensions, orientations,
 * and responsive styling based on the backend video dimension metadata.
 */

export interface VideoDimensions {
  width: number
  height: number
  aspectRatio: string
  orientation: 'portrait' | 'landscape' | 'square'
  needsDetection: boolean
}

/**
 * Get CSS class suffix for video orientation
 */
export const getVideoOrientationClass = (videoDimensions?: VideoDimensions): string => {
  if (!videoDimensions) return 'square'
  return videoDimensions.orientation
}

/**
 * Get optimal container width for video based on orientation
 */
export const getVideoContainerWidth = (videoDimensions?: VideoDimensions): number => {
  if (!videoDimensions) return 400
  
  switch (videoDimensions.orientation) {
    case 'portrait': return 400
    case 'landscape': return 600
    case 'square': return 400
    default: return 400
  }
}

/**
 * Check if video dimensions need frontend detection
 */
export const needsDimensionDetection = (videoDimensions?: VideoDimensions): boolean => {
  return !videoDimensions || videoDimensions.needsDetection === true
}

/**
 * Parse aspect ratio string to numeric ratio
 */
export const parseAspectRatio = (aspectRatioString?: string): number => {
  if (!aspectRatioString) return 1
  
  const [width, height] = aspectRatioString.split(':').map(Number)
  return width / height
}

/**
 * Get responsive video container styles for React Native
 */
export const getVideoContainerStyles = (videoDimensions?: VideoDimensions, maxWidth?: number) => {
  const dimensions = videoDimensions || { width: 600, height: 600, aspectRatio: '1:1', orientation: 'square' as const, needsDetection: true }
  const aspectRatio = dimensions.width / dimensions.height
  
  return {
    aspectRatio,
    maxWidth: maxWidth || getVideoContainerWidth(videoDimensions),
    width: '100%' as const,
  }
}

/**
 * Get video container height based on width and aspect ratio
 */
export const getVideoContainerHeight = (containerWidth: number, videoDimensions?: VideoDimensions): number => {
  if (!videoDimensions) return containerWidth // 1:1 fallback
  
  const aspectRatio = videoDimensions.width / videoDimensions.height
  return containerWidth / aspectRatio
}

/**
 * Determine if video is mobile-optimized orientation
 */
export const isMobileOptimized = (videoDimensions?: VideoDimensions): boolean => {
  if (!videoDimensions) return false
  return videoDimensions.orientation === 'portrait' || videoDimensions.orientation === 'square'
}

/**
 * Get fallback dimensions for old content
 */
export const getFallbackDimensions = (): VideoDimensions => {
  return {
    width: 600,
    height: 600,
    aspectRatio: '1:1',
    orientation: 'square',
    needsDetection: true
  }
}

/**
 * Create video dimensions object from width/height
 */
export const createVideoDimensions = (width: number, height: number): VideoDimensions => {
  const aspectRatio = width / height
  let orientation: 'portrait' | 'landscape' | 'square'
  let aspectRatioString: string
  
  if (aspectRatio > 1.1) {
    orientation = 'landscape'
    // Common landscape ratios
    if (Math.abs(aspectRatio - 16/9) < 0.1) aspectRatioString = '16:9'
    else if (Math.abs(aspectRatio - 4/3) < 0.1) aspectRatioString = '4:3'
    else aspectRatioString = `${width}:${height}`
  } else if (aspectRatio < 0.9) {
    orientation = 'portrait'
    // Common portrait ratios
    if (Math.abs(aspectRatio - 9/16) < 0.1) aspectRatioString = '9:16'
    else if (Math.abs(aspectRatio - 3/4) < 0.1) aspectRatioString = '3:4'
    else aspectRatioString = `${width}:${height}`
  } else {
    orientation = 'square'
    aspectRatioString = '1:1'
  }
  
  return {
    width,
    height,
    aspectRatio: aspectRatioString,
    orientation,
    needsDetection: false
  }
}

