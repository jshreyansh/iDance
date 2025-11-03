import { api } from '../api'
import { getToken } from '@/infra/storage/tokenStorage'

// Get temporary S3 upload URL
export const getTempVideoUploadUrl = async (data: {
  file_extension: string
  content_type: string
  file_size_mb: number
  original_filename?: string
}) => {
  const token = await getToken()
  if (!token) {
    throw new Error('Authentication token not found. Please log in again.')
  }
  
  const response = await api.post('/api/s3/upload/temp-video', data, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  })
  return response.data
}

// Upload video to S3 using presigned URL
export const uploadVideoToS3 = async (
  uploadUrl: string,
  videoBlob: Blob | File,
  contentType: string = 'video/mp4',
  onProgress?: (progress: number) => void
) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = (event.loaded / event.total) * 100
        onProgress(progress)
      }
    })
    
    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        resolve({ success: true })
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`))
      }
    })
    
    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'))
    })
    
    xhr.open('PUT', uploadUrl)
    xhr.setRequestHeader('Content-Type', contentType)
    xhr.send(videoBlob)
  })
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
  userVideoOnly: boolean = false // New parameter for export option
) => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  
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
      user_video_only: userVideoOnly,
    }
    
    console.log('📤 Stitch API request payload:', JSON.stringify(payload, null, 2))
    console.log('🔐 Authorization token present:', !!token)
    
    const response = await api.post('/api/video/stitch', payload, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      signal: controller.signal,
    })
    
    clearTimeout(timeoutId)
    
    console.log('✅ Stitch API response:', response.data)
    return response.data
  } catch (error: any) {
    clearTimeout(timeoutId)
    
    if (error.name === 'AbortError') {
      throw new Error('Request timed out after 5 minutes')
    }
    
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

