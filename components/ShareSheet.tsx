import { Check, Copy, Share2, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';
import { copyText, shareText } from '@/lib/share';

export function ShareSheet({
  visible,
  title,
  message,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleCopy = async () => {
    const ok = await copyText(message);
    setCopied(ok);
    setStatus(ok ? 'Copied to clipboard' : 'Could not copy');
    if (ok) setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const outcome = await shareText(title, message);
    setStatus(
      outcome === 'shared'
        ? 'Shared'
        : outcome === 'copied'
          ? 'Copied to clipboard'
          : 'Could not share',
    );
  };

  const handleClose = () => {
    setStatus(null);
    setCopied(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>
                Copy the statement and paste it in WhatsApp or any chat.
              </Text>
            </View>
            <Pressable onPress={handleClose} hitSlop={10}>
              <X color={colors.textMuted} size={22} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.preview}
            contentContainerStyle={styles.previewContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.previewText} selectable>
              {message}
            </Text>
          </ScrollView>

          {status ? (
            <View style={styles.statusRow}>
              <Check color={colors.green} size={14} />
              <Text style={styles.statusText}>{status}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              label={copied ? 'Copied' : 'Copy Text'}
              variant="secondary"
              onPress={handleCopy}
              style={{ flex: 1 }}
            />
            <Button label="Share" onPress={handleShare} style={{ flex: 1 }} />
          </View>

          <Pressable style={styles.copyRow} onPress={handleCopy}>
            <Copy color={colors.accent} size={16} />
            <Text style={styles.copyRowText}>Select and copy manually</Text>
            <Share2 color={colors.textFaint} size={14} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg * 1.5,
    borderTopRightRadius: radius.lg * 1.5,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '86%',
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  preview: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  previewContent: { padding: spacing.md },
  previewText: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 19,
    userSelect: 'text',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  statusText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    justifyContent: 'center',
  },
  copyRowText: { color: colors.accent, fontSize: 12, fontWeight: '600' },
});
