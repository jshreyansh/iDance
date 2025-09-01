import { useEffect } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import { trackPageView, trackButtonClick, trackEvent } from '@/services/analytics'

/**
 * Hook to automatically track page views and navigation events
 */
export const useAnalytics = () => {
  const navigation = useNavigation()
  const route = useRoute()

  useEffect(() => {
    // Track page view when route changes
    if (route.name) {
      trackPageView(route.name, route.path || `/${route.name.toLowerCase()}`)
    }
  }, [route.name, route.path])

  // Enhanced navigation functions with analytics
  const navigateWithTracking = (name: string, params?: any) => {
    trackEvent('navigation', 'screen', name)
    navigation.navigate(name as never, params as never)
  }

  const goBackWithTracking = () => {
    trackEvent('navigation', 'back', route.name)
    navigation.goBack()
  }

  return {
    navigateWithTracking,
    goBackWithTracking,
    trackButtonClick,
    trackEvent,
  }
}

/**
 * Hook to track specific button interactions
 */
export const useButtonTracking = () => {
  const trackButton = (buttonName: string, location?: string) => {
    trackButtonClick(buttonName, location)
  }

  return { trackButton }
}

/**
 * Hook to track form interactions
 */
export const useFormTracking = () => {
  const trackForm = (formName: string, success: boolean) => {
    trackEvent('form_submit', 'form', formName, success ? 1 : 0)
  }

  const trackFormField = (formName: string, fieldName: string, action: 'focus' | 'blur' | 'change') => {
    trackEvent(`form_field_${action}`, 'form_field', `${formName}_${fieldName}`)
  }

  return { trackForm, trackFormField }
}
