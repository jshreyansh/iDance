#!/bin/bash

echo "🔄 Resetting development environment..."

# Kill any existing Metro processes
echo "Killing Metro processes..."
pkill -f "expo start" || true
pkill -f "metro" || true

# Clear Metro cache
echo "Clearing Metro cache..."
npx expo start --dev-client --clear --tunnel &

echo "✅ Development server restarted with tunnel mode"
echo "📱 Make sure your iPhone is connected and try reloading the app"
