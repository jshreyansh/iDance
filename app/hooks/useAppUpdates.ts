import { useState, useCallback, useEffect } from "react"
import { updateService } from "@/services/updates/UpdateService"
import { Platform } from "react-native"

export type UpdateStatus = "idle" | "checking" | "downloading" | "available" | "downloaded" | "error"

export interface UseAppUpdatesReturn {
  status: UpdateStatus
  isAvailable: boolean
  isDownloaded: boolean
  error: Error | null
  checkForUpdates: () => Promise<void>
  downloadUpdate: () => Promise<void>
  reloadApp: () => Promise<void>
  updateMetadata: {
    updateId?: string
    createdAt?: Date
    runtimeVersion?: string
  }
}

/**
 * React hook for managing app updates via EAS Update
 * 
 * @example
 * ```tsx
 * const { status, checkForUpdates, downloadUpdate } = useAppUpdates()
 * 
 * useEffect(() => {
 *   checkForUpdates()
 * }, [])
 * ```
 */
export function useAppUpdates(): UseAppUpdatesReturn {
  const [status, setStatus] = useState<UpdateStatus>("idle")
  const [isAvailable, setIsAvailable] = useState(false)
  const [isDownloaded, setIsDownloaded] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  // Get update metadata
  const updateMetadata = updateService.getUpdateMetadata()

  /**
   * Check for available updates
   */
  const checkForUpdates = useCallback(async () => {
    // Skip in development or on web
    if (__DEV__ || Platform.OS === "web") {
      return
    }

    setStatus("checking")
    setError(null)

    try {
      const result = await updateService.checkForUpdates()

      if (result.error) {
        setError(result.error)
        setStatus("error")
        return
      }

      if (result.isAvailable) {
        setIsAvailable(true)
        setStatus("available")
      } else {
        setIsAvailable(false)
        setStatus("idle")
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      setStatus("error")
      console.error("Error checking for updates:", error)
    }
  }, [])

  /**
   * Download the available update
   */
  const downloadUpdate = useCallback(async () => {
    // Skip in development or on web
    if (__DEV__ || Platform.OS === "web") {
      return
    }

    if (!isAvailable) {
      console.warn("No update available to download")
      return
    }

    setStatus("downloading")
    setError(null)

    try {
      const result = await updateService.fetchUpdate()

      if (result.error) {
        setError(result.error)
        setStatus("error")
        return
      }

      if (result.isNew) {
        setIsDownloaded(true)
        setStatus("downloaded")
      } else {
        setStatus("available")
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      setStatus("error")
      console.error("Error downloading update:", error)
    }
  }, [isAvailable])

  /**
   * Reload the app to apply the downloaded update
   */
  const reloadApp = useCallback(async () => {
    // Skip in development or on web
    if (__DEV__ || Platform.OS === "web") {
      return
    }

    if (!isDownloaded) {
      console.warn("No update downloaded to apply")
      return
    }

    try {
      await updateService.reloadApp()
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      console.error("Error reloading app:", error)
    }
  }, [isDownloaded])

  return {
    status,
    isAvailable,
    isDownloaded,
    error,
    checkForUpdates,
    downloadUpdate,
    reloadApp,
    updateMetadata,
  }
}

