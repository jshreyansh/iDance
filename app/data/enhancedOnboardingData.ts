import { 
  GoalType, 
  ObstacleType, 
  MusicGenreType, 
  ComfortLevelType, 
  TimeCommitmentType,
  OnboardingOption 
} from '@/types/onboarding.types'

// Goal options with premium styling
export const goalOptions: OnboardingOption[] = [
  {
    id: 'learn_from_scratch',
    label: 'Learn to Dance from Scratch',
    icon: 'eco',
    description: 'Start your dance journey with solid foundations',
    color: '#10B981' // Emerald
  },
  {
    id: 'improve_style',
    label: 'Improve My Style or Level Up',
    icon: 'bolt',
    description: 'Take your moves to the next level',
    color: '#8B5CF6' // Purple
  },
  {
    id: 'understand_rhytm',
    label: 'Improve music understanding',
    icon: 'music-note',
    description: 'Master musicality and rhtyhm understanding',
    color: '#FF385C' // Purple
  },
  {
    id: 'burn_calories',
    label: 'Burn Calories & Get Fitter',
    icon: 'local-fire-department',
    description: 'Dance your way to fitness and health',
    color: '#F59E0B' // Amber
  },
  
  {
    id: 'learn_choreographies',
    label: 'Learn Choreographies I Love',
    icon: 'movie',
    description: 'Master iconic dance routines',
    color: '#EF4444' // Red
  },
  {
    id: 'build_confidence',
    label: 'Build Confidence on Dance Floor',
    icon: 'auto-awesome',
    description: 'Feel confident expressing yourself',
    color: '#06B6D4' // Cyan
  },
  {
    id: 'have_fun',
    label: 'Just Want to Have Fun',
    icon: 'celebration',
    description: 'Pure joy and entertainment',
    color: '#EC4899' // Pink
  },
  {
    id: 'other',
    label: 'Other',
    icon: 'auto-awesome',
    description: 'I have different goals in mind',
    color: '#6B7280' // Gray
  }
]

// Obstacle options
export const obstacleOptions: OnboardingOption[] = [
  
  {
    id: 'no_time',
    label: "I don't have time",
    icon: 'schedule',
    description: 'Busy schedule prevents practice',
    color: '#FF385C'
  },
  {
    id: 'rhythm_difficulty',
    label: 'I find rhythm and music hard to grasp',
    icon: 'music-note',
    description: 'Struggle with beats and patterns',
    color: '#8B5CF6'
  },
  {
    id: 'no_choreographies',
    label: "I don't have choreographies to practice",
    icon: 'theater-comedy',
    description: 'Need structured content to follow',
    color: '#10B981'
  },
  {
    id: 'dont_know_start',
    label: "I don't know where to start",
    icon: 'psychology',
    description: 'Feeling overwhelmed by choices',
    color: '#F59E0B'
  },
  {
    id: 'feel_shy',
    label: 'I feel shy or awkward',
    icon: 'sentiment-dissatisfied',
    description: 'Self-consciousness holds me back',
    color: '#EC4899'
  },
  {
    id: 'cant_stay_consistent',
    label: "I can't stay consistent",
    icon: 'trending-up',
    description: 'Struggling with regular practice',
    color: '#EF4444'
  },
  
  {
    id: 'get_bored',
    label: 'I get bored easily',
    icon: 'bedtime',
    description: 'Need variety and engagement',
    color: '#06B6D4'
  },
  
  {
    id: 'none',
    label: 'None of these',
    icon: 'fitness-center',
    description: "I'm ready to dance!",
    color: '#059669'
  }
]

// Comfort level options
export const comfortLevelOptions: OnboardingOption[] = [
  {
    id: 'total_beginner',
    label: 'Total Beginner',
    icon: 'child-care',
    description: 'Never danced before, ready to start',
    color: '#10B981'
  },
  {
    id: 'know_few_steps',
    label: 'Know a Few Steps',
    icon: 'park',
    description: 'Have some basic moves down',
    color: '#F59E0B'
  },
  {
    id: 'follow_choreos',
    label: 'Can Follow Choreographies',
    icon: 'track-changes',
    description: 'Comfortable learning routines',
    color: '#8B5CF6'
  },
  {
    id: 'intermediate',
    label: 'Intermediate Dancer',
    icon: 'bolt',
    description: 'Experienced and looking to grow',
    color: '#EF4444'
  }
  ,
  {
    id: 'Professional Dancer',
    label: 'Professional Dancer',
    icon: 'auto-awesome',
    description: 'Experienced and looking to grow',
    color: '#EF4444'
  }
  ,
  {
    id: 'OG',
    label: 'OG',
    icon: 'music-note',
    description: 'Experienced and looking to grow',
    color: '#EF4444'
  }

]

// Music genre options
export const musicGenreOptions: OnboardingOption[] = [
  {
    id: 'bollywood',
    label: 'Bollywood',
    icon: 'music-note',
    description: 'Vibrant Indian cinema beats',
    color: '#F59E0B'
  },
  {
    id: 'party_hop',
    label: 'Party Moves',
    icon: 'music-note',
    description: 'Urban street style rhythms',
    color: '#EF4444'
  },
  {
    id: 'trendy',
    label: 'Trendy Steps',
    icon: 'music-note',
    description: 'Korean pop choreography',
    color: '#06B6D4'
  },
  {
    id: 'hip_hop',
    label: 'Hip-Hop',
    icon: 'music-note',
    description: 'Urban street style rhythms',
    color: '#EF4444'
  },
  {
    id: 'house',
    label: 'House',
    icon: 'music-note',
    description: 'Electronic four-on-the-floor',
    color: '#8B5CF6'
  },
  {
    id: 'afro',
    label: 'Afro',
    icon: 'music-note',
    description: 'African cultural rhythms',
    color: '#10B981'
  },
  
  {
    id: 'contemprory',
    label: 'Contemprory',
    icon: 'music-note',
    description: 'Korean pop choreography',
    color: '#06B6D4'
  },
  {
    id: 'ballet',
    label: 'Ballet',
    icon: 'music-note',
    description: 'Korean pop choreography',
    color: '#06B6D4'
  },
  {
    id: 'classical',
    label: 'Indian Classical',
    icon: 'music-note',
    description: 'Korean pop choreography',
    color: '#06B6D4'
  },

  {
    id: 'latin',
    label: 'Latin',
    icon: 'music-note',
    description: 'Salsa, bachata, reggaeton',
    color: '#EC4899'
  },
  {
    id: 'kpop',
    label: 'K-Pop',
    icon: 'music-note',
    description: 'Korean pop choreography',
    color: '#06B6D4'
  },
  {
    id: 'mix_everything',
    label: 'Mix of Everything',
    icon: 'music-note',
    description: 'I love variety in music',
    color: '#6366F1'
  }
]

// Time commitment options
export const timeCommitmentOptions: OnboardingOption[] = [
  {
    id: '5min',
    label: '5 minutes',
    icon: 'coffee',
    description: 'Casual - Quick daily groove',
    color: '#10B981'
  },
  {
    id: '10min',
    label: '10 minutes',
    icon: 'bolt',
    description: 'Steady - Focused learning',
    color: '#F59E0B'
  },
  {
    id: '15min',
    label: '15 minutes',
    icon: 'track-changes',
    description: 'Quick learner - Solid progress',
    color: '#8B5CF6'
  },
  {
    id: '20min_plus',
    label: '20+ minutes',
    icon: 'local-fire-department',
    description: 'All in - Maximum growth',
    color: '#EF4444'
  }
]

// Dynamic value proposition templates
export const valuePropositionTemplates = {
  beginner_shy: {
    title: "We'll help you dance with confidence",
    benefits: [
      "Learn foundational grooves step by step",
      "Build confidence with short choreos you can use anywhere", 
      "Practice in private, no judgment"
    ],
    highlight: "Start shy, dance proud"
  },
  fitness_focused: {
    title: "Transform fitness into fun",
    benefits: [
      "Burn calories while grooving to your favorite tracks",
      "Progress from 5-min warm-up routines to 20-min sweat sessions",
      "Track your streaks & calories burned"
    ],
    highlight: "Fitness that doesn't feel like work"
  },
  style_focused: {
    title: "Unlock your signature style",
    benefits: [
      "Unlock style journeys: Hip-Hop, Bollywood, House, Afro, and more",
      "Learn steps that appear in real choreographies",
      "Level up with challenges & style packs"
    ],
    highlight: "From good to unforgettable"
  },
  confidence_focused: {
    title: "Own every dance floor",
    benefits: [
      "Build unshakeable confidence through guided practice",
      "Master moves that make you feel powerful",
      "Express yourself authentically through movement"
    ],
    highlight: "Feel the music, be the moment"
  },
  fun_focused: {
    title: "Pure joy through movement",
    benefits: [
      "Dance to beats that make you smile",
      "Discover playful choreographies and freestyle flows",
      "Connect with the joy of self-expression"
    ],
    highlight: "Because dancing should always feel good"
  },
  mixed_goals: {
    title: "Your personalized dance journey",
    benefits: [
      "Customized content blending all your goals",
      "Progressive challenges that grow with you",
      "Variety to keep every session exciting"
    ],
    highlight: "Designed uniquely for you"
  }
}

// Motivation layer data
export const motivationData = {
  scrolling: {
    time: "10 minutes/day scrolling",
    result: "Zero growth",
    icon: "phone-android",
    color: "#6B7280"
  },
  dancing: {
    time: "10 minutes/day dancing",
    result: "Confidence + Fitness + Fun unlocked",
    emoji: "💃",
    color: "#10B981"
  },
  quote: "Research Shows even 10 minutes of dancing can help with Stress , fatigue and Staying fit"
}

// Day-1 plan dummy data based on different user profiles
export const day1PlanTemplates = {
  beginner_bollywood: {
    stepsToLearn: ["Thumka Step", "Basic Bhangra", "Graceful Hands"],
    miniChoreo: "Bollywood Beats Starter",
    fitnessTrack: "5-min Bollywood Cardio",
    streakTarget: 7,
    xpTarget: 100,
    unlockedContent: ["Day 1 Basics", "Welcome Video", "Beginner Badge"],
    welcomeMessage: "Perfect! Your Bollywood journey starts with these foundational moves."
  },
  intermediate_hiphop: {
    stepsToLearn: ["Hip Hop Bounce", "Cross Step", "Body Isolation"],
    miniChoreo: "Urban Flow Sequence",
    fitnessTrack: "10-min Hip Hop Workout",
    streakTarget: 14,
    xpTarget: 200,
    unlockedContent: ["Advanced Basics", "Style Guide", "Hip Hop Explorer Badge"],
    welcomeMessage: "Ready to level up! These moves will add serious style to your flow."
  },
  fitness_house: {
    stepsToLearn: ["House Step", "Jack Move", "Shuffle Basic"],
    miniChoreo: "House Cardio Blast",
    fitnessTrack: "15-min Full Body Groove",
    streakTarget: 21,
    xpTarget: 300,
    unlockedContent: ["Cardio Routines", "Calorie Tracker", "Fitness Warrior Badge"],
    welcomeMessage: "Let's sweat! These high-energy moves will get your heart pumping."
  }
}

