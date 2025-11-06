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
import { saveOnboardingData, updateOnboardingData } from '@/infra/api/endpoints/onboarding.api'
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
  // Optional props for authenticated flow
  initialData?: EnhancedOnboardingData
  initialStep?: number
  isAuthenticatedFlow?: boolean
  minStep?: number // Minimum step user can go back to (prevents going back beyond this)
}

export const EnhancedOnboardingProvider: React.FC<EnhancedOnboardingProviderProps> = ({ 
  children,
  initialData,
  initialStep,
  isAuthenticatedFlow = false,
  minStep = 0 // Default to 0 (allow going back to welcome screen in unauthenticated flow)
}) => {
  const [onboardingData, setOnboardingData] = useMMKVObject<EnhancedOnboardingData>('enhanced_onboarding.data')
  const [isOnboardingComplete, setIsOnboardingComplete] = useMMKVBoolean('enhanced_onboarding.complete')
  const [currentStep, setCurrentStep] = useState(initialStep ?? 0)
  const [isAuthFlow, setIsAuthFlow] = useState(isAuthenticatedFlow)
  // Local state for authenticated flow (to avoid MMKV writes)
  const [authFlowData, setAuthFlowData] = useState<EnhancedOnboardingData | undefined>(initialData)

  const totalSteps = 10 // Enhanced flow with 10 screens (NameInput, DynamicValueProposition, and MotivationLayer commented out)

  // Initialize data: use authFlowData if in authenticated flow, otherwise use MMKV or default
  const data = isAuthenticatedFlow && authFlowData 
    ? authFlowData 
    : (onboardingData || defaultEnhancedOnboardingData)
  const isComplete = isOnboardingComplete || false

  // Update step if initialStep changes (for authenticated flow)
  React.useEffect(() => {
    if (isAuthenticatedFlow && initialStep !== undefined) {
      setCurrentStep(initialStep)
    }
  }, [isAuthenticatedFlow, initialStep])

  // Update authFlowData when initialData changes
  React.useEffect(() => {
    if (isAuthenticatedFlow && initialData) {
      setAuthFlowData(initialData)
    }
  }, [isAuthenticatedFlow, initialData])

  const nextStep = useCallback(() => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(prev => prev + 1)
    }
  }, [currentStep, totalSteps])

  const previousStep = useCallback(() => {
    // Prevent going back beyond minStep
    if (currentStep > minStep) {
      setCurrentStep(prev => prev - 1)
    }
  }, [currentStep, minStep])

  const updateData = useCallback((key: keyof EnhancedOnboardingData, value: any) => {
    const updatedData = { ...data, [key]: value }
    if (isAuthFlow) {
      // Authenticated flow: update local state
      setAuthFlowData(updatedData)
    } else {
      // Unauthenticated flow: update MMKV
      setOnboardingData(updatedData)
    }
  }, [data, setOnboardingData, isAuthFlow])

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

  const skipStep = useCallback(async () => {
    // Save partial onboarding data to backend (current data + null for remaining fields)
    try {
      if (isAuthFlow) {
        // Authenticated flow: use updateOnboardingData
        console.log('⏭️ Skipping step - updating onboarding data (authenticated)')
        await updateOnboardingData(data, true) // true = isPartial
        console.log('✅ Partial onboarding data updated successfully')
      } else {
        // Unauthenticated flow: use saveOnboardingData with temporary_session_id
        const temporarySessionId = getTemporarySessionId()
        console.log('⏭️ Skipping step - saving partial onboarding data with session ID:', temporarySessionId)
        await saveOnboardingData(data, temporarySessionId, true) // true = isPartial
        console.log('✅ Partial onboarding data saved successfully')
      }
    } catch (error: any) {
      console.error('❌ Failed to save/update partial onboarding data:', error)
      // Don't block user flow if save fails
    }
    
    // Move to next step
    nextStep()
  }, [data, nextStep, isAuthFlow])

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
    
    // Only update MMKV if not in authenticated flow (to avoid overwriting server data)
    if (!isAuthFlow) {
      setOnboardingData(finalData)
      setIsOnboardingComplete(true)
    }
    
    // Save/update onboarding data to backend
    try {
      if (isAuthFlow) {
        // Authenticated flow: use updateOnboardingData
        console.log('💾 Updating onboarding data (authenticated)')
        await updateOnboardingData(finalData, false) // false = complete update
        console.log('✅ Onboarding data updated successfully')
      } else {
        // Unauthenticated flow: use saveOnboardingData with temporary_session_id
        const temporarySessionId = getTemporarySessionId()
        console.log('💾 Saving onboarding data with session ID:', temporarySessionId)
        await saveOnboardingData(finalData, temporarySessionId, false) // false = complete save
        console.log('✅ Onboarding data saved successfully')
      }
    } catch (error: any) {
      console.error('❌ Failed to save/update onboarding data:', error)
      // Don't block user flow if save fails
    }
    
    // Only go to final screen (Day1PlanScreen) in unauthenticated flow
    // In authenticated flow, we'll navigate directly back to MyPlanScreen
    if (!isAuthFlow) {
      setCurrentStep(totalSteps - 1) // Go to final screen (Day1PlanScreen)
    }
  }, [data, generateValueProps, generatePersonalizedPlan, setOnboardingData, setIsOnboardingComplete, totalSteps, isAuthFlow])

  const resetOnboarding = useCallback(() => {
    setOnboardingData(defaultEnhancedOnboardingData)
    setIsOnboardingComplete(false)
    setCurrentStep(0)
  }, [setOnboardingData, setIsOnboardingComplete])

  const getProgress = useCallback(() => {
    // Calculate progress excluding welcome screen (step 0)
    // Progress is shown from step 1 to step 9 (9 steps total)
    if (currentStep === 0) return 0 // Welcome screen
    return Math.round((currentStep / (totalSteps - 1)) * 100)
  }, [currentStep, totalSteps])

  const canProceed = useCallback(() => {
    switch (currentStep) {
      case 0: // Welcome
        return true
      case 1: // Goals
        return data.goals.length > 0
      case 2: // Social Proof
        return true
      case 3: // Obstacles
        return data.obstacles.length > 0
      // case 4: // Name Input - Commented out
      //   return data.name.trim().length > 0
      case 4: // Comfort Level
        return data.comfortLevel !== null
      case 5: // Music Genre
        return data.musicPreferences.length > 0
      case 6: // Time Commitment
        return data.timeCommitment !== null
      // case 8: // Dynamic Value Proposition - Commented out
      //   return true
      // case 9: // Motivation Layer - Commented out
      //   return true
      case 7: // Commitment Screen
        return data.hasCommitted
      case 8: // Loading
        return true
      case 9: // Day-1 Plan
        return true
      default:
        return false
    }
  }, [currentStep, data])

  const value: EnhancedOnboardingContextType = {
    currentStep,
    totalSteps,
    onboardingData: data,
    minStep, // Expose minStep so screens can check if back button should be shown
    isComplete,
    nextStep,
    previousStep,
    updateData,
    updateName,
    toggleGoal,
    toggleObstacle,
    toggleMusicGenre,
    skipStep,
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

