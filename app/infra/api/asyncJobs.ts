import type { AxiosResponse } from 'axios'

import { getToken } from '@/infra/storage/tokenStorage'

import { api } from './api'

export type AsyncJobStatus = 'queued' | 'processing' | 'completed' | 'failed'

export interface AsyncJobResponse<T = any> {
  jobId: string
  status: AsyncJobStatus
  statusUrl: string
  resourceId?: string | null
  result?: T | null
  error?: string | null
}

export interface AsyncJobPollingOptions<T = any> {
  onStatusChange?: (job: AsyncJobResponse<T>) => void
  signal?: AbortSignal
  statusUrl?: string
  timeoutMs?: number
  token?: string | null
  requiresAuth?: boolean
}

export class AsyncJobTimeoutError<T = any> extends Error {
  readonly job: AsyncJobResponse<T>

  constructor(job: AsyncJobResponse<T>, message?: string) {
    super(message || 'Processing is still running. Please check back shortly.')
    this.name = 'AsyncJobTimeoutError'
    this.job = job
  }
}

const normalizeJobId = (jobId: string) => jobId.trim()

const normalizeAsyncJobResponse = <T = any>(job: AsyncJobResponse<T>): AsyncJobResponse<T> => {
  const normalizedJobId = normalizeJobId(job.jobId)
  if (!normalizedJobId) {
    throw new Error('Job ID is missing from the async job response.')
  }

  return {
    ...job,
    jobId: normalizedJobId,
    statusUrl: job.statusUrl?.trim() || `/api/jobs/${normalizedJobId}`,
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Request aborted'))
      return
    }

    const timeoutId = setTimeout(resolve, ms)

    const handleAbort = () => {
      clearTimeout(timeoutId)
      reject(new Error('Request aborted'))
    }

    signal?.addEventListener('abort', handleAbort, { once: true })
  })

const buildAuthHeaders = async (token?: string | null, requiresAuth: boolean = true) => {
  if (!requiresAuth) return undefined

  const resolvedToken = token ?? (await getToken())
  if (!resolvedToken) {
    throw new Error('Authentication token not found. Please log in again.')
  }

  return {
    Authorization: `Bearer ${resolvedToken}`,
  }
}

const getJobUrl = (jobId: string, statusUrl?: string) => {
  const normalizedJobId = normalizeJobId(jobId)
  if (!normalizedJobId) {
    throw new Error('Job ID is missing from the async job response.')
  }

  if (statusUrl?.trim()) return statusUrl.trim()
  return `/api/jobs/${normalizedJobId}`
}

export const isAsyncJobResponse = <T = any>(value: any): value is AsyncJobResponse<T> => {
  return !!value &&
    typeof value === 'object' &&
    typeof value.jobId === 'string' &&
    typeof value.status === 'string' &&
    typeof value.statusUrl === 'string'
}

export const getJobStatus = async <T = any>(
  jobId: string,
  options: Pick<AsyncJobPollingOptions<T>, 'statusUrl' | 'token' | 'requiresAuth'> = {},
) => {
  const headers = await buildAuthHeaders(options.token, options.requiresAuth)
  const response = await api.get<AsyncJobResponse<T>>(getJobUrl(jobId, options.statusUrl), {
    headers,
  })

  return normalizeAsyncJobResponse(response.data)
}

export const pollAsyncJob = async <T = any>(
  jobId: string,
  options: AsyncJobPollingOptions<T> = {},
) => {
  const startedAt = Date.now()
  const timeoutMs = options.timeoutMs ?? 10 * 60 * 1000

  let job = await getJobStatus<T>(jobId, {
    statusUrl: options.statusUrl,
    token: options.token,
    requiresAuth: options.requiresAuth,
  })
  options.onStatusChange?.(job)

  while (job.status !== 'completed' && job.status !== 'failed') {
    const elapsedMs = Date.now() - startedAt
    if (elapsedMs >= timeoutMs) {
      throw new AsyncJobTimeoutError(job)
    }

    const nextPollDelayMs = elapsedMs < 20_000 ? 2_000 : 5_000
    await sleep(Math.min(nextPollDelayMs, timeoutMs - elapsedMs), options.signal)

    job = await getJobStatus<T>(jobId, {
      statusUrl: options.statusUrl,
      token: options.token,
      requiresAuth: options.requiresAuth,
    })
    options.onStatusChange?.(job)
  }

  return job
}

export interface ResolveAsyncEndpointOptions<T = any> extends AsyncJobPollingOptions<T> {}

export const resolveAsyncEndpoint = async <T = any>(
  call: () => Promise<AxiosResponse<T | AsyncJobResponse<T>>>,
  options: ResolveAsyncEndpointOptions<T> = {},
) => {
  const response = await call()

  if (response.status !== 202 || !isAsyncJobResponse<T>(response.data)) {
    return response.data as T
  }

  const initialJob = normalizeAsyncJobResponse(response.data as AsyncJobResponse<T>)
  options.onStatusChange?.(initialJob)

  const job = initialJob.status === 'completed' || initialJob.status === 'failed'
    ? initialJob
    : await pollAsyncJob<T>(initialJob.jobId, {
        ...options,
        statusUrl: initialJob.statusUrl,
      })

  if (job.status === 'failed') {
    throw new Error(job.error || 'Processing failed. Please try again.')
  }

  if (job.status !== 'completed') {
    throw new AsyncJobTimeoutError(job)
  }

  return (job.result ?? null) as T
}
