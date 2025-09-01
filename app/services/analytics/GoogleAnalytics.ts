import { Platform } from 'react-native'

// Google Analytics Measurement ID from the screenshot
const GA_MEASUREMENT_ID = 'G-2MFV6X4XDZ'

// Initialize Google Analytics for web
const initializeWebAnalytics = () => {
  if (typeof window !== 'undefined' && !window.gtag) {
    console.log('🔍 Initializing Google Analytics...')
    
    // Add the Google Analytics script to the head
    const script1 = document.createElement('script')
    script1.async = true
    script1.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
    script1.onload = () => console.log('✅ Google Analytics script loaded')
    script1.onerror = () => console.error('❌ Failed to load Google Analytics script')
    document.head.appendChild(script1)

    // Add the gtag function
    const script2 = document.createElement('script')
    script2.innerHTML = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${GA_MEASUREMENT_ID}', {
        debug_mode: true,
        send_page_view: true
      });
      console.log('✅ Google Analytics initialized with ID: ${GA_MEASUREMENT_ID}');
    `
    document.head.appendChild(script2)

    // Make gtag available globally
    window.gtag = gtag
    
    // Test the connection
    setTimeout(() => {
      if (window.gtag) {
        console.log('🔍 Testing Google Analytics connection...')
        window.gtag('event', 'test_connection', {
          event_category: 'debug',
          event_label: 'Analytics Initialization Test'
        })
      }
    }, 1000)
  }
}

// Track page views
export const trackPageView = (pageTitle: string, pagePath?: string) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.gtag) {
    window.gtag('config', GA_MEASUREMENT_ID, {
      page_title: pageTitle,
      page_path: pagePath || window.location.pathname,
    })
    
    // Also send a page_view event for better tracking
    window.gtag('event', 'page_view', {
      page_title: pageTitle,
      page_path: pagePath || window.location.pathname,
    })
  }
}

// Track custom events
export const trackEvent = (action: string, category: string, label?: string, value?: number) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.gtag) {
    console.log(`📊 Tracking event: ${action} (${category})`, { label, value })
    window.gtag('event', action, {
      event_category: category,
      event_label: label,
      value: value,
    })
  } else {
    console.log(`📱 Event not tracked (${Platform.OS}): ${action} (${category})`)
  }
}

// Track user engagement
export const trackUserEngagement = (engagementTimeMs: number) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', 'user_engagement', {
      engagement_time_msec: engagementTimeMs,
    })
  }
}

// Track button clicks
export const trackButtonClick = (buttonName: string, location?: string) => {
  trackEvent('click', 'button', buttonName, undefined)
  if (location) {
    trackEvent('click', 'button_location', location, undefined)
  }
}

// Track form submissions
export const trackFormSubmission = (formName: string, success: boolean) => {
  trackEvent('form_submit', 'form', formName, success ? 1 : 0)
}

// Track video interactions
export const trackVideoInteraction = (action: string, videoTitle: string, videoId?: string) => {
  trackEvent(action, 'video', videoTitle, undefined)
  if (videoId) {
    trackEvent(action, 'video_id', videoId, undefined)
  }
}

// Track dance-related events
export const trackDanceEvent = (action: string, danceStyle?: string, difficulty?: string) => {
  trackEvent(action, 'dance', danceStyle || 'general', undefined)
  if (difficulty) {
    trackEvent(action, 'dance_difficulty', difficulty, undefined)
  }
}

// Initialize analytics when the app starts
export const initializeAnalytics = () => {
  if (Platform.OS === 'web') {
    initializeWebAnalytics()
  }
}

// Export the measurement ID for use in other parts of the app
export { GA_MEASUREMENT_ID }
