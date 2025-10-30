import { loadString, saveString, remove } from './storage'

const TEMPORARY_SESSION_ID_KEY = 'temporary_session_id'

/**
 * Generates a UUID v4 compliant string
 */
function generateUUID(): string {
  // Generate UUID v4 compliant string
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * Gets or creates a temporary session ID
 * If one exists, it returns it. Otherwise, creates a new one.
 * @returns The temporary session ID (UUID)
 */
export function getTemporarySessionId(): string {
  let sessionId = loadString(TEMPORARY_SESSION_ID_KEY)
  
  if (!sessionId) {
    sessionId = generateUUID()
    saveString(TEMPORARY_SESSION_ID_KEY, sessionId)
  }
  
  return sessionId
}

/**
 * Gets the existing temporary session ID without creating a new one
 * @returns The temporary session ID if it exists, null otherwise
 */
export function getExistingTemporarySessionId(): string | null {
  return loadString(TEMPORARY_SESSION_ID_KEY)
}

/**
 * Removes the temporary session ID from storage
 */
export function removeTemporarySessionId(): void {
  remove(TEMPORARY_SESSION_ID_KEY)
}

/**
 * Resets the temporary session ID (generates a new one)
 * Useful when starting a new session
 * @returns The new temporary session ID
 */
export function resetTemporarySessionId(): string {
  const newId = generateUUID()
  saveString(TEMPORARY_SESSION_ID_KEY, newId)
  return newId
}

