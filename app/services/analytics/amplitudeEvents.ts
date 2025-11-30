/**
 * Amplitude Analytics Events
 * Tracking for specific user engagement metrics
 */

import { trackEvent } from './amplitude'

// ============================================================================
// Event Names
// ============================================================================

export const Events = {
  // Auth
  LOGIN_CLICK: 'user_login_click',
  LOGIN_COMPLETE: 'user_login_complete',
  LOGIN_FAILED: 'user_login_failed',
  SIGNUP_CLICK: 'user_signup_click',
  SIGNUP_COMPLETE: 'user_signup_complete',
  SIGNUP_FAILED: 'user_signup_failed',

  // Video Reel
  REEL_SWIPE: 'reel_swipe',

  // Recording
  RECORDING_CLICK: 'recording_click',
  RECORDING_START: 'recording_start',
  RECORDING_COMPLETE: 'recording_complete',
  RECORDING_FAILED: 'recording_failed',

  // AI Recording
  AI_RECORDING_CLICK: 'ai_recording_click',
  AI_RECORDING_START: 'ai_recording_start',
  AI_RECORDING_COMPLETE: 'ai_recording_complete',
  AI_RECORDING_FAILED: 'ai_recording_failed',

  // Retakes
  RETAKE: 'retake',

  // video file Upload
  VIDEO_UPLOAD_CLICK: 'video_upload_click',
  VIDEO_UPLOAD_START: 'video_upload_start',
  VIDEO_UPLOAD_SUCCESS: 'video_upload_success',
  VIDEO_UPLOAD_FAILED: 'video_upload_failed',

  // Link Upload
  LINK_UPLOAD_CLICK: 'link_upload_click',
  LINK_UPLOAD_START: 'link_upload_start',
  LINK_UPLOAD_SUCCESS: 'link_upload_success',
  LINK_UPLOAD_FAILED: 'link_upload_failed',

  // Rhythm Sense
  RHYTHM_SENSE_CLICK: 'rhythm_sense_click',
  RHYTHM_SENSE_START: 'rhythm_sense_start',
  RHYTHM_SENSE_COMPLETE: 'rhythm_sense_complete',

  // Learn Button
  LEARN_BUTTON_CLICK: 'learn_button_click',
} as const

// ============================================================================
// Analytics Functions
// ============================================================================

export const Analytics = {
  // ========== Auth ==========
  loginClick(method: string, source?: string) {
    trackEvent(Events.LOGIN_CLICK, { method, source })
  },

  loginComplete(method: string, userId: string) {
    trackEvent(Events.LOGIN_COMPLETE, { method, user_id: userId })
  },

  loginFailed(method: string, error: string) {
    trackEvent(Events.LOGIN_FAILED, { method, error })
  },

  signupClick(method: string, source?: string) {
    trackEvent(Events.SIGNUP_CLICK, { method, source })
  },

  signupComplete(method: string, userId: string) {
    trackEvent(Events.SIGNUP_COMPLETE, { method, user_id: userId })
  },

  signupFailed(method: string, error: string) {
    trackEvent(Events.SIGNUP_FAILED, { method, error })
  },

  // ========== Video Reel ==========
  reelSwipe(direction: 'up' | 'down', videoId: string, index: number) {
    trackEvent(Events.REEL_SWIPE, { direction, video_id: videoId, index })
  },

  // ========== Recording ==========
  recordingClick(context: string, source?: string) {
    trackEvent(Events.RECORDING_CLICK, { context, source })
  },

  recordingStart(context: string, danceId?: string) {
    trackEvent(Events.RECORDING_START, { context, dance_id: danceId })
  },

  recordingComplete(durationMs: number, context: string) {
    trackEvent(Events.RECORDING_COMPLETE, { duration_ms: durationMs, context })
  },

  recordingFailed(error: string, context: string) {
    trackEvent(Events.RECORDING_FAILED, { error, context })
  },

  // ========== AI Recording ==========
  aiRecordingClick(source?: string) {
    trackEvent(Events.AI_RECORDING_CLICK, { source })
  },

  aiRecordingStart(danceId?: string) {
    trackEvent(Events.AI_RECORDING_START, { dance_id: danceId })
  },

  aiRecordingComplete(score?: number, durationMs?: number) {
    trackEvent(Events.AI_RECORDING_COMPLETE, { score, duration_ms: durationMs })
  },

  aiRecordingFailed(error: string) {
    trackEvent(Events.AI_RECORDING_FAILED, { error })
  },

  // ========== Retakes ==========
  retake(attemptNumber: number, context: string) {
    trackEvent(Events.RETAKE, { attempt: attemptNumber, context })
  },

  // ========== Upload ==========
  videoUploadClick(source?: string) {
    trackEvent(Events.VIDEO_UPLOAD_CLICK, { source })
  },

  videoUploadStart(fileSize: number) {
    trackEvent(Events.VIDEO_UPLOAD_START, { file_size: fileSize })
  },

  videoUploadSuccess(fileSize: number, uploadTimeMs: number) {
    trackEvent(Events.VIDEO_UPLOAD_SUCCESS, { file_size: fileSize, upload_time_ms: uploadTimeMs })
  },

  videoUploadFailed(error: string, fileSize: number) {
    trackEvent(Events.VIDEO_UPLOAD_FAILED, { error, file_size: fileSize })
  },

  linkUploadClick(source?: string) {
    trackEvent(Events.LINK_UPLOAD_CLICK, { source })
  },

  linkUploadStart(url: string) {
    trackEvent(Events.LINK_UPLOAD_START, { url })
  },

  linkUploadSuccess(url: string) {
    trackEvent(Events.LINK_UPLOAD_SUCCESS, { url })
  },

  linkUploadFailed(error: string, url: string) {
    trackEvent(Events.LINK_UPLOAD_FAILED, { error, url })
  },

  // ========== Rhythm Sense ==========
  rhythmSenseClick(source?: string) {
    trackEvent(Events.RHYTHM_SENSE_CLICK, { source })
  },

  rhythmSenseStart(source?: string) {
    trackEvent(Events.RHYTHM_SENSE_START, { source })
  },

  rhythmSenseComplete(score: number, durationMs: number) {
    trackEvent(Events.RHYTHM_SENSE_COMPLETE, { score, duration_ms: durationMs })
  },

  // ========== Learn Button ==========
  learnButtonClick(videoId?: string, source?: string) {
    trackEvent(Events.LEARN_BUTTON_CLICK, { video_id: videoId, source })
  },
}

export default Analytics
