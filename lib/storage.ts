import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'bizflow:';

export async function getTable<T>(name: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + name);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch (e) {
    return [];
  }
}

export async function setTable<T>(name: string, data: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + name, JSON.stringify(data));
  } catch (e) {
    // ignore write errors (e.g. storage full) - app remains usable in-memory
  }
}

export async function getItem<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (e) {
    return null;
  }
}

export async function setItem<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (e) {
    // ignore
  }
}

export async function removeItem(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFIX + key);
  } catch (e) {
    // ignore
  }
}

export async function clearAll(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((k) => k.startsWith(PREFIX));
    await AsyncStorage.multiRemove(mine);
  } catch (e) {
    // ignore
  }
}
