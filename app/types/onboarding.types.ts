// Enhanced Onboarding Types for DanSync

export type GoalType = 
  | 'learn_from_scratch'
  | 'burn_calories'
  | 'improve_style'
  | 'learn_choreographies'
  | 'build_confidence'
  | 'have_fun'
  | 'other'

export type ObstacleType = 
  | 'dont_know_start'
  | 'feel_shy'
  | 'cant_stay_consistent'
  | 'no_time'
  | 'get_bored'
  | 'no_choreographies'
  | 'rhythm_difficulty'
  | 'none'

export type ComfortLevelType = 
  | 'total_beginner'
  | 'know_few_steps'
  | 'follow_choreos'
  | 'intermediate'
    

export type MusicGenreType = 
  | 'bollywood'
  | 'hip_hop'
  | 'house'
  | 'afro'
  | 'latin'
  | 'kpop'
  | 'mix_everything'

export type TimeCommitmentType = 
  | '5min'
  | '10min'
  | '15min'
  | '20min_plus'

export interface PersonalizedPlan {
  stepsToLearn: string[]
  miniChoreo: string
  fitnessTrack?: string
  streakTarget: number
  xpTarget: number
  unlockedContent: string[]
}

export interface DynamicValueProps {
  isBeginner: boolean
  isShy: boolean
  hasFitnessGoal: boolean
  hasStyleGoal: boolean
  hasConfidenceGoal: boolean
  timeCommitment: TimeCommitmentType
}

export interface EnhancedOnboardingData {
  // Basic info
  name: string
  
  // Goals & obstacles
  goals: GoalType[]
  obstacles: ObstacleType[]
  
  // Personalization
  comfortLevel: ComfortLevelType | null
  musicPreferences: MusicGenreType[]
  timeCommitment: TimeCommitmentType | null
  
  // Motivation & habits
  wantsReminders: boolean
  hasCommitted: boolean
  
  // Generated content
  personalizedPlan?: PersonalizedPlan
  dynamicValueProps?: DynamicValueProps
}

export interface EnhancedOnboardingContextType {
  currentStep: number
  totalSteps: number
  onboardingData: EnhancedOnboardingData
  isComplete: boolean
  minStep?: number // Minimum step user can go back to (for authenticated flow)
  
  // Navigation
  nextStep: () => void
  previousStep: () => void
  
  // Data updates
  updateData: (key: keyof EnhancedOnboardingData, value: any) => void
  updateName: (name: string) => void
  toggleGoal: (goal: GoalType) => void
  toggleObstacle: (obstacle: ObstacleType) => void
  toggleMusicGenre: (genre: MusicGenreType) => void
  
  // Flow control
  skipStep: () => void
  completeOnboarding: () => void
  resetOnboarding: () => void
  getProgress: () => number
  canProceed: () => boolean
  
  // Dynamic content generation
  generateValueProps: () => DynamicValueProps
  generatePersonalizedPlan: () => PersonalizedPlan
}

// Screen-specific props interface
export interface EnhancedOnboardingScreenProps {
  onNext: () => void
  onPrevious: () => void
  onUpdate: (key: keyof EnhancedOnboardingData, value: any) => void
  currentData: EnhancedOnboardingData
  canProceed: boolean
  onSkip?: () => void
  onSkipToLogin?: () => void
}

// Option card interface for reusable components
export interface OnboardingOption {
  id: string
  label: string
  emoji?: string
  icon?: string
  description: string
  color?: string
}

// Legacy types for backward compatibility (will be removed)
export type MusicConnectionType = 'head_nod' | 'foot_tap' | 'full_body' | 'just_listen'
export type DanceStyleType = 'hip_hop' | 'house' | 'afro' | 'ballet' | 'bollywood' | 'freestyle'
export type ConfidenceType = 'shy' | 'fun' | 'wild'
export type MusicTasteType = 'hip_hop' | 'house' | 'afrobeat' | 'latin' | 'electronic' | 'pop'

export interface OnboardingData {
  musicConnection: MusicConnectionType | null
  danceStyles: DanceStyleType[]
  flexibilityLevel: number
  confidenceLevel: ConfidenceType | null
  musicTaste: MusicTasteType[]
  goals: GoalType[]
  profile?: DanceProfile
}

export interface DanceProfile {
  groove: string
  energy: ConfidenceType
  focus: string
  starterTrack: string
  skillLevel: 'beginner' | 'explorer' | 'pro'
  personalizedRecommendations: {
    danceStyles: DanceStyleType[]
    musicGenres: MusicTasteType[]
    difficultyLevel: number
  }
}

export interface OnboardingContextType {
  currentStep: number
  totalSteps: number
  onboardingData: OnboardingData
  isComplete: boolean
  nextStep: () => void
  previousStep: () => void
  updateData: (key: keyof OnboardingData, value: any) => void
  completeOnboarding: () => void
  resetOnboarding: () => void
  getProgress: () => number
  canProceed: () => boolean
}

// API Response Types for Onboarding Migration
export type OnboardingMigrationStatus = 
  | 'migrated' 
  | 'already_exists' 
  | 'not_found' 
  | 'not_provided' 
  | 'user_is_guest'

export interface OnboardingSaveResponse {
  success: boolean
  message: string
  temporary_session_id: string
  expiresAt: string
  createdAt: string
}

export interface OnboardingMigrationResponse {
  onboarding_migrated: boolean
  onboarding_status: OnboardingMigrationStatus
  onboarding_message: string
}

export interface OnboardingGetResponse {
  found: boolean
  data: EnhancedOnboardingData | null
  migrated: boolean
  migratedToUserId: string | null
  message: string
}