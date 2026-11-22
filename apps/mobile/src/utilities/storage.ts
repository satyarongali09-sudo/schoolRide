/**
 * SchoolRide Secure Storage Adapter
 * Integrates Expo SecureStore (backed by Android Keystore and iOS Keychain).
 * In release builds, hardware-backed Keystore is strictly enforced;
 * silent fallback to insecure storage is completely prohibited.
 * In development or test environments, explicit warnings are emitted if falling back.
 */

import * as SecureStore from 'expo-secure-store';

export class SecureStoreUnavailableError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'SecureStoreUnavailableError';
  }
}

class MemoryStorageFallback {
  private store = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  public removeItem(key: string): void {
    this.store.delete(key);
  }

  public clear(): void {
    this.store.clear();
  }
}

const memoryFallback = new MemoryStorageFallback();

/**
 * Determines if the current runtime is a production / release environment.
 * In React Native release builds, __DEV__ is defined as false.
 */
function isReleaseBuild(): boolean {
  if (typeof __DEV__ !== 'undefined') {
    return !__DEV__;
  }
  return process.env.NODE_ENV === 'production';
}

export const SecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      const isAvailable = await SecureStore.isAvailableAsync().catch(() => false);
      if (isAvailable) {
        return await SecureStore.getItemAsync(key);
      }
      if (isReleaseBuild()) {
        throw new SecureStoreUnavailableError(
          'Hardware-backed SecureStore (Android KeyStore) is unavailable on this device. Insecure session fallback is strictly prohibited in release builds.'
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore unavailable for getItem('${key}'). Using in-memory fallback (DEV/TEST only).`
      );
      return memoryFallback.getItem(key);
    } catch (error) {
      if (isReleaseBuild()) {
        if (error instanceof SecureStoreUnavailableError) throw error;
        throw new SecureStoreUnavailableError(
          `SecureStore failed to retrieve key '${key}' in release build.`,
          error
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore getItem error for '${key}':`,
        error
      );
      return memoryFallback.getItem(key);
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      const isAvailable = await SecureStore.isAvailableAsync().catch(() => false);
      if (isAvailable) {
        await SecureStore.setItemAsync(key, value, {
          keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
        });
        return;
      }
      if (isReleaseBuild()) {
        throw new SecureStoreUnavailableError(
          'Hardware-backed SecureStore (Android KeyStore) is unavailable on this device. Insecure session fallback is strictly prohibited in release builds.'
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore unavailable for setItem('${key}'). Using in-memory fallback (DEV/TEST only).`
      );
      memoryFallback.setItem(key, value);
    } catch (error) {
      if (isReleaseBuild()) {
        if (error instanceof SecureStoreUnavailableError) throw error;
        throw new SecureStoreUnavailableError(
          `SecureStore failed to store key '${key}' in release build.`,
          error
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore setItem error for '${key}':`,
        error
      );
      memoryFallback.setItem(key, value);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      const isAvailable = await SecureStore.isAvailableAsync().catch(() => false);
      if (isAvailable) {
        await SecureStore.deleteItemAsync(key);
        return;
      }
      if (isReleaseBuild()) {
        throw new SecureStoreUnavailableError(
          'Hardware-backed SecureStore (Android KeyStore) is unavailable on this device. Insecure session fallback is strictly prohibited in release builds.'
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore unavailable for removeItem('${key}'). Using in-memory fallback (DEV/TEST only).`
      );
      memoryFallback.removeItem(key);
    } catch (error) {
      if (isReleaseBuild()) {
        if (error instanceof SecureStoreUnavailableError) throw error;
        throw new SecureStoreUnavailableError(
          `SecureStore failed to remove key '${key}' in release build.`,
          error
        );
      }
      console.warn(
        `[SecureStorageAdapter:DEV_FALLBACK] SecureStore removeItem error for '${key}':`,
        error
      );
      memoryFallback.removeItem(key);
    }
  },

  // Helper for tests to reset fallback storage
  _clearMemoryFallback(): void {
    memoryFallback.clear();
  },

  // Exported for testing security fallback behavior
  _isReleaseBuild(): boolean {
    return isReleaseBuild();
  },
};
