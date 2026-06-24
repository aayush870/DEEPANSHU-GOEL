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

export default function MRDashboard() {
  const { user, token, logout } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/api/mr/dashboard', token);
      if (res.ok) {
        setData(await res.json());
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const onRefresh = () => { setRefreshing(true); fetchDashboard(); };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  const targetPct = data?.current_target
    ? (data.current_target.achieved_value / data.current_target.target_value * 100)
    : 0;
  const targetColor = targetPct >= 100 ? Colors.achieved : (targetPct >= 60 ? Colors.progress : Colors.failed);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good {new Date().getHours() < 12 ? 'Morning' : 'Evening'},</Text>
          <Text style={styles.userName}>{user?.name || 'MR'}</Text>
        </View>
        <TouchableOpacity testID="mr-logout-btn" onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color={Colors.textMuted} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Attendance Card */}
        <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: data?.attendance_marked ? Colors.achieved : Colors.failed }]}>
          <View style={styles.cardRow}>
            <View style={[styles.iconBg, { backgroundColor: data?.attendance_marked ? '#DCFCE7' : '#FEF2F2' }]}>
              <Ionicons name={data?.attendance_marked ? 'checkmark-circle' : 'time-outline'} size={24}
                color={data?.attendance_marked ? Colors.achieved : Colors.failed} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Today's Attendance</Text>
              <Text style={[styles.cardValue, { color: data?.attendance_marked ? Colors.achieved : Colors.failed }]}>
                {data?.attendance_marked ? 'Marked ✓' : 'Not Marked'}
              </Text>
            </View>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="people-outline" size={22} color={Colors.accent} />
            <Text style={styles.statValue}>{data?.visits_today || 0}</Text>
            <Text style={styles.statLabel}>Visits Today</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="gift-outline" size={22} color={Colors.progress} />
            <Text style={styles.statValue}>{data?.pending_gifts || 0}</Text>
            <Text style={styles.statLabel}>Pending Gifts</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="speedometer-outline" size={22} color={Colors.info} />
            <Text style={styles.statValue}>₹{data?.fuel_today?.expense || 0}</Text>
            <Text style={styles.statLabel}>Fuel Today</Text>
          </View>
        </View>

        {/* Target Progress */}
        {data?.current_target ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Target vs Achievement</Text>
            <View style={styles.targetRow}>
              <View style={styles.targetInfo}>
                <Text style={styles.targetLabel}>Target</Text>
                <Text style={styles.targetValue}>₹{data.current_target.target_value.toLocaleString()}</Text>
              </View>
              <View style={styles.targetInfo}>
                <Text style={styles.targetLabel}>Achieved</Text>
                <Text style={styles.targetValue}>₹{data.current_target.achieved_value.toLocaleString()}</Text>
              </View>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${Math.min(targetPct, 100)}%`, backgroundColor: targetColor }]} />
            </View>
            <Text style={[styles.targetPct, { color: targetColor }]}>{targetPct.toFixed(1)}%</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Target vs Achievement</Text>
            <Text style={styles.emptyText}>No target set for this month</Text>
          </View>
        )}

        {/* Beat Plan */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Today's Beat Plan</Text>
          {data?.beat_plan_today ? (
            <View>
              <Text style={styles.beatArea}>Area: {data.beat_plan_today.area}</Text>
              <Text style={styles.beatInfo}>
                {data.beat_plan_today.doctor_ids?.length || 0} Doctors · Cycle Day {data.beat_plan_today.cycle_day}
              </Text>
            </View>
          ) : (
            <Text style={styles.emptyText}>No beat plan for today</Text>
          )}
        </View>

        {/* Quick Info */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Your Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Employee ID</Text>
            <Text style={styles.infoValue}>{user?.employee_id}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Territory</Text>
            <Text style={styles.infoValue}>{user?.territory || 'Not assigned'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Designation</Text>
            <Text style={styles.infoValue}>{user?.designation}</Text>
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
  greeting: { fontSize: 14, color: Colors.textMuted },
  userName: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  logoutBtn: { padding: 8, borderRadius: 10, backgroundColor: Colors.surfaceAlt },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 18,
    marginBottom: 14, borderWidth: 1, borderColor: Colors.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBg: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardLabel: { fontSize: 13, color: Colors.textMuted, marginBottom: 2 },
  cardValue: { fontSize: 18, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    alignItems: 'center', borderWidth: 1, borderColor: Colors.border,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.textMain, marginTop: 6 },
  statLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginBottom: 12 },
  targetRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  targetInfo: { alignItems: 'center' },
  targetLabel: { fontSize: 12, color: Colors.textMuted },
  targetValue: { fontSize: 18, fontWeight: '700', color: Colors.textMain },
  progressBar: { height: 8, backgroundColor: Colors.surfaceAlt, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  targetPct: { fontSize: 14, fontWeight: '700', textAlign: 'right', marginTop: 6 },
  emptyText: { fontSize: 14, color: Colors.textMuted, fontStyle: 'italic' },
  beatArea: { fontSize: 15, fontWeight: '600', color: Colors.textMain, marginBottom: 4 },
  beatInfo: { fontSize: 13, color: Colors.textMuted },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.surfaceAlt },
  infoLabel: { fontSize: 13, color: Colors.textMuted },
  infoValue: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
});
