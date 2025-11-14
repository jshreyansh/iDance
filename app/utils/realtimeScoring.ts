/**
 * WebSocket Real-time Scoring Service
 * Connects to backend WebSocket for real-time pose similarity scoring
 */

// Get API base URL from infra/api
const IS_LIVE = true
const LIVE_URL = 'https://movesai.club'
const TEST_URL = 'http://127.0.0.1:8000'
const API_BASE_URL = IS_LIVE ? LIVE_URL : TEST_URL

export interface RealtimeScoringConfig {
  referenceVideoId: string
  referenceVideoUrl: string
  onScore: (result: ScoreResult) => void
  onError: (error: string) => void
  onConnected?: () => void
  onDisconnected?: () => void
}

export interface ScoreResult {
  type: 'score'
  score: number
  frameNumber: number
  feedback: string
  rating: string
  userKeypoints?: number[][]
  referenceKeypoints?: number[][]
  timestamp: string
}

export class RealtimeScoringClient {
  private ws: WebSocket | null = null
  private config: RealtimeScoringConfig | null = null
  private isInitialized = false
  private reconnectAttempts = 0
  private maxReconnectAttempts = 3
  private frameQueue: string[] = []
  private isProcessing = false
  private frameNumber = 0

  /**
   * Connect to WebSocket server and initialize reference video
   */
  async connect(config: RealtimeScoringConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.config = config
        
        // Construct WebSocket URL from API base URL
        const wsUrl = API_BASE_URL.replace('http://', 'ws://').replace('https://', 'wss://')
        const websocketUrl = `${wsUrl}/ws/realtime-scoring`
        
        console.log('🔌 Connecting to WebSocket:', websocketUrl)
        
        this.ws = new WebSocket(websocketUrl)
        
        this.ws.onopen = () => {
          console.log('✅ WebSocket connected')
          this.reconnectAttempts = 0
          
          // Send initialization message
          this.sendMessage({
            type: 'init',
            reference_video_id: config.referenceVideoId,
            reference_video_url: config.referenceVideoUrl,
          })
        }
        
        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data)
            
            if (message.type === 'connected') {
              console.log('🔌 Server acknowledged connection:', message.connection_id)
            } else if (message.type === 'initialized') {
              console.log('✅ Reference video loaded:', message.reference_video_id)
              this.isInitialized = true
              config.onConnected?.()
              resolve()
            } else if (message.type === 'score') {
              // Received score result
              config.onScore(message as ScoreResult)
            } else if (message.type === 'error') {
              console.error('❌ WebSocket error:', message.message)
              config.onError(message.message)
            }
          } catch (error) {
            console.error('❌ Error parsing WebSocket message:', error)
          }
        }
        
        this.ws.onerror = (error) => {
          console.error('❌ WebSocket error:', error)
          config.onError('WebSocket connection error')
          reject(error)
        }
        
        this.ws.onclose = () => {
          console.log('🔌 WebSocket disconnected')
          this.isInitialized = false
          config.onDisconnected?.()
          
          // Attempt reconnection
          if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++
            console.log(`🔄 Reconnecting... (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
            setTimeout(() => {
              this.connect(config)
            }, 2000)
          }
        }
      } catch (error) {
        console.error('❌ Error connecting to WebSocket:', error)
        reject(error)
      }
    })
  }

  /**
   * Send a video frame for scoring
   * @param frameDataUrl Base64 data URL of the frame (e.g., from canvas.toDataURL())
   * @param referenceFrameIndex Current frame index in the reference video
   */
  sendFrame(frameDataUrl: string, referenceFrameIndex: number): void {
    if (!this.isInitialized || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ WebSocket not ready, skipping frame')
      return
    }
    
    try {
      this.sendMessage({
        type: 'frame',
        frame_data: frameDataUrl,
        reference_frame_index: referenceFrameIndex,
        frame_number: this.frameNumber++,
      })
    } catch (error) {
      console.error('❌ Error sending frame:', error)
      this.config?.onError('Failed to send frame')
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.ws) {
      console.log('🔌 Disconnecting WebSocket...')
      this.ws.close()
      this.ws = null
      this.isInitialized = false
      this.frameNumber = 0
    }
  }

  /**
   * Check if WebSocket is connected and ready
   */
  isReady(): boolean {
    return this.isInitialized && this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Send a message through WebSocket
   */
  private sendMessage(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    }
  }

  /**
   * Send ping to keep connection alive
   */
  ping(): void {
    this.sendMessage({
      type: 'ping',
      timestamp: new Date().toISOString(),
    })
  }
}

/**
 * Capture frame from HTML video element as base64 data URL
 */
export function captureVideoFrame(videoElement: HTMLVideoElement): string | null {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = videoElement.videoWidth
    canvas.height = videoElement.videoHeight
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    
    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height)
    
    // Convert to base64 JPEG (smaller size than PNG for real-time streaming)
    return canvas.toDataURL('image/jpeg', 0.7)
  } catch (error) {
    console.error('❌ Error capturing video frame:', error)
    return null
  }
}

/**
 * Calculate current frame index based on video time and FPS
 */
export function calculateFrameIndex(videoTime: number, fps: number = 30): number {
  return Math.floor(videoTime * fps)
}
