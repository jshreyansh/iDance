# 🔧 Backend CORS Configuration

The frontend has been updated to properly handle web requests, but your backend needs CORS middleware to handle the OPTIONS preflight requests from browsers.

## 🚨 The Problem
- Browser sends OPTIONS requests before POST/PUT requests (CORS preflight)
- Your backend returns `405 Method Not Allowed` for OPTIONS requests
- Browser blocks the actual request due to failed preflight

## ✅ Solutions by Backend Framework

### **FastAPI (Python)**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# Add CORS middleware BEFORE your routes
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",    # Expo web dev server
        "http://127.0.0.1:3000",   # Alternative localhost
        "http://localhost:8081",   # Metro bundler
        "http://127.0.0.1:8081",   # Alternative
        "http://localhost:19006",  # Expo web alternative port
        "http://127.0.0.1:19006",  # Alternative
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
)

# Your existing routes below...
@app.post("/auth/login")
async def login(credentials: LoginCredentials):
    # Your login logic
    pass
```

### **Express.js (Node.js)**

```javascript
const express = require('express');
const cors = require('cors');
const app = express();

// Install: npm install cors

const corsOptions = {
  origin: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:8081',
    'http://127.0.0.1:8081',
    'http://localhost:19006',
    'http://127.0.0.1:19006',
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
};

// Apply CORS before other middleware
app.use(cors(corsOptions));
app.use(express.json());

// Your existing routes...
app.post('/auth/login', (req, res) => {
  // Your login logic
});

app.listen(8000, () => {
  console.log('Server running on port 8000');
});
```

### **Django (Python)**

```python
# Install: pip install django-cors-headers

# In settings.py
INSTALLED_APPS = [
    # ... your existing apps
    'corsheaders',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    # ... your other middleware
]

# CORS settings
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
    "http://127.0.0.1:19006",
]

CORS_ALLOW_CREDENTIALS = True

# Allow all headers for development (restrict in production)
CORS_ALLOW_ALL_HEADERS = True

# Or specify specific headers
# CORS_ALLOW_HEADERS = [
#     'accept',
#     'accept-encoding',
#     'authorization',
#     'content-type',
#     'dnt',
#     'origin',
#     'user-agent',
#     'x-csrftoken',
#     'x-requested-with',
# ]
```

### **Flask (Python)**

```python
from flask import Flask
from flask_cors import CORS

app = Flask(__name__)

# Install: pip install flask-cors

CORS(app, origins=[
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
    "http://127.0.0.1:19006",
], supports_credentials=True)

# Your existing routes...
@app.route('/auth/login', methods=['POST'])
def login():
    # Your login logic
    pass

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8000, debug=True)
```

### **ASP.NET Core (C#)**

```csharp
// In Program.cs or Startup.cs

var builder = WebApplication.CreateBuilder(args);

// Add CORS policy
builder.Services.AddCors(options =>
{
    options.AddPolicy("ExpoWebPolicy",
        policy =>
        {
            policy.WithOrigins(
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "http://localhost:8081",
                "http://127.0.0.1:8081",
                "http://localhost:19006",
                "http://127.0.0.1:19006"
            )
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
        });
});

var app = builder.Build();

// Use CORS
app.UseCors("ExpoWebPolicy");

// Your existing middleware and routes...
app.MapPost("/auth/login", (LoginRequest request) =>
{
    // Your login logic
});

app.Run();
```

## 🔍 **Testing the Fix**

After implementing CORS middleware:

1. **Restart your backend server**
2. **Open browser developer tools** (F12)
3. **Try logging in from web version**
4. **Check Network tab** - you should see:
   ```
   OPTIONS /auth/login (200 OK)
   POST /auth/login (200 OK)
   ```

Your backend logs should now show:
```
INFO: 127.0.0.1:61073 - "OPTIONS /auth/login HTTP/1.1" 200 OK
INFO: 127.0.0.1:61073 - "POST /auth/login HTTP/1.1" 200 OK
```

## ⚡ **Quick Development Fix**

If you need an immediate workaround while implementing proper CORS:

### **Manual CORS Headers (Any Framework)**

Add these headers to your OPTIONS and main request handlers:

```
Access-Control-Allow-Origin: http://localhost:3000
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH
Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept
Access-Control-Allow-Credentials: true
```

### **Example Manual Implementation (Express):**

```javascript
// Before your routes
app.use((req, res, next) => {
  const allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:8081',
    'http://localhost:19006'
  ];
  
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  
  next();
});
```

## 🚀 **Production Considerations**

For production deployment:

1. **Replace localhost origins** with your actual domain:
   ```javascript
   allow_origins: [
     "https://yourdomain.com",
     "https://www.yourdomain.com"
   ]
   ```

2. **Be more restrictive with headers**:
   ```javascript
   allowedHeaders: [
     'Content-Type',
     'Authorization'
   ]
   ```

3. **Consider security implications** of `allow_credentials: true`

## 🎯 **Next Steps**

1. Choose the configuration for your backend framework
2. Add the CORS middleware before your routes
3. Restart your backend server
4. Test login from web browser
5. Verify both OPTIONS and POST requests succeed

The frontend changes are already applied - once you add CORS to your backend, the web version should work perfectly! 