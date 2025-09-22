/**
 * Unified API Response Helpers
 * Handles inconsistent response structures across different upload endpoints
 */

export interface UploadResponse {
  upload_url: string
  file_url: string
  file_key: string
  content_type: string
  expires_in?: number
}

/**
 * Extracts upload URL from API response, handling both direct and wrapped response structures
 * @param response - API response that may or may not be wrapped in .data
 * @returns string - The upload URL for S3
 */
export const extractUploadUrl = (response: any): string => {
  // Handle both response structures:
  // - Direct response: { upload_url: "..." }
  // - Wrapped response: { data: { upload_url: "..." } }
  const uploadUrl = response.data?.upload_url || response.upload_url
  
  if (!uploadUrl) {
    console.error('Upload URL extraction failed. Response structure:', response)
    throw new Error('Failed to extract upload URL from response')
  }
  
  return uploadUrl
}

/**
 * Extracts file URL from API response, handling both direct and wrapped response structures
 * @param response - API response that may or may not be wrapped in .data
 * @returns string - The file URL for the uploaded video
 */
export const extractFileUrl = (response: any): string => {
  const fileUrl = response.data?.file_url || response.file_url
  
  if (!fileUrl) {
    console.error('File URL extraction failed. Response structure:', response)
    throw new Error('Failed to extract file URL from response')
  }
  
  return fileUrl
}

/**
 * Extracts file key from API response, handling both direct and wrapped response structures
 * @param response - API response that may or may not be wrapped in .data
 * @returns string - The file key for the uploaded video
 */
export const extractFileKey = (response: any): string => {
  const fileKey = response.data?.file_key || response.file_key
  
  if (!fileKey) {
    console.error('File key extraction failed. Response structure:', response)
    throw new Error('Failed to extract file key from response')
  }
  
  return fileKey
}

/**
 * Extracts content type from API response, handling both direct and wrapped response structures
 * @param response - API response that may or may not be wrapped in .data
 * @returns string - The content type for the upload
 */
export const extractContentType = (response: any): string => {
  return response.data?.content_type || response.content_type || 'video/mp4'
}

/**
 * Extracts complete upload data from API response
 * @param response - API response that may or may not be wrapped in .data
 * @returns UploadResponse - Standardized upload response object
 */
export const extractUploadData = (response: any): UploadResponse => {
  const data = response.data || response
  
  return {
    upload_url: extractUploadUrl(response),
    file_url: extractFileUrl(response),
    file_key: extractFileKey(response),
    content_type: extractContentType(response),
    expires_in: data.expires_in
  }
}

/**
 * Handles upload errors gracefully
 * @param error - Error object from failed upload
 * @returns string - User-friendly error message
 */
export const handleUploadError = (error: any): string => {
  console.error('Upload error:', error)
  
  if (error.message?.includes('provisional headers')) {
    return 'Upload failed due to network configuration. Please try again.'
  }
  
  if (error.message?.includes('Failed to extract')) {
    return 'Server response format error. Please try again or contact support.'
  }
  
  if (error.response?.status === 413) {
    return 'Video file is too large. Please use a smaller video.'
  }
  
  if (error.response?.status === 400) {
    return error.response?.data?.message || 'Invalid video format. Please use MP4 format.'
  }
  
  if (error.response?.status === 401) {
    return 'Authentication failed. Please log in again.'
  }
  
  if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error')) {
    return 'Network connection failed. Please check your internet and try again.'
  }
  
  return error.response?.data?.message || error.message || 'Upload failed. Please try again.'
}
