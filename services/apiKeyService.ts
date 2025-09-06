const API_KEY_STORAGE_KEY = 'gemini-api-key';

/**
 * Retrieves the API key from localStorage.
 * @returns The stored API key or null if not found.
 */
export const getApiKey = (): string | null => {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY);
  } catch (error) {
    console.error("Could not access localStorage:", error);
    return null;
  }
};

/**
 * Saves the API key to localStorage.
 * @param key The API key to save.
 */
export const setApiKey = (key: string): void => {
  try {
    if (key) {
      localStorage.setItem(API_KEY_STORAGE_KEY, key);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch (error) {
    console.error("Could not access localStorage:", error);
  }
};
