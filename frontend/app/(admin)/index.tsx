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

export default function AdminDashboard() {
  const { user, token, logout } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/dashboard', token);
      if (res.ok) setData(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  const stats = [
    { icon: 'people', label: 'Total MRs', value: data?.total_employees || 0, color: Colors.accent },
    { icon: 'checkmark-circle', label: 'Present Today', value: data?.present_today || 0, color: Colors.achieved },
    { icon: 'close-circle', label: 'Absent Today', value: data?.absent_today || 0, color: Colors.failed },
    { icon: 'medkit', label: 'Total Doctors', value: data?.total_doctors || 0, color: Colors.info },
    { icon: 'gift', label: 'Pending Approvals', value: data?.pending_gift_approvals || 0, color: Colors.progress },
    { icon: 'footsteps', label: 'Visits Today', value: data?.total_visits_today || 0, color: Colors.primary },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Admin Panel</Text>
          <Text style={styles.userName}>{user?.name || 'Admin'}</Text>
        </View>
        <TouchableOpacity testID="admin-logout-btn" onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color={Colors.textMuted} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchDashboard(); }} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsGrid}>
          {stats.map((s, i) => (
            <View key={i} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: s.color + '18' }]}>
                <Ionicons name={s.icon as any} size={22} color={s.color} />
              </View>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Monthly Attendance Trend */}
        {data?.monthly_attendance?.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Attendance Trend (6 Months)</Text>
            {data.monthly_attendance.map((m: any) => {
              const maxPresent = Math.max(...data.monthly_attendance.map((mm: any) => mm.present), 1);
              const pct = (m.present / maxPresent) * 100;
              return (
                <View key={m.month} style={styles.trendRow}>
                  <Text style={styles.trendMonth}>{m.month}</Text>
                  <View style={styles.trendBarBg}>
                    <View style={[styles.trendBar, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.trendValue}>{m.present}</Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {[
              { icon: 'person-add-outline', label: 'Add MR', tab: 'employees' },
              { icon: 'medkit-outline', label: 'Add Doctor', tab: 'doctors' },
              { icon: 'checkmark-done-outline', label: 'Approvals', tab: 'approvals' },
              { icon: 'settings-outline', label: 'Config', tab: 'settings' },
            ].map((a, i) => (
              <View key={i} style={styles.actionBtn}>
                <View style={styles.actionIcon}>
                  <Ionicons name={a.icon as any} size={24} color={Colors.primary} />
                </View>
                <Text style={styles.actionLabel}>{a.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  greeting: { fontSize: 12, color: Colors.textMuted, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: '600' },
  userName: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  logoutBtn: { padding: 8, borderRadius: 10, backgroundColor: Colors.surfaceAlt },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statCard: {
    width: '48%', backgroundColor: Colors.surface, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: Colors.border, flexGrow: 1, flexBasis: '45%',
  },
  statIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { fontSize: 24, fontWeight: '800', color: Colors.textMain },
  statLabel: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginBottom: 14 },
  trendRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  trendMonth: { fontSize: 12, color: Colors.textMuted, width: 60 },
  trendBarBg: { flex: 1, height: 10, backgroundColor: Colors.surfaceAlt, borderRadius: 5, overflow: 'hidden' },
  trendBar: { height: '100%', backgroundColor: Colors.accent, borderRadius: 5 },
  trendValue: { fontSize: 13, fontWeight: '700', color: Colors.textMain, width: 30, textAlign: 'right' },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionBtn: { alignItems: 'center', width: '22%' },
  actionIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 6, textAlign: 'center' },
});
