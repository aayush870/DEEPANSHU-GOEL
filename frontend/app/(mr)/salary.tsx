import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';

export default function SalaryScreen() {
  const { token } = useAuth();
  const [salary, setSalary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const fetchSalary = useCallback(async () => {
    try {
      const res = await api.get(`/api/mr/salary?month=${month}&year=${year}`, token);
      if (res.ok) setSalary(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, month, year]);

  useEffect(() => { fetchSalary(); }, [fetchSalary]);

  const MONTHS = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  const hasSalary = salary && !salary.message;
  const finalSalary = hasSalary ? salary.final_salary : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Salary</Text>
        <Text style={styles.headerSub}>{MONTHS[month]} {year}</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSalary(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {!hasSalary ? (
          <View style={styles.emptyCard}>
            <Ionicons name="wallet-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No salary record for this month</Text>
            <Text style={styles.emptySubtext}>Contact admin for salary details</Text>
          </View>
        ) : (
          <>
            {/* Total Card */}
            <View style={[styles.card, styles.totalCard]}>
              <Text style={styles.totalLabel}>Net Payable</Text>
              <Text style={styles.totalValue}>₹{finalSalary.toLocaleString()}</Text>
              <Text style={styles.totalSub}>{MONTHS[month]} {year}</Text>
            </View>

            {/* Earnings */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Earnings</Text>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Basic Salary</Text>
                <Text style={styles.salaryValue}>₹{(salary.basic_salary || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Allowances</Text>
                <Text style={styles.salaryValue}>₹{(salary.allowances || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Incentives</Text>
                <Text style={styles.salaryValue}>₹{(salary.incentives || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>CNG/Fuel Charges</Text>
                <Text style={styles.salaryValue}>₹{(salary.cng_fuel_charges || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Other Payments</Text>
                <Text style={styles.salaryValue}>₹{(salary.other_payments || 0).toLocaleString()}</Text>
              </View>
              <View style={[styles.salaryRow, styles.totalRow]}>
                <Text style={styles.salaryTotalLabel}>Total Earnings</Text>
                <Text style={[styles.salaryValue, { color: Colors.achieved }]}>
                  ₹{((salary.basic_salary || 0) + (salary.allowances || 0) + (salary.incentives || 0) + (salary.cng_fuel_charges || 0) + (salary.other_payments || 0)).toLocaleString()}
                </Text>
              </View>
            </View>

            {/* Deductions */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Deductions</Text>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Deductions</Text>
                <Text style={[styles.salaryValue, { color: Colors.failed }]}>-₹{(salary.deductions || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Advance Payments</Text>
                <Text style={[styles.salaryValue, { color: Colors.failed }]}>-₹{(salary.advance_payments || 0).toLocaleString()}</Text>
              </View>
              <View style={styles.salaryRow}>
                <Text style={styles.salaryLabel}>Penalties</Text>
                <Text style={[styles.salaryValue, { color: Colors.failed }]}>-₹{(salary.penalties || 0).toLocaleString()}</Text>
              </View>
              <View style={[styles.salaryRow, styles.totalRow]}>
                <Text style={styles.salaryTotalLabel}>Total Deductions</Text>
                <Text style={[styles.salaryValue, { color: Colors.failed }]}>
                  -₹{((salary.deductions || 0) + (salary.advance_payments || 0) + (salary.penalties || 0)).toLocaleString()}
                </Text>
              </View>
            </View>
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  headerSub: { fontSize: 14, color: Colors.textMuted },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  emptyCard: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.textMuted, marginTop: 12 },
  emptySubtext: { fontSize: 13, color: Colors.textMuted, marginTop: 4 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: Colors.border },
  totalCard: { backgroundColor: Colors.primary, borderColor: Colors.primary, alignItems: 'center', paddingVertical: 28 },
  totalLabel: { fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  totalValue: { fontSize: 36, fontWeight: '900', color: Colors.white, marginTop: 4 },
  totalSub: { fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginBottom: 12 },
  salaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.surfaceAlt },
  salaryLabel: { fontSize: 14, color: Colors.textMuted },
  salaryValue: { fontSize: 15, fontWeight: '600', color: Colors.textMain },
  totalRow: { borderBottomWidth: 0, marginTop: 4, paddingTop: 14, borderTopWidth: 2, borderTopColor: Colors.border },
  salaryTotalLabel: { fontSize: 14, fontWeight: '700', color: Colors.textMain },
});
