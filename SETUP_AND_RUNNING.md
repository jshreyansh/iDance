TO install in device physical iphone 
npx expo run:ios --device
it will download the build 
then you have to open and run it , add url that comes with the qr will look. like this 
exp+dansync://expo-development-client/?url=http%3A%2F%2F192.168.5.109%3A8081

to run on emutlator 
npm expo run:ios

if installed already as build 
npm start 
then i(ios) , w(web) , a(android) 





# iDance - Setup and Running Guide

This guide covers how to set up and run the iDance React Native app on emulators, web, and physical devices.

## Prerequisites

### System Requirements
- **Node.js**: >= 20.0.0
- **npm** or **yarn** package manager
- **Git** for version control

### Platform-Specific Requirements

#### For iOS Development
- **macOS** (required for iOS development)
- **Xcode** (latest version from App Store)
- **iOS Simulator** (included with Xcode)
- **CocoaPods**: `sudo gem install cocoapods`

#### For Android Development
- **Android Studio** (latest version)
- **Android SDK** (API level 33+)
- **Java 17** (required for Android builds)
- **Android Emulator** or physical Android device

#### For Web Development
- Modern web browser (Chrome, Firefox, Safari, Edge)

## Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd iDance
```

### 2. Install Dependencies
```bash
npm install
# or
yarn install
```

### 3. Install Expo CLI (if not already installed)
```bash
npm install -g @expo/cli
```

### 4. Install EAS CLI (for builds)
```bash
npm install -g eas-cli
```

## Development Setup

### Environment Configuration
The app uses different configurations for development and production:

- `app/config/config.dev.ts` - Development configuration
- `app/config/config.prod.ts` - Production configuration
- `app/config/config.base.ts` - Base configuration

### Java Version Setup (Android Only)
Android builds require Java 17. Use the provided script:

```bash
# Set Java 17 for Android builds
source ./set-java17.sh

# Verify Java version
java -version
```

## Running the App

### 1. Web Development

#### Start Web Development Server
```bash
npm run web
# or
yarn web
```

This will:
- Start the Expo development server
- Open your default browser
- Enable hot reloading

#### Build for Web
```bash
npm run build:web
# or
yarn build:web
```

#### Serve Built Web Files
```bash
npm run serve:web
# or
yarn serve:web
```

### 2. iOS Development

#### iOS Simulator
```bash
# Start development server
npm run start
# or
yarn start

# In another terminal, run iOS simulator
npm run ios
# or
yarn ios
```

#### iOS Physical Device
```bash
# Build for iOS device (requires EAS)
npm run build:ios:dev
# or
yarn build:ios:dev

# Install on device via Expo Go or development build
```

### 3. Android Development

#### Android Emulator
```bash
# Start development server
npm run start
# or
yarn start

# In another terminal, run Android emulator
npm run android
# or
yarn android
```

#### Android Physical Device
```bash
# Build for Android device (requires EAS)
npm run build:android:dev
# or
yarn build:android:dev

# Install on device via Expo Go or development build
```

## Development Commands

### Start Development Server
```bash
# Standard start
npm run start

# Start with cache clear
npm run start:clear

# Start with tunnel (for physical devices)
npm run start:tunnel

# Start with LAN
npm run start:lan
```

### Build Commands

#### iOS Builds
```bash
# iOS Simulator
npm run build:ios:sim

# iOS Device (Development)
npm run build:ios:dev

# iOS Preview
npm run build:ios:preview

# iOS Production
npm run build:ios:prod
```

#### Android Builds
```bash
# Android Simulator
npm run build:android:sim

# Android Device (Development)
npm run build:android:dev

# Android Preview
npm run build:android:preview

# Android Production
npm run build:android:prod
```

### Utility Commands
```bash
# Reset development environment
npm run reset-dev

# Type checking
npm run compile

# Linting
npm run lint

# Run tests
npm run test

# Run tests in watch mode
npm run test:watch
```

## Physical Device Setup

### iOS Device
1. **Install Expo Go** from the App Store
2. **Connect to same network** as your development machine
3. **Start development server** with tunnel:
   ```bash
   npm run start:tunnel
   ```
4. **Scan QR code** with your iPhone camera or Expo Go app

### Android Device
1. **Install Expo Go** from Google Play Store
2. **Enable Developer Options** and **USB Debugging**
3. **Connect via USB** or **same network**
4. **Start development server**:
   ```bash
   npm run start
   ```
5. **Scan QR code** with Expo Go app

### Development Builds (Recommended for Production Features)
For apps with native dependencies or custom native code:

```bash
# Build development client for iOS
eas build --profile development --platform ios

# Build development client for Android
eas build --profile development --platform android
```

## Troubleshooting

### Common Issues

#### Metro Bundler Issues
```bash
# Clear Metro cache
npm run start:clear

# Reset development environment
npm run reset-dev
```

#### Android Build Issues
```bash
# Ensure Java 17 is set
source ./set-java17.sh

# Clean Android build
cd android && ./gradlew clean && cd ..
```

#### iOS Build Issues
```bash
# Clean iOS build
cd ios && xcodebuild clean && cd ..

# Reinstall pods
cd ios && pod install && cd ..
```

#### Network Issues
```bash
# Use tunnel mode for physical devices
npm run start:tunnel

# Check firewall settings
# Ensure ports 8081, 9090, 3000 are open
```

### ADB Port Forwarding (Android)
```bash
# Forward necessary ports
npm run adb
```

## Project Structure

```
iDance/
├── app/                    # Main application code
│   ├── components/         # Reusable UI components
│   ├── screens/           # Screen components
│   ├── navigators/        # Navigation configuration
│   ├── services/          # API and external services
│   ├── theme/             # Theme and styling
│   └── utils/             # Utility functions
├── assets/                # Images, icons, fonts
├── android/               # Android-specific code
├── ios/                   # iOS-specific code
├── scripts/               # Build and utility scripts
└── docs/                  # Documentation
```

## Configuration Files

- `app.json` - Expo configuration
- `eas.json` - EAS Build configuration
- `package.json` - Dependencies and scripts
- `tsconfig.json` - TypeScript configuration
- `babel.config.js` - Babel configuration
- `metro.config.js` - Metro bundler configuration

## Environment Variables

The app supports different environments:
- Development: Uses `config.dev.ts`
- Production: Uses `config.prod.ts`

## Testing

### Unit Tests
```bash
npm run test
```

### E2E Tests (Maestro)
```bash
npm run test:maestro
```

## Deployment

### Web Deployment (AWS Amplify)
1. Connect repository to AWS Amplify
2. Configure build settings:
   - Build command: `npx expo export --platform web`
   - Output directory: `dist`
3. Deploy automatically on push

### Mobile App Deployment
1. **Development**: Use EAS Build for internal testing
2. **Preview**: Use EAS Build for external testing
3. **Production**: Use EAS Build for app store submission

## Support

For issues and questions:
1. Check this documentation
2. Review the main README.md
3. Check project issues on GitHub
4. Contact the development team

## Quick Start Checklist

- [ ] Install Node.js (>= 20.0.0)
- [ ] Clone repository
- [ ] Run `npm install`
- [ ] Install Expo CLI
- [ ] For iOS: Install Xcode
- [ ] For Android: Install Android Studio and set Java 17
- [ ] Run `npm run start`
- [ ] Choose platform (web/ios/android)
- [ ] Start developing!

---

**Happy coding! 🎉**
