export interface DanceStyle {
  id: string
  name: string
  description: string
  backgroundColor: string
  gradientColors?: string[]
  imageUrl: string
  iconName?: string
  category: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  popularity: number
}

export interface DanceCategory {
  id: string
  name: string
  description: string
}

export interface DanceStyleDetail {
  id: string
  name: string
  description: string
  backgroundColor: string
  gradientColors?: string[]
  imageUrl: string
  category: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  popularity: number
  tabs: DanceStyleTab[]
}

export interface DanceStyleTab {
  id: string
  title: string
  icon: string
  content: DanceStyleTabContent
}

export interface DanceStyleTabContent {
  type: 'text' | 'list' | 'steps' | 'video' | 'gallery' | 'pioneers'
  data: any
} 