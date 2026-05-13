import { AsyncJobStatus } from '@/infra/api/asyncJobs'

export const getAsyncJobProgress = (status: AsyncJobStatus) => {
  switch (status) {
    case 'queued':
      return 35
    case 'processing':
      return 75
    case 'completed':
      return 100
    case 'failed':
      return 0
    default:
      return 0
  }
}

export const getAsyncJobStatusText = (
  status: AsyncJobStatus,
  labels?: Partial<Record<AsyncJobStatus, string>>,
) => {
  const defaultLabels: Record<AsyncJobStatus, string> = {
    queued: 'Queued for processing',
    processing: 'Processing in background',
    completed: 'Completed',
    failed: 'Processing failed',
  }

  return labels?.[status] || defaultLabels[status]
}
