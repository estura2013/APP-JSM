import {
  Crown,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useRole } from '@/components/RoleProvider';
import { ScreenFade } from '@/components/ScreenFade';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingState,
  SectionTitle,
  Segmented,
} from '@/components/ui';
import { colors, contentLayout, radius, spacing } from '@/constants/theme';
import { initials } from '@/lib/format';

type Role = 'admin' | 'staff';

interface Invitation {
  id: string;
  email: string;
  role: Role;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

interface Account {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  online: boolean;
  lastActiveAt: string | null;
}

const roleLabel = (role: Role) => (role === 'admin' ? 'Admin' : 'Salesman');

const lastSeen = (iso: string | null) => {
  if (!iso) return 'No recent activity';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'No recent activity';
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'Active just now';
  if (mins < 60) return `Last active ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Last active ${days}d ago`;
  return `Last active ${formatJoined(iso)}`;
};

const formatJoined = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'accent' | 'green' | 'muted';
}) {
  const color =
    tone === 'green' ? colors.green : tone === 'accent' ? '#93C5FD' : colors.text;
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export default function WorkspaceScreen() {
  const { isAdmin, user, loading: roleLoading } = useRole();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const [pendingRevoke, setPendingRevoke] = useState<Invitation | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetch('/api/workspace', { credentials: 'include' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? 'Could not load the workspace.');
      }
      const data = (await res.json()) as {
        accounts: Account[];
        invitations: Invitation[];
      };
      setAccounts(data.accounts);
      setInvitations(data.invitations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (roleLoading) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void load();
  }, [roleLoading, isAdmin, load]);

  const pendingInvitations = useMemo(
    () => invitations.filter((i) => i.status === 'pending'),
    [invitations],
  );
  const onlineCount = useMemo(
    () => accounts.filter((a) => a.online).length,
    [accounts],
  );

  const openInvite = () => {
    setEmail('');
    setRole('staff');
    setFormError('');
    setNotice('');
    setInviteOpen(true);
  };

  const sendInvitation = async () => {
    setFormError('');
    const trimmed = email.trim();
    if (!trimmed) {
      setFormError('Enter an email address');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFormError('Enter a valid email address');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/workspace/invitations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data?.error ?? 'Could not send the invitation.');
        return;
      }
      setInviteOpen(false);
      setNotice(`Invitation sent to ${trimmed} as ${roleLabel(role)}.`);
      await load();
    } catch {
      setFormError('Could not reach the server. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const revoke = async () => {
    if (!pendingRevoke) return;
    setRevoking(true);
    try {
      const res = await fetch(
        `/api/workspace/invitations/${pendingRevoke.id}`,
        { method: 'DELETE', credentials: 'include' },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? 'Could not revoke the invitation.');
      }
      await load();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setRevoking(false);
      setPendingRevoke(null);
    }
  };

  if (roleLoading || (isAdmin && loading)) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <LoadingState label="Loading workspace…" />
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={[styles.scroll, contentLayout]}>
          <Card>
            <EmptyState
              title="Admins only"
              message="Only workspace admins can manage invitations and accounts."
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenFade>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scroll, contentLayout]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>JSM Ledger</Text>
              <Text style={styles.title}>Workspace Control</Text>
              <Text style={styles.subtitle}>
                Invite your salesmen and see who has access right now.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh workspace"
              onPress={() => void load()}
              style={styles.refresh}
            >
              <RefreshCw color={colors.textMuted} size={18} />
            </Pressable>
          </View>

          <View style={styles.metricsRow}>
            <Metric label="Accounts" value={accounts.length} tone="accent" />
            <Metric label="Active now" value={onlineCount} tone="green" />
            <Metric
              label="Invites pending"
              value={pendingInvitations.length}
              tone="muted"
            />
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{notice}</Text>
              <Pressable onPress={() => setNotice('')} hitSlop={8}>
                <X color={colors.green} size={16} />
              </Pressable>
            </View>
          ) : null}

          <Card style={styles.inviteCard}>
            <View style={styles.inviteRow}>
              <View style={styles.inviteIcon}>
                <UserPlus color={colors.accent} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteTitle}>Invite a teammate</Text>
                <Text style={styles.inviteText}>
                  Only the invited email can create an account. Choose Admin or
                  Salesman access.
                </Text>
              </View>
            </View>
            <Button label="Send invitation" onPress={openInvite} />
          </Card>

          <SectionTitle
            title="Active accounts"
            action={<Text style={styles.sectionCount}>{accounts.length}</Text>}
          />
          <View style={styles.list}>
            {accounts.map((account) => {
              const isSelf = account.id === user?.id;
              return (
                <View key={account.id} style={styles.accountRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(account.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.accountName} numberOfLines={1}>
                        {account.name}
                      </Text>
                      {isSelf ? <Badge label="You" tone="neutral" /> : null}
                    </View>
                    <Text style={styles.accountEmail} numberOfLines={1}>
                      {account.email}
                    </Text>
                    <View style={styles.metaRow}>
                      <Badge
                        label={roleLabel(account.role)}
                        tone={account.role === 'admin' ? 'accent' : 'neutral'}
                      />
                      <View style={styles.status}>
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor: account.online
                                ? colors.green
                                : colors.textFaint,
                            },
                          ]}
                        />
                        <Text style={styles.statusText}>
                          {account.online ? 'Active now' : lastSeen(account.lastActiveAt)}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Text style={styles.joined}>Joined {formatJoined(account.createdAt)}</Text>
                </View>
              );
            })}
          </View>

          <SectionTitle
            title="Pending invitations"
            action={
              <Text style={styles.sectionCount}>{pendingInvitations.length}</Text>
            }
          />
          {pendingInvitations.length === 0 ? (
            <Card>
              <EmptyState
                title="No pending invitations"
                message="Invite a salesman to give them access to the ledger."
                action={
                  <Button label="Invite teammate" onPress={openInvite} />
                }
              />
            </Card>
          ) : (
            <View style={styles.list}>
              {pendingInvitations.map((invite) => (
                <View key={invite.id} style={styles.inviteItem}>
                  <View style={styles.mailIcon}>
                    <Mail color={colors.textMuted} size={16} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.accountName} numberOfLines={1}>
                      {invite.email}
                    </Text>
                    <View style={styles.metaRow}>
                      <Badge
                        label={roleLabel(invite.role)}
                        tone={invite.role === 'admin' ? 'accent' : 'neutral'}
                      />
                      <Text style={styles.statusText}>
                        Waiting to sign up · {formatJoined(invite.createdAt)}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Revoke invitation for ${invite.email}`}
                    onPress={() => setPendingRevoke(invite)}
                    style={styles.revokeButton}
                  >
                    <Trash2 color={colors.danger} size={18} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <View style={styles.hintRow}>
            <ShieldCheck color={colors.textFaint} size={14} />
            <Text style={styles.hintText}>
              Invitations are enforced on the server — an uninvited email cannot
              sign up.
            </Text>
          </View>
        </ScrollView>
      </ScreenFade>

      <Modal visible={inviteOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Invite teammate</Text>
              <Pressable onPress={() => setInviteOpen(false)} hitSlop={10}>
                <X color={colors.textMuted} size={22} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Field
                label="Email address"
                error={formError}
                hint="This is the only email that will be able to sign up."
              >
                <Input
                  value={email}
                  onChangeText={setEmail}
                  placeholder="salesman@company.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={!sending}
                />
              </Field>

              <Field label="Account type">
                <Segmented
                  options={[
                    { value: 'staff', label: 'Salesman' },
                    { value: 'admin', label: 'Admin' },
                  ]}
                  value={role}
                  onChange={setRole}
                />
              </Field>

              <View style={styles.roleNote}>
                <Crown color={colors.textFaint} size={14} />
                <Text style={styles.hintText}>
                  {role === 'admin'
                    ? 'Admins can remove entries/customers and manage the workspace.'
                    : 'Salesmen can add entries and customers but cannot delete.'}
                </Text>
              </View>

              <Button
                label="Send invitation"
                onPress={sendInvitation}
                loading={sending}
                style={{ marginTop: spacing.sm }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        visible={Boolean(pendingRevoke)}
        title="Revoke invitation"
        message={
          pendingRevoke
            ? `Revoke the invitation for ${pendingRevoke.email}? They will no longer be able to sign up with this email.`
            : ''
        }
        confirmLabel={revoking ? 'Revoking…' : 'Revoke'}
        onConfirm={revoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 150 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  kicker: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },
  refresh: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  metric: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  metricValue: { fontSize: 22, fontWeight: '800' },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  errorBox: {
    backgroundColor: colors.redSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: '#FCA5A5', fontSize: 13, lineHeight: 18 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { color: colors.green, fontSize: 13, flex: 1, lineHeight: 18 },
  inviteCard: { marginBottom: spacing.xl, gap: spacing.md },
  inviteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  inviteIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  inviteText: {
    color: colors.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  sectionCount: { color: colors.textFaint, fontSize: 13, fontWeight: '700' },
  list: { gap: spacing.sm, marginBottom: spacing.xl },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#93C5FD', fontWeight: '800', fontSize: 14 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  accountName: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
  accountEmail: { color: colors.textMuted, fontSize: 12.5, marginTop: 1 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: colors.textFaint, fontSize: 11.5 },
  joined: {
    color: colors.textFaint,
    fontSize: 11,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  inviteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  mailIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revokeButton: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.redSoft,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginTop: spacing.sm,
  },
  hintText: { color: colors.textFaint, fontSize: 11.5, flex: 1, lineHeight: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg * 1.5,
    borderTopRightRadius: radius.lg * 1.5,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  roleNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
});