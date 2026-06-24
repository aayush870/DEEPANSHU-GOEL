import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';

export default function BeatPlanScreen() {
  const { token } = useAuth();
  const [plans, setPlans] = useState<any[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<'today' | 'weekly'>('today');

  const fetchPlans = useCallback(async () => {
    try {
      const todayRes = await api.get('/api/mr/beat-plan', token);
      if (todayRes.ok) setPlans(await todayRes.json());
      const weeklyRes = await api.get('/api/mr/beat-plan/weekly', token);
      if (weeklyRes.ok) setWeeklyPlans(await weeklyRes.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchPlans(); }, [fetchPlans]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Beat Plan</Text>
      </View>
      <View style={styles.tabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContent}>
          {(['today', 'weekly'] as const).map(t => (
            <View key={t} style={[styles.tab, view === t && styles.tabActive]}>
              <Text
                testID={`beatplan-tab-${t}`}
                style={[styles.tabText, view === t && styles.tabTextActive]}
                onPress={() => setView(t)}
              >{t === 'today' ? "Today's Plan" : 'Weekly Plan'}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPlans(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {view === 'today' ? (
          plans.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="calendar-clear-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No beat plan for today</Text>
              <Text style={styles.emptySubtext}>Admin will assign your daily plan</Text>
            </View>
          ) : plans.map((plan: any) => (
            <View key={plan.id} style={styles.card}>
              <View style={styles.planHeader}>
                <View style={styles.cycleBadge}>
                  <Text style={styles.cycleText}>Day {plan.cycle_day}</Text>
                </View>
                <Text style={styles.planArea}>{plan.area || 'No area'}</Text>
              </View>
              {plan.doctors?.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Doctors ({plan.doctors.length})</Text>
                  {plan.doctors.map((doc: any) => (
                    <View key={doc.id} style={styles.listItem}>
                      <Ionicons name="medkit-outline" size={18} color={Colors.accent} />
                      <View style={styles.listInfo}>
                        <Text style={styles.listName}>{doc.name}</Text>
                        <Text style={styles.listDetail}>{doc.specialization} · {doc.area}</Text>
                      </View>
                      <View style={[styles.classBadge, { backgroundColor: doc.classification === 'activation' ? '#DCFCE7' : doc.classification === 'intent' ? '#FEF3C7' : '#EFF6FF' }]}>
                        <Text style={[styles.classText, { color: doc.classification === 'activation' ? Colors.achieved : doc.classification === 'intent' ? Colors.progress : Colors.accent }]}>
                          {doc.classification}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {plan.chemists?.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Chemists ({plan.chemists.length})</Text>
                  {plan.chemists.map((ch: any) => (
                    <View key={ch.id} style={styles.listItem}>
                      <Ionicons name="storefront-outline" size={18} color={Colors.progress} />
                      <View style={styles.listInfo}>
                        <Text style={styles.listName}>{ch.name}</Text>
                        <Text style={styles.listDetail}>{ch.area}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))
        ) : (
          weeklyPlans.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="calendar-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No weekly plans available</Text>
            </View>
          ) : weeklyPlans.map((day: any) => (
            <View key={day.date} style={styles.card}>
              <Text style={styles.dayDate}>{new Date(day.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              {day.plans.length === 0 ? (
                <Text style={styles.noPlan}>No plan</Text>
              ) : day.plans.map((p: any) => (
                <View key={p.id} style={styles.weeklyPlanRow}>
                  <Text style={styles.weeklyArea}>{p.area || 'No area'}</Text>
                  <Text style={styles.weeklyInfo}>{p.doctor_ids?.length || 0} doctors · Day {p.cycle_day}</Text>
                </View>
              ))}
            </View>
          ))
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  tabs: { height: 56, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabsContent: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  tab: { height: 36, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center', flexShrink: 0 },
  tabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  tabTextActive: { color: Colors.white },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: Colors.border },
  planHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  cycleBadge: { backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  cycleText: { color: Colors.white, fontSize: 12, fontWeight: '700' },
  planArea: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: Colors.textMuted, marginBottom: 8, letterSpacing: 0.3 },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.surfaceAlt },
  listInfo: { flex: 1 },
  listName: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
  listDetail: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  classBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  classText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  emptyCard: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.textMuted, marginTop: 12 },
  emptySubtext: { fontSize: 13, color: Colors.textMuted, marginTop: 4 },
  dayDate: { fontSize: 14, fontWeight: '700', color: Colors.textMain, marginBottom: 8 },
  noPlan: { fontSize: 13, color: Colors.textMuted, fontStyle: 'italic' },
  weeklyPlanRow: { paddingVertical: 6 },
  weeklyArea: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
  weeklyInfo: { fontSize: 12, color: Colors.textMuted },
});
