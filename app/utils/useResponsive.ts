import { useState, useEffect } from 'react'
import { Dimensions } from 'react-native'

export interface ResponsiveBreakpoints {
  isMobile: boolean
  isTablet: boolean
  isDesktop: boolean
  screenWidth: number
  screenHeight: number
}

export const useResponsive = (): ResponsiveBreakpoints => {
  const [dimensions, setDimensions] = useState({
    screenWidth: Dimensions.get('window').width,
    screenHeight: Dimensions.get('window').height,
  })

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setDimensions({
        screenWidth: window.width,
        screenHeight: window.height,
      })
    })

    return () => subscription?.remove()
  }, [])

  const isMobile = dimensions.screenWidth <= 600
  const isTablet = dimensions.screenWidth > 600 && dimensions.screenWidth <= 768
  const isDesktop = dimensions.screenWidth > 768

  return {
    isMobile,
    isTablet,
    isDesktop,
    screenWidth: dimensions.screenWidth,
    screenHeight: dimensions.screenHeight,
  }
} 