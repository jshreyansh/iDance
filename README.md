# iDance

[![Download on the App Store](https://www.svgrepo.com/show/303128/download-on-the-app-store-apple-logo.svg)](https://apps.apple.com/in/app/dance-buddy-learn-any-dance/id6752668955)

iDance is a comprehensive dance learning application built with React Native and Expo. The app provides an immersive experience for users to learn, practice, and master various dance styles through video tutorials, challenges, and AI-powered coaching features.

## Project Description

iDance is a cross-platform mobile and web application that enables users to:
- Learn dance moves from video tutorials
- Participate in dance challenges
- Track their progress and activity
- Get AI-powered movement analysis and coaching
- Build a personalized dance library

The frontend is built with React Native using Expo, and the backend uses Python FastAPI with MongoDB for data storage.

## How to Run

To run the `main.py` script, execute the following command in your terminal:

```bash
python main.py
```

**Note:** Make sure you have Python installed and all required dependencies are installed. If you're using a virtual environment, activate it first:

```bash
# Create virtual environment (if not already created)
python -m venv venv

# Activate virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the script
python main.py
```

## How to Test

To run the tests for this project, execute the following command in your terminal:

```bash
pytest test_main.py
```

For more verbose output and detailed test results:

```bash
pytest test_main.py -v
```

To run all tests in the project:

```bash
pytest
```

**Note:** Ensure that pytest is installed. If not, install it using:

```bash
pip install pytest
```

---

## Frontend Development

This project also includes a React Native frontend. To run the frontend:

```bash
# Install dependencies
npm install

# Start the development server
npm start

# Run on iOS
npm run ios

# Run on Android
npm run android

# Run on web
npm run web
```

For more information about the frontend setup and deployment, refer to the existing documentation in the project.
