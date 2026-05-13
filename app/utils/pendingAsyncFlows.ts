import type { AsyncJobStatus } from '@/infra/api/asyncJobs'

import { load, remove, save } from './storage'

const PENDING_LINK_IMPORT_KEY = 'learn_dance.pending_link_import'
const PENDING_BREAKDOWN_JOBS_KEY = 'video_reel.pending_breakdown_jobs'

export interface PendingLinkImport {
  sourceUrl: string
  platform: 'instagram' | 'youtube'
  difficulty: string
  createdAt: number
  updatedAt: number
}

export interface PendingBreakdownJob {
  sessionId: string
  itemId: string
  videoUrl: string
  jobId?: string
  status?: AsyncJobStatus
  createdAt: number
  updatedAt: number
}

const loadPendingBreakdownJobs = () => {
  return load<Record<string, PendingBreakdownJob>>(PENDING_BREAKDOWN_JOBS_KEY) ?? {}
}

export const getPendingLinkImport = () => {
  return load<PendingLinkImport>(PENDING_LINK_IMPORT_KEY)
}

export const savePendingLinkImport = (pendingImport: Omit<PendingLinkImport, 'createdAt' | 'updatedAt'>) => {
  const existing = getPendingLinkImport()
  const now = Date.now()

  save(PENDING_LINK_IMPORT_KEY, {
    ...pendingImport,
    createdAt: existing?.sourceUrl === pendingImport.sourceUrl ? existing.createdAt : now,
    updatedAt: now,
  } satisfies PendingLinkImport)
}

export const clearPendingLinkImport = () => {
  remove(PENDING_LINK_IMPORT_KEY)
}

export const getPendingBreakdownJob = (sessionId?: string | null) => {
  if (!sessionId?.trim()) return null

  const jobs = loadPendingBreakdownJobs()
  return jobs[sessionId.trim()] ?? null
}

export const savePendingBreakdownJob = (
  pendingJob: Omit<PendingBreakdownJob, 'createdAt' | 'updatedAt'>,
) => {
  const sessionId = pendingJob.sessionId.trim()
  if (!sessionId) return

  const jobs = loadPendingBreakdownJobs()
  const existing = jobs[sessionId]
  const now = Date.now()

  jobs[sessionId] = {
    ...existing,
    ...pendingJob,
    sessionId,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }

  save(PENDING_BREAKDOWN_JOBS_KEY, jobs)
}

export const clearPendingBreakdownJob = (sessionId?: string | null) => {
  if (!sessionId?.trim()) return

  const jobs = loadPendingBreakdownJobs()
  delete jobs[sessionId.trim()]

  if (Object.keys(jobs).length === 0) {
    remove(PENDING_BREAKDOWN_JOBS_KEY)
    return
  }

  save(PENDING_BREAKDOWN_JOBS_KEY, jobs)
}
