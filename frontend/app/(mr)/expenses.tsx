import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';

export default function ExpensesScreen() {
  const { token } = useAuth();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [todayExpense, setTodayExpense] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reading, setReading] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const today = new Date().toISOString().split('T')[0];
  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  const fetchExpenses = useCallback(async () => {
    try {
      const res = await api.get(`/api/mr/fuel-expenses?month=${currentMonth}`, token);
      if (res.ok) {
        const data = await res.json();
        setExpenses(data);
        setTodayExpense(data.find((e: any) => e.date === today) || null);
      }
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, currentMonth, today]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

  const submitReading = async (type: 'start' | 'end') => {
    if (!reading.trim()) { setMessage('Please enter a reading'); return; }
    setSubmitting(true);
    setMessage('');
    try {
      const res = await api.post('/api/mr/fuel-expenses', {
        reading: parseFloat(reading),
        photo_base64: '',
        reading_type: type,
      }, token);
      const data = await res.json();
      if (res.ok) {
        setMessage(`${type === 'start' ? 'Start' : 'End'} reading saved!`);
        setReading('');
        fetchExpenses();
      } else {
        setMessage(data.detail || 'Failed to save');
      }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting(false);
  };

  const totalExpense = expenses.reduce((sum, e) => sum + (e.expense || 0), 0);
  const totalDistance = expenses.reduce((sum, e) => sum + (e.distance || 0), 0);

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
        <Text style={styles.headerTitle}>Fuel Expenses</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchExpenses(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Bike Info */}
        <View style={[styles.card, styles.bikeCard]}>
          <Ionicons name="bicycle" size={28} color={Colors.primary} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.bikeName}>Bajaj Freedom 125 CNG</Text>
            <Text style={styles.bikeRate}>Rate: ₹{todayExpense?.fuel_rate || 1}/km</Text>
          </View>
        </View>

        {/* Today's Entry */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Today's Meter Reading</Text>
          {todayExpense ? (
            <View>
              <View style={styles.readingRow}>
                <View style={styles.readingItem}>
                  <Text style={styles.readingLabel}>Start</Text>
                  <Text style={styles.readingValue}>{todayExpense.start_reading} km</Text>
                </View>
                <Ionicons name="arrow-forward" size={20} color={Colors.textMuted} />
                <View style={styles.readingItem}>
                  <Text style={styles.readingLabel}>End</Text>
                  <Text style={styles.readingValue}>{todayExpense.end_reading > 0 ? `${todayExpense.end_reading} km` : '—'}</Text>
                </View>
              </View>
              {todayExpense.status === 'closed' ? (
                <View style={styles.resultBox}>
                  <View style={styles.resultRow}>
                    <Text style={styles.resultLabel}>Distance</Text>
                    <Text style={styles.resultValue}>{todayExpense.distance} km</Text>
                  </View>
                  <View style={styles.resultRow}>
                    <Text style={styles.resultLabel}>Expense</Text>
                    <Text style={[styles.resultValue, { color: Colors.achieved, fontWeight: '800' }]}>₹{todayExpense.expense}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>End Meter Reading</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      testID="end-reading-input"
                      style={styles.input}
                      placeholder="Enter end reading"
                      placeholderTextColor={Colors.textMuted}
                      value={reading}
                      onChangeText={setReading}
                      keyboardType="numeric"
                    />
                    <TouchableOpacity testID="submit-end-reading-btn" style={styles.submitBtn} onPress={() => submitReading('end')} disabled={submitting}>
                      {submitting ? <ActivityIndicator color={Colors.white} size="small" /> : (
                        <Text style={styles.submitBtnText}>Save End</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>Start Meter Reading</Text>
              <View style={styles.inputRow}>
                <TextInput
                  testID="start-reading-input"
                  style={styles.input}
                  placeholder="Enter start reading"
                  placeholderTextColor={Colors.textMuted}
                  value={reading}
                  onChangeText={setReading}
                  keyboardType="numeric"
                />
                <TouchableOpacity testID="submit-start-reading-btn" style={styles.submitBtn} onPress={() => submitReading('start')} disabled={submitting}>
                  {submitting ? <ActivityIndicator color={Colors.white} size="small" /> : (
                    <Text style={styles.submitBtnText}>Save Start</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
          {message ? <Text style={[styles.message, { color: message.includes('saved') ? Colors.achieved : Colors.failed }]}>{message}</Text> : null}
        </View>

        {/* Monthly Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { borderLeftColor: Colors.accent }]}>
            <Text style={styles.summaryValue}>₹{totalExpense}</Text>
            <Text style={styles.summaryLabel}>Total Expense</Text>
          </View>
          <View style={[styles.summaryCard, { borderLeftColor: Colors.progress }]}>
            <Text style={styles.summaryValue}>{totalDistance} km</Text>
            <Text style={styles.summaryLabel}>Total Distance</Text>
          </View>
        </View>

        {/* History */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Expense History</Text>
          {expenses.length === 0 ? (
            <Text style={styles.emptyText}>No expenses recorded this month</Text>
          ) : expenses.map((e: any) => (
            <View key={e.id || e.date} style={styles.historyItem}>
              <View style={styles.historyLeft}>
                <Text style={styles.historyDate}>{new Date(e.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Text>
                <Text style={styles.historyDist}>{e.distance} km</Text>
              </View>
              <View style={styles.historyRight}>
                <Text style={styles.historyAmount}>₹{e.expense}</Text>
                <View style={[styles.historyStatus, { backgroundColor: e.status === 'closed' ? '#DCFCE7' : '#FEF3C7' }]}>
                  <Text style={[styles.historyStatusText, { color: e.status === 'closed' ? Colors.achieved : Colors.progress }]}>
                    {e.status === 'closed' ? 'Closed' : 'Open'}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>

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
  content: { paddingHorizontal: 16, paddingTop: 16 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: Colors.border },
  bikeCard: { flexDirection: 'row', alignItems: 'center' },
  bikeName: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  bikeRate: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginBottom: 14 },
  readingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginBottom: 14 },
  readingItem: { alignItems: 'center' },
  readingLabel: { fontSize: 12, color: Colors.textMuted },
  readingValue: { fontSize: 20, fontWeight: '800', color: Colors.textMain },
  resultBox: { backgroundColor: Colors.surfaceAlt, borderRadius: 10, padding: 14 },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  resultLabel: { fontSize: 14, color: Colors.textMuted },
  resultValue: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  inputSection: { marginTop: 8 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: Colors.textMain, marginBottom: 8 },
  inputRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1, backgroundColor: Colors.background, borderRadius: 10, borderWidth: 1,
    borderColor: Colors.border, paddingHorizontal: 14, height: 48, fontSize: 15, color: Colors.textMain,
  },
  submitBtn: { backgroundColor: Colors.primary, paddingHorizontal: 18, borderRadius: 10, justifyContent: 'center' },
  submitBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  message: { fontSize: 13, marginTop: 10, textAlign: 'center' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 4, alignItems: 'center',
  },
  summaryValue: { fontSize: 20, fontWeight: '800', color: Colors.textMain },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  emptyText: { fontSize: 14, color: Colors.textMuted, fontStyle: 'italic' },
  historyItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.surfaceAlt },
  historyLeft: {},
  historyDate: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
  historyDist: { fontSize: 12, color: Colors.textMuted },
  historyRight: { alignItems: 'flex-end' },
  historyAmount: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  historyStatus: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4 },
  historyStatusText: { fontSize: 11, fontWeight: '600' },
});
