import { Platform, Share as RNShare } from 'react-native';
import * as Clipboard from 'expo-clipboard';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

const canUseWebShare = () =>
  Platform.OS === 'web' &&
  typeof navigator !== 'undefined' &&
  typeof navigator.share === 'function';

/**
 * Copies text, preferring the async Clipboard API and falling back to
 * expo-clipboard's legacy execCommand path (needed inside cross-origin
 * iframes where navigator.clipboard is often blocked).
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
};

/**
 * Shares a plain-text statement.
 * - Web with Web Share API: opens the native share sheet (WhatsApp, etc.)
 * - Web without it: copies to the clipboard so it can be pasted anywhere
 * - Native: uses the React Native share sheet
 */
export async function shareText(
  title: string,
  message: string,
): Promise<ShareOutcome> {
  try {
    if (canUseWebShare()) {
      await navigator.share({ title, text: message });
      return 'shared';
    }

    if (Platform.OS === 'web') {
      return (await copyText(message)) ? 'copied' : 'failed';
    }

    await RNShare.share({ title, message });
    return 'shared';
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === 'AbortError') return 'shared';
    return (await copyText(message)) ? 'copied' : 'failed';
  }
}
