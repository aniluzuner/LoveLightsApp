declare module 'react-native-zeroconf' {
  import { EventEmitter } from 'events';

  interface ZeroconfService {
    name: string;
    addresses?: string[];
    port?: number;
    txt?: Record<string, string>;
  }

  class Zeroconf extends EventEmitter {
    scan(type?: string, protocol?: string, domain?: string): void;
    stop(): void;
    removeAllListeners(event?: string | symbol): this;
    on(event: 'resolved', listener: (service: ZeroconfService) => void): this;
  }

  export default Zeroconf;
}
