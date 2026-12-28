# LoveLightsApp

A React Native application built with TypeScript for discovering, setting up, and controlling Wi-Fi LED devices based on ESP hardware and WLED-compatible interfaces.

LoveLightsApp is designed to make connecting to a local LED controller straightforward: configure the device's Wi-Fi connection, discover it on the local network, and open its control interface from the mobile app.

> **Project direction:** The current focus is ESP/WLED-style LED controllers. A broader IoT discovery and control platform—with support for additional protocols and device types—is a future development goal, not a claim of current universal compatibility.

## Features

- Wi-Fi setup flow for supported LED controllers
- Local-network device discovery using mDNS / Zeroconf
- Device connection status checks
- WebView-based access to the device's control interface
- Saved device information for easier access
- React Native and TypeScript codebase
- Android and iOS project configuration

Feature availability may vary by platform and by the firmware running on the target device.

## Technology

- React Native
- TypeScript
- React Native WebView
- AsyncStorage
- Zeroconf / mDNS discovery
- Native Android and iOS project configuration

## Requirements

Install the following tools before building:

- Node.js (use a version compatible with the project's React Native dependencies)
- npm
- Android Studio and Android SDK for Android builds
- Xcode and CocoaPods for iOS builds (macOS required)
- A supported ESP/WLED-style LED controller on a local Wi-Fi network for device testing

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd LoveLightsApp
```

Replace `<repository-url>` with the URL of your Git repository.

### 2. Install JavaScript dependencies

```bash
npm ci
```

If the repository does not contain a `package-lock.json`, use `npm install` instead.

### 3. Start Metro

```bash
npm start
```

### 4. Run on Android

In another terminal:

```bash
npm run android
```

You can also open the `android` directory in Android Studio and build or run the app from there.

### 5. Run on iOS

On macOS:

```bash
cd ios
pod install
cd ..
npm run ios
```

## Device Setup and Connection

1. Power on a compatible LED controller.
2. Follow the app's setup flow to connect to the controller's setup access point, if required by its firmware.
3. Provide the Wi-Fi network details requested by the app.
4. Ensure the controller and phone are connected to the same local network.
5. Use the app's device discovery and control screen to locate and open the controller.

The exact setup behavior depends on the firmware and network configuration of the device.

## Development Checks

Run TypeScript checking:

```bash
npx tsc --noEmit
```

Run unit and component tests (Jest and React Native Testing Library):

```bash
npm test
```

Run end-to-end tests (Playwright). By default these run against a local mock device that implements the controller's HTTP API. To run them against real hardware, set the device address first:

```bash
npx playwright install chromium   # first run only
npm run test:e2e

# Against a real controller (read-only checks; Wi-Fi provisioning tests are skipped)
LOVELIGHTS_DEVICE_URL=http://192.168.1.50 npm run test:e2e
```

Tests run automatically on pushes to `main` and on pull requests via `.github/workflows/test.yml`.

Build and run the Android app using the project's configured React Native workflow. Native discovery, local-network permissions, and device connectivity should also be tested on physical devices.

## Contributing

Contributions, bug reports, and feature suggestions are welcome.

When submitting changes:

1. Keep platform-specific behavior documented.
2. Test on a physical device where native networking or discovery is involved.
3. Run the available TypeScript checks and tests.
4. Avoid committing credentials, signing keys, or private configuration.

## License

No license has been specified yet. Until a license is added to the repository, all rights remain with the copyright holder and reuse should not be assumed to be permitted.
