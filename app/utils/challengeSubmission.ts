import type { AsyncJobResponse, AsyncJobStatus } from '@/infra/api/asyncJobs'
import type {
  ChallengeSubmissionAnalysis,
  ChallengeSubmissionResponse,
} from '@/infra/api/endpoints/challenge.api'

type ChallengeAnalysisResult = {
  status: AsyncJobStatus
  score: number | null
  accuracy: number | null
  rhythm: number | null
  technique: number | null
  creativity: number | null
  feedback: string[]
  badges: string[]
  totalTime: number
  caloriesBurned: number
  breakdown: {
    balance: number | null
    rhythm: number | null
    smoothness: number | null
    creativity: number | null
  }
  confidence: number | null
  submissionId: string
  analysisJobId?: string | null
  pendingMessage?: string | null
  error?: string | null
}

const toNumber = (value: unknown) => {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

const toFeedbackItems = (feedback?: string | null) => {
  if (!feedback) return []
  return feedback
    .split('. ')
    .map(item => item.trim())
    .filter(Boolean)
}

const toAnalysis = (value: unknown) => {
  return value && typeof value === 'object' ? value as ChallengeSubmissionAnalysis : undefined
}

export const mergeChallengeSubmissionAnalysis = (
  submission: ChallengeSubmissionResponse,
  job: AsyncJobResponse<any>,
) => {
  const merged = {
    ...submission,
    analysis: {
      ...submission.analysis,
      status: job.status,
      analysisJobId: submission.analysis?.analysisJobId || job.jobId,
      error: job.error || null,
    },
  } satisfies ChallengeSubmissionResponse

  const result = job.result
  if (!result || typeof result !== 'object') {
    return merged
  }

  const resultRecord = result as Record<string, any>
  const resultAnalysis = toAnalysis(resultRecord.analysis)

  if (resultAnalysis) {
    return {
      ...merged,
      ...resultRecord,
      analysis: {
        ...merged.analysis,
        ...resultAnalysis,
        status: job.status,
        analysisJobId: submission.analysis?.analysisJobId || job.jobId,
        error: job.error || null,
      },
    }
  }

  return {
    ...merged,
    analysis: {
      ...merged.analysis,
      score: toNumber(resultRecord.score) ?? merged.analysis.score ?? null,
      breakdown: resultRecord.breakdown ?? merged.analysis.breakdown ?? null,
      feedback: resultRecord.feedback ?? merged.analysis.feedback ?? null,
      confidence: toNumber(resultRecord.confidence) ?? merged.analysis.confidence ?? null,
      pose_data_url: resultRecord.pose_data_url ?? merged.analysis.pose_data_url ?? null,
    },
  }
}

export const buildChallengeAnalysisResult = (
  submission: ChallengeSubmissionResponse,
  options?: {
    totalTime?: number
    caloriesBurned?: number
  },
): ChallengeAnalysisResult => {
  const analysis = submission.analysis || { status: 'queued' as AsyncJobStatus }
  const breakdown = analysis.breakdown || {}
  const score = toNumber(analysis.score)
  const balance = toNumber(breakdown.balance)
  const rhythm = toNumber(breakdown.rhythm)
  const smoothness = toNumber(breakdown.smoothness)
  const creativity = toNumber(breakdown.creativity)
  const pending = analysis.status === 'queued' || analysis.status === 'processing'

  return {
    status: analysis.status,
    score,
    accuracy: score,
    rhythm,
    technique: smoothness,
    creativity,
    feedback: pending
      ? ['Your video was uploaded successfully.', 'Analysis is running in the background.']
      : toFeedbackItems(analysis.feedback),
    badges: pending
      ? ['Submission Received', analysis.status === 'queued' ? 'Analysis Queued' : 'Analysis Processing']
      : ['Challenge Completed', 'Analysis Done', 'Score Achieved'],
    totalTime: options?.totalTime ?? submission.video?.duration ?? 0,
    caloriesBurned: options?.caloriesBurned ?? 0,
    breakdown: {
      balance,
      rhythm,
      smoothness,
      creativity,
    },
    confidence: toNumber(analysis.confidence),
    submissionId: submission._id,
    analysisJobId: analysis.analysisJobId ?? null,
    pendingMessage: pending
      ? analysis.status === 'queued'
        ? 'Queued for processing'
        : 'Processing in background'
      : null,
    error: analysis.error || null,
  }
}

export const isChallengeAnalysisComplete = (submission?: ChallengeSubmissionResponse | null) => {
  return submission?.analysis?.status === 'completed' && typeof submission.analysis?.score === 'number'
}
