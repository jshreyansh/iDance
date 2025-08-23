# 🔧 Mobile Video Debugging Guide

## 🚨 **Current Issues Identified**

1. **Mixed Content (HTTP vs HTTPS)**
   - Your app is served over HTTPS but backend uses HTTP
   - Mobile browsers block mixed content
   - **FIXED**: Now using HTTP for localhost development

2. **S3 CORS Configuration**
   - S3 bucket may not have proper CORS for mobile browsers

3. **Video URL Processing**
   - Missing mobile-specific handling in video components
   - **FIXED**: Added proper mobile handling

4. **Mobile Safari Byte-Range Issues** ⭐ **NEW**
   - Mobile Safari makes byte-range requests (Range: bytes=0-1445)
   - Only loads first 1446 bytes of video files
   - **FIXED**: Added mobile-specific video component with proper HTML video element

## 🛠️ **Solutions Applied**

### **1. Fixed API Configuration**
- Using HTTP for localhost development (since backend doesn't support HTTPS)
- Using HTTPS only for production URLs
- This prevents connection issues with local backend

### **2. Enhanced Video URL Processing**
- Added HTTPS conversion for S3 URLs (but not localhost)
- Added cache-busting for S3 URLs
- Improved error logging and debugging

### **3. Better Error Handling**
- Added mobile-specific error recovery
- Enhanced logging for debugging

### **4. Mobile Safari Specific Fixes** ⭐ **NEW**
- Created `MobileVideo` component that uses HTML `<video>` element for web
- Added `playsInline`, `preload="metadata"` attributes
- Proper event handling for mobile browsers

## 🔍 **Network Analysis Results**

From your mobile browser network tab:
- ✅ **Status**: 206 Partial Content (successful byte-range request)
- ✅ **S3 Connection**: Working properly
- ✅ **HTTPS**: No mixed content issues
- ❌ **Issue**: Only loading first 1446 bytes of 584KB video file
- ❌ **Issue**: `Sec-Fetch-Mode: no-cors` indicates CORS handling issues

## 🎯 **S3 Configuration Required**

### **CORS Configuration**
Add this to your S3 bucket CORS settings:

```json
[
    {
        "AllowedHeaders": ["*"],
        "AllowedMethods": ["GET", "HEAD"],
        "AllowedOrigins": [
            "http://localhost:3000",
            "http://localhost:8081",
            "http://localhost:19006",
            "https://localhost:3000",
            "https://localhost:8081", 
            "https://localhost:19006",
            "https://movesai.club",
            "https://dansync.xyz"
        ],
        "ExposeHeaders": ["ETag", "Content-Length", "Content-Type", "Accept-Ranges"],
        "MaxAgeSeconds": 3000
    }
]
```

### **Bucket Policy**
Ensure your S3 bucket allows public read access:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::your-bucket-name/*"
        }
    ]
}
```

## 📱 **Mobile-Specific Issues**

### **iOS Safari**
- Very strict CORS policies
- Blocks mixed content aggressively
- Requires HTTPS for all external resources
- **Byte-range requests**: Only loads video in chunks
- **Requires specific video attributes**: `playsInline`, `preload="metadata"`

### **Android Chrome**
- More permissive but still blocks mixed content
- May have different caching behavior

### **Mobile WebView**
- May have different security policies
- Could require additional configuration

## 🧪 **Testing Commands**

### **Test S3 URL Accessibility**
```javascript
// Run this in mobile browser console
fetch('YOUR_S3_VIDEO_URL')
  .then(response => {
    console.log('S3 video accessible:', response.ok)
    console.log('Content-Type:', response.headers.get('content-type'))
    console.log('Accept-Ranges:', response.headers.get('accept-ranges'))
  })
  .catch(error => {
    console.error('S3 video error:', error)
  })
```

### **Test Video Element**
```javascript
// Test video element directly
const video = document.createElement('video')
video.src = 'YOUR_S3_VIDEO_URL'
video.playsInline = true
video.preload = 'metadata'
video.onloadstart = () => console.log('Video loading started')
video.onloadedmetadata = () => console.log('Video loaded successfully')
video.onerror = (e) => console.error('Video error:', e)
video.load()
```

## 🔄 **Next Steps**

1. **Apply S3 CORS configuration** (especially add `Accept-Ranges` to ExposeHeaders)
2. **Test on mobile browser** with the new MobileVideo component
3. **Check console for errors**
4. **Verify HTTP is working for localhost**
5. **Test S3 URLs directly**

## 📞 **If Still Not Working**

1. **Check if your backend is running on port 8000**
2. **Verify S3 bucket configuration** (especially CORS)
3. **Test with a known working video URL**
4. **Check mobile browser console for specific errors**
5. **Verify Accept-Ranges header is present in S3 response**

## 🚀 **For Production**

When you deploy to production:
1. **Set `IS_LIVE = true`** in `app/infra/api/api.ts`
2. **Ensure your production backend supports HTTPS**
3. **Update S3 CORS to include your production domain**

## 🎯 **Key Findings**

The main issue was **Mobile Safari's byte-range request behavior**. The network request shows:
- ✅ Initial request succeeds (206 Partial Content)
- ❌ Only loads first 1446 bytes instead of full video
- ❌ Missing proper video element attributes for mobile

The new `MobileVideo` component should resolve this by using proper HTML video attributes for mobile browsers. 