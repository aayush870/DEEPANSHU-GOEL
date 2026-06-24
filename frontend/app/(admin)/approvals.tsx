import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';

export default function ApprovalsScreen() {
  const { token } = useAuth();
  const [gifts, setGifts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [acting, setActing] = useState('');

  const fetchGifts = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/gift-distributions', token);
      if (res.ok) setGifts(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchGifts(); }, [fetchGifts]);

  const handleAction = async (id: string, status: string) => {
    setActing(id);
    try {
      await api.put(`/api/admin/gift-distributions/${id}/status?status=${status}`, {}, token);
      fetchGifts();
    } catch (e) { console.warn(e); }
    setActing('');
  };

  const filtered = filter === 'all' ? gifts : gifts.filter(g => g.status === filter);

  const statusColor = (s: string) => s === 'approved' ? Colors.achieved : s === 'rejected' ? Colors.failed : Colors.progress;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Gift Approvals</Text>
      </View>

      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
          {['all', 'pending', 'approved', 'rejected'].map(f => (
            <TouchableOpacity
              key={f} testID={`approval-filter-${f}`}
              style={[styles.chip, filter === f && styles.chipActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
                {f !== 'all' ? ` (${gifts.filter(g => g.status === f).length})` : ` (${gifts.length})`}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGifts(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="gift-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No gift distributions</Text>
          </View>
        ) : filtered.map((gift) => (
          <View key={gift.id} style={styles.card}>
            <View style={styles.giftRow}>
              <View style={styles.giftIcon}>
                <Ionicons name="gift" size={22} color={Colors.progress} />
              </View>
              <View style={styles.giftInfo}>
                <Text style={styles.giftName}>{gift.gift_name}</Text>
                <Text style={styles.giftDetail}>Qty: {gift.quantity || '—'}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: statusColor(gift.status) + '18' }]}>
                <Text style={[styles.statusText, { color: statusColor(gift.status) }]}>{gift.status}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>MR: {gift.mr_name}</Text>
              <Text style={styles.metaText}>Doctor: {gift.doctor_name}</Text>
            </View>
            {gift.status === 'pending' && (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  testID={`approve-gift-${gift.id}`}
                  style={[styles.actionBtn, { backgroundColor: Colors.achieved }]}
                  onPress={() => handleAction(gift.id, 'approved')}
                  disabled={acting === gift.id}
                >
                  {acting === gift.id ? <ActivityIndicator color={Colors.white} size="small" /> : (
                    <>
                      <Ionicons name="checkmark" size={16} color={Colors.white} />
                      <Text style={styles.actionText}>Approve</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`reject-gift-${gift.id}`}
                  style={[styles.actionBtn, { backgroundColor: Colors.failed }]}
                  onPress={() => handleAction(gift.id, 'rejected')}
                  disabled={acting === gift.id}
                >
                  <Ionicons name="close" size={16} color={Colors.white} />
                  <Text style={styles.actionText}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  filterRow: { height: 56, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  filterContent: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  chipTextActive: { color: Colors.white },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  emptyCard: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.textMuted, marginTop: 12 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  giftRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  giftIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' },
  giftInfo: { flex: 1 },
  giftName: { fontSize: 15, fontWeight: '700', color: Colors.textMain },
  giftDetail: { fontSize: 12, color: Colors.textMuted },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  metaRow: { flexDirection: 'row', gap: 16, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.surfaceAlt },
  metaText: { fontSize: 12, color: Colors.textMuted },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  actionText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
});
