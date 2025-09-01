# Google Analytics Implementation

This document describes how Google Analytics has been implemented in the iDance app and how to use it effectively.

## Overview

Google Analytics has been integrated into the app using the Google tag (gtag.js) approach as shown in the screenshot. The implementation is designed to work across both web and mobile platforms, with analytics tracking automatically enabled for web builds.

## Implementation Details

### 1. Google Analytics Service (`app/services/analytics/GoogleAnalytics.ts`)

The main analytics service that handles:
- **Initialization**: Automatically adds the Google Analytics script to web pages
- **Page Views**: Tracks when users navigate to different screens
- **Custom Events**: Tracks user interactions like button clicks, form submissions, etc.
- **Dance-Specific Events**: Specialized tracking for dance-related activities

### 2. Analytics Hooks (`app/hooks/useAnalytics.ts`)

Custom React hooks that provide easy-to-use analytics functions:
- `useAnalytics()`: Automatically tracks page views and provides navigation tracking
- `useButtonTracking()`: Simplified button click tracking
- `useFormTracking()`: Form interaction tracking

### 3. Integration Points

- **App Initialization**: Analytics is initialized when the app starts
- **Landing Screen**: Demonstrates page view and button click tracking
- **Navigation**: Automatic page view tracking on route changes

## Google Analytics Code Used

The implementation uses the exact Google tag code from your screenshot:

```html
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-2MFV6X4XDZ"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-2MFV6X4XDZ');
</script>
```

**Measurement ID**: `G-2MFV6X4XDZ`

## How to Use

### Basic Page View Tracking

```tsx
import { trackPageView } from '@/services/analytics'

useEffect(() => {
  trackPageView('Screen Name', '/screen-path')
}, [])
```

### Button Click Tracking

```tsx
import { trackButtonClick } from '@/services/analytics'

const handleButtonClick = () => {
  trackButtonClick('Button Name', 'Screen Location')
  // Your button logic here
}
```

### Using the Analytics Hook

```tsx
import { useAnalytics } from '@/hooks/useAnalytics'

const MyScreen = () => {
  const { navigateWithTracking, trackButtonClick } = useAnalytics()
  
  const handleNavigation = () => {
    navigateWithTracking('NextScreen') // Automatically tracks navigation
  }
  
  const handleButtonClick = () => {
    trackButtonClick('Action Button', 'MyScreen')
    // Your button logic here
  }
  
  return (
    // Your component JSX
  )
}
```

### Form Tracking

```tsx
import { useFormTracking } from '@/hooks/useAnalytics'

const MyForm = () => {
  const { trackForm, trackFormField } = useFormTracking()
  
  const handleSubmit = (success: boolean) => {
    trackForm('Form Name', success)
  }
  
  const handleFieldFocus = (fieldName: string) => {
    trackFormField('Form Name', fieldName, 'focus')
  }
  
  return (
    // Your form JSX
  )
}
```

### Dance-Specific Event Tracking

```tsx
import { trackDanceEvent } from '@/services/analytics'

const handleDanceStart = () => {
  trackDanceEvent('dance_started', 'Hip Hop', 'Beginner')
}

const handleDanceComplete = () => {
  trackDanceEvent('dance_completed', 'Contemporary', 'Advanced')
}
```

## What Gets Tracked

### Automatic Tracking
- **Page Views**: Every screen navigation
- **User Engagement**: Time spent on pages
- **Navigation**: Screen transitions

### Manual Tracking (Examples)
- **Button Clicks**: User interactions with buttons
- **Form Submissions**: Login, signup, and other forms
- **Video Interactions**: Video plays, pauses, completions
- **Dance Activities**: Dance session starts, completions, difficulty levels

## Platform Support

- **Web**: Full Google Analytics functionality with gtag.js
- **Mobile**: Analytics functions are available but won't execute (graceful degradation)

## Testing

1. **Web Build**: Run `npm run build:web` to generate the web build
2. **Analytics Verification**: Check the browser console for analytics initialization
3. **Real-time Reports**: Use Google Analytics real-time reports to verify tracking

## Privacy Considerations

- **EEA Consent**: The implementation is ready for EEA consent mode setup
- **Data Collection**: Only tracks user interactions, no personal data
- **Opt-out**: Users can disable JavaScript to opt out of tracking

## Next Steps

1. **Verify Installation**: Test the web build to ensure analytics are working
2. **Set Up Goals**: Configure conversion goals in Google Analytics
3. **Custom Dimensions**: Add custom dimensions for dance styles, difficulty levels, etc.
4. **Enhanced Ecommerce**: If applicable, implement enhanced ecommerce tracking
5. **Consent Mode**: Set up EEA consent mode for European users

## Troubleshooting

### Analytics Not Working
- Check if the web build is generated correctly
- Verify the Measurement ID is correct
- Check browser console for JavaScript errors
- Ensure the app is running in web mode

### Missing Data
- Verify the tracking code is being called
- Check Google Analytics real-time reports
- Ensure proper event parameters are passed

## Support

For Google Analytics specific issues, refer to the [Google Analytics Help Center](https://support.google.com/analytics/).
For implementation issues, check the app logs and browser console.
