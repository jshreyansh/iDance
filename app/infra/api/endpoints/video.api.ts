import { api } from '../api'
import { type AsyncJobResponse, resolveAsyncEndpoint } from '../asyncJobs'
import { getToken } from '@/infra/storage/tokenStorage'

export interface TempVideoUploadResponse {
  upload_url?: string | null
  file_key: string
  content_type: string
  expires_in: number
  file_url: string
  temp_id: string
}

type UploadableFile = Blob & { name?: string }

interface UploadTempVideoParams {
  uri?: string
  file?: UploadableFile
  name?: string
  mimeType?: string
  onProgress?: (progress: number) => void
}

const inferExtensionFromName = (name?: string) => {
  if (!name) return 'mp4'
  const parts = name.split('.')
  if (parts.length < 2) return 'mp4'
  return parts.pop()?.toLowerCase() || 'mp4'
}

const inferMimeTypeFromExtension = (ext: string) => {
  switch (ext) {
    case 'mov':
      return 'video/quicktime'
    case 'mp4':
      return 'video/mp4'
    case 'mkv':
      return 'video/x-matroska'
    case 'webm':
      return 'video/webm'
    default:
      return 'video/mp4'
  }
}

// Upload temporary video using new multipart API
export const uploadTempVideo = async ({
  uri,
  file,
  name,
  mimeType,
  onProgress,
}: UploadTempVideoParams): Promise<TempVideoUploadResponse> => {
  if (!uri && !file) {
    throw new Error('No video file provided for upload')
  }

  const token = await getToken()
  if (!token) {
    throw new Error('Authentication token not found. Please log in again.')
  }

  const formData = new FormData()
  const fallbackName = name || `temp-video-${Date.now()}.mp4`

  if (file) {
    // Web: direct File/Blob upload
    const resolvedName = name || (file as any)?.name || fallbackName
    formData.append('file', file as any, resolvedName)
  } else if (uri) {
    // Native: use URI reference
    const inferredExt = inferExtensionFromName(name || uri.split('?')[0])
    const resolvedMime = mimeType || inferMimeTypeFromExtension(inferredExt)
    const normalizedUri = uri.startsWith('file://') ? uri : `file://${uri}`
    formData.append('file', {
      uri: normalizedUri,
      name: name || fallbackName,
      type: resolvedMime,
    } as any)
  }

  const response = await api.post<TempVideoUploadResponse>('/api/s3/upload/temp-video', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
      'Authorization': `Bearer ${token}`,
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const progress = (progressEvent.loaded / progressEvent.total) * 100
        onProgress(progress)
      }
    },
  })

  return response.data
}

interface ScoreOverlayPayload {
  ai_scores: {
    score_history: number[]
    average_score: number
    frame_rate: number
    video_duration: number
  }
}

// Stitch reference and user videos side-by-side
export const stitchVideos = async (
  referenceVideo: {
    url: string
    start_time: number
    end_time: number
    speed: number
  },
  userVideoUrl: string,
  timeoutMs: number = 300000, // 5 minutes default
  userVideoOnly: boolean = false, // Export user video only
  referenceVideoOnly: boolean = false, // Export reference video only
  scoreOverlay?: ScoreOverlayPayload,
  options?: {
    onStatusChange?: (job: AsyncJobResponse<any>) => void
    timeoutMs?: number
  },
) => {
  try {
    // Get authentication token
    const token = await getToken()
    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }
    
    // Ensure all numbers are floats
    const payload = {
      reference_video: {
        url: referenceVideo.url,
        start_time: parseFloat(referenceVideo.start_time.toFixed(2)),
        end_time: parseFloat(referenceVideo.end_time.toFixed(2)),
        speed: parseFloat(referenceVideo.speed.toFixed(2)),
      },
      user_video: {
        url: userVideoUrl,
      },
      reference_video_only: referenceVideoOnly,
      user_video_only: userVideoOnly,
      ...(scoreOverlay ? { score_overlay: scoreOverlay } : {}),
    }
    
    console.log('📤 Stitch API request payload:', JSON.stringify(payload, null, 2))
    console.log('🔐 Authorization token present:', !!token)
    
    const data = await resolveAsyncEndpoint<any>(() =>
      api.post('/api/video/stitch', payload, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        timeout: 30000,
      }),
      {
        onStatusChange: options?.onStatusChange,
        timeoutMs: options?.timeoutMs ?? timeoutMs,
        token,
      },
    )

    console.log('✅ Stitch API response:', data)
    return data
  } catch (error: any) {
    throw error
  }
}

// Get dance comparison score
export const getDanceScore = async (
  referenceVideo: {
    url: string
    start_time: number
    end_time: number
    speed: number
  },
  userVideoUrl: string,
  timeoutMs: number = 300000 // 5 minutes default
) => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  
  try {
    // Ensure all numbers are floats
    const payload = {
      reference_video: {
        url: referenceVideo.url,
        start_time: parseFloat(referenceVideo.start_time.toFixed(2)),
        end_time: parseFloat(referenceVideo.end_time.toFixed(2)),
        speed: parseFloat(referenceVideo.speed.toFixed(2)),
      },
      user_video: {
        url: userVideoUrl,
      },
    }
    
    // Generate unique session ID with timestamp
    const sessionId = `reversed-roles-test-${Math.floor(Date.now() / 1000)}`
    
    console.log('📤 Scoring API request payload:', JSON.stringify(payload, null, 2))
    console.log('📤 Session ID:', sessionId)
    
    const response = await fetch(
      'https://dance-ai-app.azurewebsites.net/api/just-dance/ultra-fast-compare',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }
    )
    
    clearTimeout(timeoutId)
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ Scoring API error response:', {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      })
      throw new Error(`Score API failed with status ${response.status}: ${errorText}`)
    }
    
    const data = await response.json()
    console.log('✅ Scoring API response:', data)
    return data
  } catch (error: any) {
    clearTimeout(timeoutId)
    
    if (error.name === 'AbortError') {
      throw new Error('Request timed out after 5 minutes')
    }
    
    throw error
  }
}

// Extract poses from video using backend API
export interface ExtractPosesRequest {
  video_url: string
  start_time?: number
  end_time?: number
  frame_rate?: number
  session_id?: string
}

export interface PoseFrameData {
  timestamp: number // Frame timestamp in seconds
  keypoints: number[][] | null // 33 keypoints as [x, y, z, visibility] arrays, or null if no pose detected
  bone_rotations?: Record<string, { x: number; y: number; z: number; w: number }> | null
}

export interface ExtractPosesResponse {
  success: boolean
  poses: PoseFrameData[]
  total_frames: number
  start_time: number
  end_time: number
  duration: number
  frame_rate: number
  video_url: string
  session_id: string | null
  error_message?: string
}

/**
 * Extract poses from video using backend API
 * 
 * Backend API Specification:
 * - Endpoint: POST /api/videos/extract-poses
 * - Request: { video_url, start_time?, end_time?, frame_rate?, session_id? }
 * - Response: { success, poses: PoseFrameData[], total_frames, duration, ... }
 * 
 * The backend will:
 * 1. Download video from S3 URL
 * 2. Extract frames at specified frame_rate
 * 3. Run MediaPipe pose detection on each frame
 * 4. Return array of pose frames with keypoints as number[][] (33 keypoints per frame)
 * 5. Cache results in MongoDB/Redis for future requests
 */
export const extractPosesFromVideo = async (
  request: ExtractPosesRequest,
  timeoutMs: number = 120000 // 2 minutes default (video processing can take time)
): Promise<ExtractPosesResponse> => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const token = await getToken()
    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    // Ensure all numbers are properly formatted
    const payload: ExtractPosesRequest = {
      video_url: request.video_url,
      ...(request.start_time !== undefined && {
        start_time: parseFloat(request.start_time.toFixed(2)),
      }),
      ...(request.end_time !== undefined && {
        end_time: parseFloat(request.end_time.toFixed(2)),
      }),
      ...(request.frame_rate !== undefined && {
        frame_rate: request.frame_rate,
      }),
      ...(request.session_id && {
        session_id: request.session_id,
      }),
    }

    console.log('📤 Extract Poses API request:', {
      video_url: payload.video_url,
      start_time: payload.start_time,
      end_time: payload.end_time,
      frame_rate: payload.frame_rate,
      session_id: payload.session_id,
    })

    const response = await api.post('/api/videos/extract-poses', payload, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      timeout: timeoutMs,
    })

    clearTimeout(timeoutId)

    console.log('✅ Extract Poses API response:', {
      success: response.data?.success,
      total_frames: response.data?.total_frames,
      duration: response.data?.duration,
      poses_count: response.data?.poses?.length || 0,
    })

    return response.data
  } catch (error: any) {
    clearTimeout(timeoutId)

    if (error.name === 'AbortError' || error.code === 'ECONNABORTED') {
      throw new Error('Pose extraction request timed out. The video may be too long.')
    }

    if (error.response?.status === 404) {
      throw new Error('Video not found. Please check the video URL.')
    }

    if (error.response?.status === 400) {
      throw new Error(`Invalid request: ${error.response?.data?.message || error.response?.data?.error_message || 'Please check video URL and parameters'}`)
    }

    if (error.response?.status === 500) {
      throw new Error('Server error during pose extraction. Please try again later.')
    }

    throw error
  }
}

/**
 * Get cached poses for a video (if available)
 * Alternative endpoint: GET /api/videos/{video_id}/poses
 * 
 * This is useful if poses have already been extracted and cached.
 * The backend can check cache before processing.
 * 
 * Note: This endpoint may not be implemented yet. The main extraction
 * endpoint (POST /api/videos/extract-poses) should handle caching internally.
 */
export const getCachedPoses = async (
  videoId: string,
  startTime?: number,
  endTime?: number,
  frameRate?: number
): Promise<ExtractPosesResponse | null> => {
  try {
    const token = await getToken()
    if (!token) {
      throw new Error('Authentication token not found. Please log in again.')
    }

    const params = new URLSearchParams()
    if (startTime !== undefined) params.append('start_time', startTime.toString())
    if (endTime !== undefined) params.append('end_time', endTime.toString())
    if (frameRate !== undefined) params.append('frame_rate', frameRate.toString())

    const response = await api.get(`/api/videos/${videoId}/poses?${params.toString()}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    })

    return response.data
  } catch (error: any) {
    // 404 means not cached yet - this is expected
    if (error.response?.status === 404) {
      return null
    }
    throw error
  }
}
