import Config from '@/config'

const DEFAULT_API_BASE_URL = 'https://api.centraiq.ai'

const normalizeBaseUrl = (value?: string | null) => {
  const trimmed = value?.trim()
  if (!trimmed) return DEFAULT_API_BASE_URL
  return trimmed.replace(/\/+$/, '')
}

export const API_BASE_URL = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL || Config.API_URL)

export const getApiBaseUrl = () => API_BASE_URL

export const getWebSocketBaseUrl = () => {
  if (API_BASE_URL.startsWith('https://')) {
    return API_BASE_URL.replace(/^https:\/\//, 'wss://')
  }

  if (API_BASE_URL.startsWith('http://')) {
    return API_BASE_URL.replace(/^http:\/\//, 'ws://')
  }

  return API_BASE_URL
}
