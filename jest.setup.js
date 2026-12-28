// Native modules are replaced with lightweight doubles so unit tests run in Node.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('react-native-webview', () => {
  const React = require('react');
  const WebView = jest.fn(props => React.createElement('WebView', props));
  return { WebView };
});

jest.mock('react-native-zeroconf', () => {
  const { EventEmitter } = require('events');
  const Zeroconf = jest.fn().mockImplementation(() =>
    Object.assign(new EventEmitter(), { scan: jest.fn(), stop: jest.fn() }),
  );
  return { __esModule: true, default: Zeroconf };
});

// Cold renders of the full app can exceed the default 1s async timeout on CI runners.
const { configure } = require('@testing-library/react-native');
configure({ asyncUtilTimeout: 5000 });
