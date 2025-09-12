import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { useMMKVObject, useMMKVBoolean } from 'react-native-mmkv'
import { OnboardingData, OnboardingContextType, DanceProfile, ConfidenceType, DanceStyleType, MusicTasteType, GoalType } from '@/types/onboarding.types'

// Default onboarding data structure
const defaultOnboardingData: OnboardingData = {
  musicConnection: null,
  danceStyles: [],
  flexibilityLevel: 50, // Default to middle
  confidenceLevel: null,
  musicTaste: [],
  goals: [],
}

// Create context
const OnboardingContext = createContext<OnboardingContextType | null>(null)

interface OnboardingProviderProps {
  children: ReactNode
}

export const OnboardingProvider: React.FC<OnboardingProviderProps> = ({ children }) => {
  const [onboardingData, setOnboardingData] = useMMKVObject<OnboardingData>('onboarding.data')
  const [isOnboardingComplete, setIsOnboardingComplete] = useMMKVBoolean('onboarding.complete')
  const [currentStep, setCurrentStep] = useState(0)

  const totalSteps = 8 // Including intro and final screens (removed recording step)

  // Initialize data if not exists
  const data = onboardingData || defaultOnboardingData
  const isComplete = isOnboardingComplete || false

  const nextStep = useCallback(() => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(prev => prev + 1)
    }
  }, [currentStep, totalSteps])

  const previousStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1)
    }
  }, [currentStep])

  const updateData = useCallback((key: keyof OnboardingData, value: any) => {
    const updatedData = { ...data, [key]: value }
    setOnboardingData(updatedData)
  }, [data, setOnboardingData])

  const generateDanceProfile = useCallback((data: OnboardingData): DanceProfile => {
    // Generate groove based on dance styles and music connection
    let groove = ''
    if (data.danceStyles.includes('afro') && data.musicTaste.includes('afrobeat')) {
      groove = 'Afro-Beat Explorer'
    } else if (data.danceStyles.includes('hip_hop') && data.musicTaste.includes('hip_hop')) {
      groove = 'Hip Hop Specialist'
    } else if (data.danceStyles.includes('house') && data.musicTaste.includes('house')) {
      groove = 'House Movement Master'
    } else if (data.danceStyles.length > 2) {
      groove = 'Multi-Style Dancer'
    } else {
      groove = 'Dance Explorer'
    }

    // Generate focus based on goals
    let focus = ''
    if (data.goals.includes('get_fit') && data.goals.includes('learn_steps')) {
      focus = 'Fitness + Flow'
    } else if (data.goals.includes('master_choreo')) {
      focus = 'Choreography Mastery'
    } else if (data.goals.includes('explore_styles')) {
      focus = 'Style Exploration'
    } else {
      focus = 'Fun & Movement'
    }

    // Generate skill level based on confidence and flexibility
    let skillLevel: 'beginner' | 'explorer' | 'pro' = 'beginner'
    if (data.confidenceLevel === 'wild' && data.flexibilityLevel > 70) {
      skillLevel = 'pro'
    } else if (data.confidenceLevel === 'fun' || data.flexibilityLevel > 50) {
      skillLevel = 'explorer'
    }

    // Generate starter track recommendation
    let starterTrack = 'Beginner Freestyle Flow'
    if (data.danceStyles.includes('hip_hop')) {
      starterTrack = 'Hip Hop Basics Loop'
    } else if (data.danceStyles.includes('house')) {
      starterTrack = 'House Fundamentals'
    } else if (data.danceStyles.includes('afro')) {
      starterTrack = 'Afro Dance Starter'
    }

    return {
      groove,
      energy: data.confidenceLevel || 'fun',
      focus,
      starterTrack,
      skillLevel,
      personalizedRecommendations: {
        danceStyles: data.danceStyles,
        musicGenres: data.musicTaste,
        difficultyLevel: skillLevel === 'pro' ? 80 : skillLevel === 'explorer' ? 60 : 40
      }
    }
  }, [])

  const completeOnboarding = useCallback(() => {
    // Generate the dance profile
    const profile = generateDanceProfile(data)
    const finalData = { ...data, profile }
    
    setOnboardingData(finalData)
    setIsOnboardingComplete(true)
    setCurrentStep(totalSteps - 1) // Go to final screen
  }, [data, generateDanceProfile, setOnboardingData, setIsOnboardingComplete, totalSteps])

  const resetOnboarding = useCallback(() => {
    setOnboardingData(defaultOnboardingData)
    setIsOnboardingComplete(false)
    setCurrentStep(0)
  }, [setOnboardingData, setIsOnboardingComplete])

  const getProgress = useCallback(() => {
    return Math.round((currentStep / (totalSteps - 1)) * 100)
  }, [currentStep, totalSteps])

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: // Intro
        return true
      case 1: // Music Connection
        return !!data.musicConnection
      case 2: // Dance Style
        return data.danceStyles.length > 0
      case 3: // Flexibility
        return true // Slider always has a value
      case 4: // Confidence
        return !!data.confidenceLevel
      case 5: // Music Taste
        return data.musicTaste.length > 0
      case 6: // Goals (moved up from case 7)
        return data.goals.length > 0
      case 7: // Final (moved up from case 8)
        return true
      default:
        return false
    }
  }, [currentStep, data])

  const value: OnboardingContextType = {
    currentStep,
    totalSteps,
    onboardingData: data,
    isComplete,
    nextStep,
    previousStep,
    updateData,
    completeOnboarding,
    resetOnboarding,
    getProgress,
    canProceed,
  }

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  )
}

export const useOnboarding = (): OnboardingContextType => {
  const context = useContext(OnboardingContext)
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider')
  }
  return context
}
