import * as Updates from "expo-updates"
import { Platform } from "react-native"

/**
 * Service for managing EAS Updates
 * Handles checking, downloading, and applying over-the-air updates
 */
class UpdateService {
  /**
   * Check if updates are enabled and available
   * Updates only work in production builds, not in development
   */
  private isUpdateEnabled(): boolean {
    // Updates only work in production builds, not in development or on web
    if (__DEV__ || Platform.OS === "web") {
      return false
    }
    return Updates.isEnabled
  }

  /**
   * Check for available updates
   * @returns Update availability status
   */
  async checkForUpdates(): Promise<{
    isAvailable: boolean
    manifest?: Updates.Manifest
    error?: Error
  }> {
    if (!this.isUpdateEnabled()) {
      return { isAvailable: false }
    }

    try {
      const update = await Updates.checkForUpdateAsync()

      return {
        isAvailable: update.isAvailable,
        manifest: update.manifest,
      }
    } catch (error) {
      console.error("Error checking for updates:", error)
      return {
        isAvailable: false,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    }
  }

  /**
   * Download the available update
   * @returns Download result
   */
  async fetchUpdate(): Promise<{
    isNew: boolean
    manifest?: Updates.Manifest
    error?: Error
  }> {
    if (!this.isUpdateEnabled()) {
      return { isNew: false }
    }

    try {
      const result = await Updates.fetchUpdateAsync()

      return {
        isNew: result.isNew,
        manifest: result.manifest,
      }
    } catch (error) {
      console.error("Error fetching update:", error)
      return {
        isNew: false,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    }
  }

  /**
   * Reload the app to apply the downloaded update
   * This will restart the app with the new update
   */
  async reloadApp(): Promise<void> {
    if (!this.isUpdateEnabled()) {
      console.warn("Updates not enabled, skipping reload")
      return
    }

    try {
      await Updates.reloadAsync()
    } catch (error) {
      console.error("Error reloading app:", error)
      throw error
    }
  }

  /**
   * Get the current update information
   * @returns Current update metadata
   */
  getUpdateMetadata(): {
    updateId?: string
    createdAt?: Date
    runtimeVersion?: string
  } {
    if (!this.isUpdateEnabled()) {
      return {}
    }

    return {
      updateId: Updates.updateId || undefined,
      createdAt: Updates.createdAt ? new Date(Updates.createdAt) : undefined,
      runtimeVersion: Updates.runtimeVersion || undefined,
    }
  }

  /**
   * Check if currently running update is embedded in the build
   * @returns True if running embedded update
   */
  isEmbeddedLaunch(): boolean {
    if (!this.isUpdateEnabled()) {
      return true
    }
    return Updates.isEmbeddedLaunch
  }
}

// Export singleton instance
export const updateService = new UpdateService()

