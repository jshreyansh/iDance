import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { useMMKVObject, useMMKVBoolean } from 'react-native-mmkv'
import { 
  EnhancedOnboardingData, 
  EnhancedOnboardingContextType, 
  GoalType,
  ObstacleType,
  MusicGenreType,
  ComfortLevelType,
  TimeCommitmentType,
  DynamicValueProps,
  PersonalizedPlan
} from '@/types/onboarding.types'
import { saveOnboardingData } from '@/infra/api/endpoints/onboarding.api'
import { getTemporarySessionId } from '@/utils/temporarySessionId'

// Default enhanced onboarding data structure
const defaultEnhancedOnboardingData: EnhancedOnboardingData = {
  name: '',
  goals: [],
  obstacles: [],
  comfortLevel: null,
  musicPreferences: [],
  timeCommitment: null,
  wantsReminders: false,
  hasCommitted: false,
}

// Create context
const EnhancedOnboardingContext = createContext<EnhancedOnboardingContextType | null>(null)

interface EnhancedOnboardingProviderProps {
  children: ReactNode
}

export const EnhancedOnboardingProvider: React.FC<EnhancedOnboardingProviderProps> = ({ children }) => {
  const [onboardingData, setOnboardingData] = useMMKVObject<EnhancedOnboardingData>('enhanced_onboarding.data')
  const [isOnboardingComplete, setIsOnboardingComplete] = useMMKVBoolean('enhanced_onboarding.complete')
  const [currentStep, setCurrentStep] = useState(0)

  const totalSteps = 13 // Enhanced flow with 13 screens (added name input screen)

  // Initialize data if not exists
  const data = onboardingData || defaultEnhancedOnboardingData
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

  const updateData = useCallback((key: keyof EnhancedOnboardingData, value: any) => {
    const updatedData = { ...data, [key]: value }
    setOnboardingData(updatedData)
  }, [data, setOnboardingData])

  const updateName = useCallback((name: string) => {
    updateData('name', name)
  }, [updateData])

  const toggleGoal = useCallback((goal: GoalType) => {
    const currentGoals = data.goals || []
    const newGoals = currentGoals.includes(goal)
      ? currentGoals.filter(g => g !== goal)
      : [...currentGoals, goal]
    updateData('goals', newGoals)
  }, [data.goals, updateData])

  const toggleObstacle = useCallback((obstacle: ObstacleType) => {
    const currentObstacles = data.obstacles || []
    const newObstacles = currentObstacles.includes(obstacle)
      ? currentObstacles.filter(o => o !== obstacle)
      : [...currentObstacles, obstacle]
    updateData('obstacles', newObstacles)
  }, [data.obstacles, updateData])

  const toggleMusicGenre = useCallback((genre: MusicGenreType) => {
    const currentGenres = data.musicPreferences || []
    const newGenres = currentGenres.includes(genre)
      ? currentGenres.filter(g => g !== genre)
      : [...currentGenres, genre]
    updateData('musicPreferences', newGenres)
  }, [data.musicPreferences, updateData])

  const generateValueProps = useCallback((): DynamicValueProps => {
    return {
      isBeginner: data.comfortLevel === 'total_beginner',
      isShy: data.obstacles.includes('feel_shy'),
      hasFitnessGoal: data.goals.includes('burn_calories'),
      hasStyleGoal: data.goals.includes('improve_style'),
      hasConfidenceGoal: data.goals.includes('build_confidence'),
      timeCommitment: data.timeCommitment || '5min'
    }
  }, [data])

  const generatePersonalizedPlan = useCallback((): PersonalizedPlan => {
    const { isBeginner, hasFitnessGoal, hasStyleGoal, timeCommitment } = generateValueProps()
    
    // Generate steps based on comfort level and goals
    let stepsToLearn: string[] = []
    if (isBeginner) {
      stepsToLearn = ['Basic Step Touch', 'Simple Bounce', 'Side Step']
    } else if (hasStyleGoal) {
      stepsToLearn = ['Hip Hop Bounce', 'House Step', 'Afro Groove']
    } else {
      stepsToLearn = ['Freestyle Flow', 'Body Wave', 'Rhythm Tap']
    }

    // Generate mini choreo based on music preferences
    let miniChoreo = 'Beginner Flow Sequence'
    if (data.musicPreferences.includes('bollywood')) {
      miniChoreo = 'Bollywood Beats Mini'
    } else if (data.musicPreferences.includes('hip_hop')) {
      miniChoreo = 'Hip Hop Starter Pack'
    } else if (data.musicPreferences.includes('house')) {
      miniChoreo = 'House Groove Basics'
    }

    // Generate fitness track if fitness goal selected
    let fitnessTrack: string | undefined
    if (hasFitnessGoal) {
      fitnessTrack = timeCommitment === '5min' ? '5-min Cardio Dance' : '10-min Full Body Groove'
    }

    // Set targets based on time commitment
    const streakTarget = timeCommitment === '5min' ? 7 : timeCommitment === '10min' ? 14 : 30
    const xpTarget = timeCommitment === '5min' ? 100 : timeCommitment === '10min' ? 200 : 500

    return {
      stepsToLearn,
      miniChoreo,
      fitnessTrack,
      streakTarget,
      xpTarget,
      unlockedContent: ['Day 1 Basics', 'Welcome Video', 'First Achievement Badge']
    }
  }, [data, generateValueProps])

  const completeOnboarding = useCallback(async () => {
    // Generate dynamic value props and personalized plan
    const valueProps = generateValueProps()
    const personalizedPlan = generatePersonalizedPlan()
    
    const finalData = { 
      ...data, 
      dynamicValueProps: valueProps,
      personalizedPlan,
      hasCommitted: true
    }
    
    setOnboardingData(finalData)
    setIsOnboardingComplete(true)
    
    // Save onboarding data to backend
    try {
      const temporarySessionId = getTemporarySessionId()
      console.log('💾 Saving onboarding data with session ID:', temporarySessionId)
      await saveOnboardingData(finalData, temporarySessionId)
      console.log('✅ Onboarding data saved successfully')
    } catch (error: any) {
      console.error('❌ Failed to save onboarding data:', error)
      // Don't block user flow if save fails - data will be saved on auth attempt
      // Error handling: If save fails, we'll retry when user signs up/logs in
    }
    
    setCurrentStep(totalSteps - 1) // Go to final screen
  }, [data, generateValueProps, generatePersonalizedPlan, setOnboardingData, setIsOnboardingComplete, totalSteps])

  const resetOnboarding = useCallback(() => {
    setOnboardingData(defaultEnhancedOnboardingData)
    setIsOnboardingComplete(false)
    setCurrentStep(0)
  }, [setOnboardingData, setIsOnboardingComplete])

  const getProgress = useCallback(() => {
    // Calculate progress excluding welcome screen (step 0)
    // Progress is shown from step 1 to step 11 (10 steps total)
    if (currentStep === 0) return 0 // Welcome screen
    return Math.round((currentStep / (totalSteps - 1)) * 100)
  }, [currentStep, totalSteps])

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: // Welcome
        return true
      case 1: // Goals
        return data.goals.length > 0
      case 2: // Social Proof (new screen)
        return true
      case 3: // Obstacles
        return data.obstacles.length > 0
      case 4: // Name Input
        return data.name.trim().length > 0
      case 5: // Comfort Level
        return data.comfortLevel !== null
      case 6: // Music Genre
        return data.musicPreferences.length > 0
      case 7: // Time Commitment
        return data.timeCommitment !== null
      case 8: // Dynamic Value Proposition
        return true
      case 9: // Motivation Layer
        return true
      case 10: // Commitment Screen
        return data.hasCommitted
      case 11: // Loading
        return true
      case 12: // Day-1 Plan
        return true
      default:
        return false
    }
  }, [currentStep, data])

  const value: EnhancedOnboardingContextType = {
    currentStep,
    totalSteps,
    onboardingData: data,
    isComplete,
    nextStep,
    previousStep,
    updateData,
    updateName,
    toggleGoal,
    toggleObstacle,
    toggleMusicGenre,
    completeOnboarding,
    resetOnboarding,
    getProgress,
    canProceed,
    generateValueProps,
    generatePersonalizedPlan,
  }

  return (
    <EnhancedOnboardingContext.Provider value={value}>
      {children}
    </EnhancedOnboardingContext.Provider>
  )
}

export const useEnhancedOnboarding = (): EnhancedOnboardingContextType => {
  const context = useContext(EnhancedOnboardingContext)
  if (!context) {
    throw new Error('useEnhancedOnboarding must be used within an EnhancedOnboardingProvider')
  }
  return context
}

