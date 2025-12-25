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

// Library Categories API Types
export interface LibraryCategory {
  id: string
  name: string
  slug: string
  type: string
  description: string
  iconUrl: string
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface LibraryCategoriesResponse {
  items: LibraryCategory[]
  total: number
}

// Library Sessions API Types
export interface LibrarySession {
  id: string
  userId: string
  style: string
  sessionType: string
  highlightText: string
  tags: string[]
  videoUrl: string
  processedVideoURL: string
  videoURL: string
  thumbnailUrl: string
  videoThumbnailUrl: string
  videoDimensions: {
    width: number
    height: number
    aspectRatio: string
    orientation: string
    needsDetection: boolean
  }
  videoDuration: number
  bpm: number | null
  hasBreakdown: boolean
  breakdownId: string | null
  isLibraryContent: boolean
  libraryCategoryIds: {
    style: string[]
  }
  libraryFeatured: boolean
  libraryPromotedAt: string
  createdAt: string
  updatedAt: string
  likesCount: number
  commentsCount: number
}

export interface LibrarySessionsResponse {
  items: LibrarySession[]
  total: number
  page: number
  limit: number
  hasMore: boolean
} 