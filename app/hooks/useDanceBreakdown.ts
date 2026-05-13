import { useState } from 'react'
import { Alert } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { getDanceBreakdown } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'

// Analysis messages for progress simulation
const analysisMessages = [
  "Scanning dance movements...",
  "Identifying key steps...",
  "Analyzing rhythm patterns...",
  "Breaking down choreography...",
  "Generating step-by-step guide...",
  "Almost ready!"
]

export const useDanceBreakdown = () => {
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  
  const [breakdownLoading, setBreakdownLoading] = useState(false)
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [jobStatusText, setJobStatusText] = useState('')
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Analysis progress simulation with rotating messages
  const simulateAnalysisProgress = () => {
    setAnalysisProgress(0)
    setAnalysisMessageIndex(0)
    
    const progressInterval = setInterval(() => {
      setAnalysisProgress(prev => {
        const increment = Math.random() * 8 + 3 // Random increment between 3-11%
        const newProgress = Math.min(prev + increment, 85) // Never reach 100% until complete
        
        if (newProgress >= 85) {
          clearInterval(progressInterval)
        }
        
        return newProgress
      })
    }, 300)
    
    const messageInterval = setInterval(() => {
      setAnalysisMessageIndex(prev => (prev + 1) % analysisMessages.length)
    }, 1500)
    
    return { progressInterval, messageInterval }
  }

  // Handle dance breakdown
  const handleBreakdown = async (videoUrl: string) => {
    try {
      setBreakdownLoading(true)
      setScreenLoading(true)
      
      // Start progress simulation
      const { progressInterval, messageInterval } = simulateAnalysisProgress()
      
      const token = await getToken()
      if (!token) {
        setBreakdownLoading(false)
        setScreenLoading(false)
        Alert.alert('Error', 'Please login to use this feature')
        return
      }

      if (!videoUrl) {
        setBreakdownLoading(false)
        setScreenLoading(false)
        Alert.alert('Error', 'No video available for analysis')
        return
      }

      const response = await getDanceBreakdown(token, {
        video_url: videoUrl,
        target_difficulty: 'beginner',
        mode: 'manual'
      }, {
        onStatusChange: (job) => {
          setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(job.status)))
          setJobStatusText(getAsyncJobStatusText(job.status))
        },
      })

      // Clear intervals
      clearInterval(progressInterval)
      clearInterval(messageInterval)
      
      if (response.data.success) {
        setAnalysisProgress(100)
        setAnalysisMessageIndex(analysisMessages.length - 1)
        
        // Small delay to show completion
        setTimeout(() => {
          setScreenLoading(false)
          setBreakdownLoading(false)
          setJobStatusText('')
          
          // Navigate to VideoReelScreen with breakdown data and practice mode enabled
          ;(navigation as any).navigate('VideoReel', { 
            breakdownData: response.data, 
            enablePracticeMode: true,
            analyzedVideoUrl: videoUrl,
            fromScreen: 'Hook'
          })
        }, 1000)
      } else {
        throw new Error(response.data.error_message || 'Failed to analyze dance')
      }
    } catch (error: any) {
      console.error('Breakdown error:', error)
      setScreenLoading(false)
      setBreakdownLoading(false)
      
      let errorMsg = 'We couldn\'t analyze this video'
      if (error.response?.data?.message) {
        errorMsg = error.response.data.message
      } else if (error.message) {
        errorMsg = error.message
      }
      
      setErrorMessage(errorMsg)
      setShowErrorModal(true)
      setJobStatusText('')
    }
  }

  const closeErrorModal = () => {
    setShowErrorModal(false)
    setErrorMessage('')
    setJobStatusText('')
  }

  return {
    breakdownLoading,
    screenLoading,
    analysisProgress,
    analysisMessageIndex,
    analysisMessages,
    jobStatusText,
    showErrorModal,
    errorMessage,
    handleBreakdown,
    closeErrorModal,
  }
}
