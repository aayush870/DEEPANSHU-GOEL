import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';
import CameraCapture from '@/src/components/CameraCapture';

export default function GiftsScreen() {
  const { token } = useAuth();
  const [gifts, setGifts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cameraGiftId, setCameraGiftId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState('');
  const [message, setMessage] = useState('');

  const fetchGifts = useCallback(async () => {
    try {
      const res = await api.get('/api/mr/gift-distributions', token);
      if (res.ok) setGifts(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchGifts(); }, [fetchGifts]);

  const handlePhotoCapture = async (base64: string) => {
    if (!cameraGiftId) return;
    setSubmitting(cameraGiftId);
    setCameraGiftId(null);
    setMessage('');
    try {
      const res = await api.post(`/api/mr/gift-distributions/${cameraGiftId}/submit`, { photo_base64: base64 }, token);
      if (res.ok) {
        setMessage('Photo proof submitted successfully!');
        fetchGifts();
      } else {
        const data = await res.json();
        setMessage(data.detail || 'Failed to submit');
      }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting('');
  };

  const statusColor = (s: string) => s === 'approved' ? Colors.achieved : s === 'rejected' ? Colors.failed : Colors.progress;
  const statusIcon = (s: string) => s === 'approved' ? 'checkmark-circle' : s === 'rejected' ? 'close-circle' : 'time';

  const pending = gifts.filter(g => g.status === 'pending');
  const completed = gifts.filter(g => g.status !== 'pending');

  if (cameraGiftId) {
    return (
      <CameraCapture
        onCapture={handlePhotoCapture}
        onCancel={() => setCameraGiftId(null)}
        facing="back"
        title="Capture Gift Proof"
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Gift Distributions</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGifts(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {message ? (
          <View style={[styles.msgBox, { backgroundColor: message.includes('success') ? '#DCFCE7' : '#FEF2F2' }]}>
            <Ionicons name={message.includes('success') ? 'checkmark-circle' : 'alert-circle'} size={18}
              color={message.includes('success') ? Colors.achieved : Colors.failed} />
            <Text style={[styles.msgText, { color: message.includes('success') ? Colors.achieved : Colors.failed }]}>{message}</Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : gifts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="gift-outline" size={56} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No gift assignments yet</Text>
            <Text style={styles.emptySubtext}>Admin will assign gifts for distribution</Text>
          </View>
        ) : (
          <>
            {pending.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Pending ({pending.length})</Text>
                {pending.map(gift => (
                  <View key={gift.id} style={styles.card}>
                    <View style={styles.giftRow}>
                      <View style={[styles.giftIcon, { backgroundColor: '#FEF3C7' }]}>
                        <Ionicons name="gift" size={22} color={Colors.progress} />
                      </View>
                      <View style={styles.giftInfo}>
                        <Text style={styles.giftName}>{gift.gift_name}</Text>
                        <Text style={styles.giftDoctor}>Dr. {gift.doctor_name}</Text>
                        {gift.quantity ? <Text style={styles.giftQty}>Qty: {gift.quantity}</Text> : null}
                      </View>
                    </View>
                    <TouchableOpacity
                      testID={`capture-gift-proof-${gift.id}`}
                      style={styles.captureBtn}
                      onPress={() => setCameraGiftId(gift.id)}
                      disabled={submitting === gift.id}
                    >
                      {submitting === gift.id ? (
                        <ActivityIndicator color={Colors.white} size="small" />
                      ) : (
                        <>
                          <Ionicons name="camera" size={18} color={Colors.white} />
                          <Text style={styles.captureBtnText}>Capture & Submit Proof</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {completed.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Completed ({completed.length})</Text>
                {completed.map(gift => (
                  <View key={gift.id} style={styles.card}>
                    <View style={styles.giftRow}>
                      <View style={[styles.giftIcon, { backgroundColor: statusColor(gift.status) + '18' }]}>
                        <Ionicons name={statusIcon(gift.status) as any} size={22} color={statusColor(gift.status)} />
                      </View>
                      <View style={styles.giftInfo}>
                        <Text style={styles.giftName}>{gift.gift_name}</Text>
                        <Text style={styles.giftDoctor}>Dr. {gift.doctor_name}</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: statusColor(gift.status) + '18' }]}>
                        <Text style={[styles.statusText, { color: statusColor(gift.status) }]}>
                          {gift.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  msgBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, marginBottom: 14 },
  msgText: { fontSize: 13, flex: 1 },
  emptyCard: { alignItems: 'center', padding: 48 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textMuted, marginTop: 16 },
  emptySubtext: { fontSize: 14, color: Colors.textMuted, marginTop: 4 },
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.textMuted, marginBottom: 10, letterSpacing: 0.3, textTransform: 'uppercase' },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  giftRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  giftIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  giftInfo: { flex: 1 },
  giftName: { fontSize: 15, fontWeight: '700', color: Colors.textMain },
  giftDoctor: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  giftQty: { fontSize: 12, color: Colors.accent, marginTop: 2 },
  captureBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary, paddingVertical: 12, borderRadius: 10, marginTop: 12,
  },
  captureBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
});
