/**
 * Notification Types
 * 
 * TypeScript interfaces and types for the notification system
 */

export enum NotificationType {
  TRENDING_CHALLENGE = "trending_challenge",
  NEW_VIDEO = "new_video",
  FOLLOW_REQUEST = "follow_request",
  LIKE = "like",
  COMMENT = "comment",
  CHALLENGE_RESULT = "challenge_result",
  RECOMMENDATION = "recommendation",
  SYSTEM = "system",
}

export enum NotificationPriority {
  HIGH = "high",
  NORMAL = "normal",
  LOW = "low",
}

export enum NotificationStatus {
  PENDING = "pending",
  SENT = "sent",
  DELIVERED = "delivered",
  FAILED = "failed",
  READ = "read",
}

export interface NotificationData {
  challenge_id?: string
  video_id?: string
  user_id?: string
  post_id?: string
  deep_link?: string
  extra?: Record<string, any>
}

export interface Notification {
  id: string
  type: NotificationType
  title: string
  body: string
  data?: NotificationData
  status: NotificationStatus
  sent_at?: string
  read_at?: string
  priority: NotificationPriority
}

export interface NotificationPreferences {
  trending_challenges: boolean
  new_videos: boolean
  follow_requests: boolean
  likes_comments: boolean
  challenge_results: boolean
  recommendations: boolean
}

export interface QuietHours {
  enabled: boolean
  start: string // "22:00" format
  end: string // "08:00" format
  timezone: string
}

export interface UserNotificationSettings {
  user_id: string
  enabled: boolean
  preferences: NotificationPreferences
  quiet_hours: QuietHours
  updated_at: string
}

export interface NotificationHistoryResponse {
  notifications: Notification[]
  total: number
  unread_count: number
  has_more: boolean
}

export interface RegisterTokenRequest {
  expo_push_token: string
  platform: "ios" | "android" | "web"
  device_info?: {
    model?: string
    os_version?: string
    app_version?: string
  }
}

export interface UpdatePreferencesRequest {
  enabled?: boolean
  preferences?: NotificationPreferences
  quiet_hours?: QuietHours
}

// Notification response from Expo
export interface ExpoNotificationResponse {
  notification: {
    request: {
      content: {
        title: string
        body: string
        data: NotificationData
      }
    }
  }
  actionIdentifier: string
}
