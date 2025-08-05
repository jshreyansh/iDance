# Welcome to your new ignited app!

> The latest and greatest boilerplate for Infinite Red opinions

This is the boilerplate that [Infinite Red](https://infinite.red) uses as a way to test bleeding-edge changes to our React Native stack.

- [Quick start documentation](https://github.com/infinitered/ignite/blob/master/docs/boilerplate/Boilerplate.md)
- [Full documentation](https://github.com/infinitered/ignite/blob/master/docs/README.md)

## Getting Started

```bash
yarn install
yarn start
```

To make things work on your local simulator, or on your phone, you need first to [run `eas build`](https://github.com/infinitered/ignite/blob/master/docs/expo/EAS.md). We have many shortcuts on `package.json` to make it easier:

```bash
yarn build:ios:sim # build for ios simulator
yarn build:ios:dev # build for ios device
yarn build:ios:prod # build for ios device
```

### `./assets` directory

This directory is designed to organize and store various assets, making it easy for you to manage and use them in your application. The assets are further categorized into subdirectories, including `icons` and `images`:

```tree
assets
├── icons
└── images
```

**icons**
This is where your icon assets will live. These icons can be used for buttons, navigation elements, or any other UI components. The recommended format for icons is PNG, but other formats can be used as well.

Ignite comes with a built-in `Icon` component. You can find detailed usage instructions in the [docs](https://github.com/infinitered/ignite/blob/master/docs/boilerplate/app/components/Icon.md).

**images**
This is where your images will live, such as background images, logos, or any other graphics. You can use various formats such as PNG, JPEG, or GIF for your images.

Another valuable built-in component within Ignite is the `AutoImage` component. You can find detailed usage instructions in the [docs](https://github.com/infinitered/ignite/blob/master/docs/Components-AutoImage.md).

How to use your `icon` or `image` assets:

```typescript
import { Image } from 'react-native';

const MyComponent = () => {
  return (
    <Image source={require('assets/images/my_image.png')} />
  );
};
```

## Running Maestro end-to-end tests

Follow our [Maestro Setup](https://ignitecookbook.com/docs/recipes/MaestroSetup) recipe.

## Next Steps

### Ignite Cookbook

[Ignite Cookbook](https://ignitecookbook.com/) is an easy way for developers to browse and share code snippets (or “recipes”) that actually work.

### Upgrade Ignite boilerplate

Read our [Upgrade Guide](https://ignitecookbook.com/docs/recipes/UpdatingIgnite) to learn how to upgrade your Ignite project.

## Community

⭐️ Help us out by [starring on GitHub](https://github.com/infinitered/ignite), filing bug reports in [issues](https://github.com/infinitered/ignite/issues) or [ask questions](https://github.com/infinitered/ignite/discussions).

💬 Join us on [Slack](https://join.slack.com/t/infiniteredcommunity/shared_invite/zt-1f137np4h-zPTq_CbaRFUOR_glUFs2UA) to discuss.

📰 Make our Editor-in-chief happy by [reading the React Native Newsletter](https://reactnativenewsletter.com/).

---

## Java Version Management for Android Builds

**Android builds require Java 11 or Java 17.**

- This project provides a helper script to switch to Java 17 for Android builds:

```sh
source ./set-java17.sh
```

- This sets `JAVA_HOME` and updates your `PATH` for the current terminal session.
- You can always check your Java version with:

```sh
java -version
```

- If you need to switch back to your default Java version, open a new terminal or set JAVA_HOME accordingly.

**iOS builds are not affected by your Java version.**

## 🚀 AWS Amplify Deployment

### Prerequisites
- AWS Account
- GitHub/GitLab/Bitbucket repository connected to AWS Amplify

### Deployment Steps

1. **Connect Repository to AWS Amplify:**
   - Go to [AWS Amplify Console](https://console.aws.amazon.com/amplify/)
   - Click "New app" → "Host web app"
   - Connect your repository
   - Select your `iDance` repository

2. **Configure Build Settings:**
   - **Frontend build command:** `npx expo export --platform web`
   - **Build output directory:** `dist`
   - Click "Save and deploy"

3. **Environment Variables (Optional):**
   Add these in Amplify Console → App settings → Environment variables:
   ```
   EXPO_PUBLIC_API_URL=https://movesai.club
   NODE_ENV=production
   ```

4. **Custom Domain (Optional):**
   - Go to Amplify Console → Domain management
   - Add your custom domain
   - Configure DNS settings

### Local Web Development

```bash
# Start web development server
npm run web

# Build for web
npm run build:web

# Serve built web files locally
npm run serve:web
```

### Build Configuration Files

- `amplify.yml` - AWS Amplify build configuration
- `webpack.config.js` - Custom webpack configuration for web optimization
- `app.json` - Expo configuration with web platform settings

---
