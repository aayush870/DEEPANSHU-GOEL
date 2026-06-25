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
import CameraCapture from '@/src/components/CameraCapture';
import { getCurrentLocation } from '@/src/utils/location';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { firstDay, daysInMonth };
}

export default function AttendanceScreen() {
  const { token } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [todayMarked, setTodayMarked] = useState(false);
  const [message, setMessage] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [salary, setSalary] = useState<any>(null);
  const [salaryLoading, setSalaryLoading] = useState(true);

  const monthStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`;

  const fetchAttendance = useCallback(async () => {
    try {
      const res = await api.get(`/api/mr/attendance?month=${monthStr}`, token);
      if (res.ok) {
        const data = await res.json();
        setRecords(data);
        const today = new Date().toISOString().split('T')[0];
        setTodayMarked(data.some((r: any) => r.date === today));
      }
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, monthStr]);

  const fetchSalary = useCallback(async () => {
    setSalaryLoading(true);
    try {
      const res = await api.get('/api/mr/salary-summary', token);
      if (res.ok) setSalary(await res.json());
    } catch (e) { console.warn(e); }
    finally { setSalaryLoading(false); }
  }, [token]);

  useEffect(() => { fetchAttendance(); fetchSalary(); }, [fetchAttendance, fetchSalary]);

  const handleSelfieCapture = async (base64: string) => {
    setShowCamera(false);
    setMarking(true);
    setMessage('');
    try {
      const location = await getCurrentLocation();
      const res = await api.post('/api/mr/attendance', {
        selfie_base64: base64,
        latitude: location?.latitude || 0,
        longitude: location?.longitude || 0,
      }, token);
      const data = await res.json();
      if (res.ok) {
        setTodayMarked(true);
        setMessage('Attendance marked successfully!');
        fetchAttendance();
        fetchSalary();
      } else {
        setMessage(data.detail || 'Failed to mark attendance');
      }
    } catch (e: any) {
      setMessage(e.message || 'Network error');
    }
    setMarking(false);
  };

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));

  const { firstDay, daysInMonth } = getMonthDays(currentMonth.getFullYear(), currentMonth.getMonth());
  const presentDates = new Set(records.filter(r => r.status === 'present').map(r => r.date));
  const today = new Date().toISOString().split('T')[0];
  const presentCount = records.filter(r => r.status === 'present').length;

  if (showCamera) {
    return <CameraCapture onCapture={handleSelfieCapture} onCancel={() => setShowCamera(false)} facing="front" title="Attendance Selfie" />;
  }

  const onRefresh = () => { setRefreshing(true); fetchAttendance(); fetchSalary(); };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Attendance & Salary</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Mark Attendance */}
        <View style={styles.card}>
          <View style={styles.todayRow}>
            <View>
              <Text style={styles.todayLabel}>Today</Text>
              <Text style={styles.todayDate}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
            </View>
            {todayMarked ? (
              <View style={[styles.statusBadge, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.achieved} />
                <Text style={[styles.statusText, { color: Colors.achieved }]}>Present</Text>
              </View>
            ) : (
              <TouchableOpacity testID="mark-attendance-btn" style={styles.markBtn} onPress={() => setShowCamera(true)} disabled={marking}>
                {marking ? <ActivityIndicator color={Colors.white} size="small" /> : (
                  <><Ionicons name="camera" size={16} color={Colors.white} /><Text style={styles.markBtnText}>Take Selfie</Text></>
                )}
              </TouchableOpacity>
            )}
          </View>
          {!todayMarked && (
            <View style={styles.selfieNote}>
              <Ionicons name="information-circle-outline" size={16} color={Colors.accent} />
              <Text style={styles.selfieNoteText}>Capture a live selfie with GPS to mark attendance before 12:00 PM</Text>
            </View>
          )}
          {message ? <Text style={[styles.msgText, { color: message.includes('success') ? Colors.achieved : Colors.failed }]}>{message}</Text> : null}
        </View>

        {/* Salary Summary Card */}
        <View style={[styles.card, styles.salaryCard]}>
          <View style={styles.salaryHeader}>
            <Ionicons name="wallet" size={20} color={Colors.white} />
            <Text style={styles.salaryTitle}>Net Salary — {MONTHS_NAMES[new Date().getMonth()]} {new Date().getFullYear()}</Text>
          </View>
          {salaryLoading ? (
            <ActivityIndicator color="rgba(255,255,255,0.7)" style={{ marginTop: 12 }} />
          ) : salary && salary.has_salary_config ? (
            <>
              <Text testID="net-salary-value" style={styles.salaryAmount}>₹{(salary.net_salary || 0).toLocaleString('en-IN')}</Text>
              <View style={styles.salaryGrid}>
                <View style={styles.salaryGridItem}>
                  <Text style={styles.sgLabel}>Earnings</Text>
                  <Text style={[styles.sgValue, { color: '#86EFAC' }]}>₹{(salary.total_earnings || 0).toLocaleString('en-IN')}</Text>
                </View>
                <View style={styles.salaryGridItem}>
                  <Text style={styles.sgLabel}>Deductions</Text>
                  <Text style={[styles.sgValue, { color: '#FCA5A5' }]}>-₹{(salary.total_deductions || 0).toLocaleString('en-IN')}</Text>
                </View>
              </View>
              <View style={styles.salaryDetails}>
                <View style={styles.sdRow}><Text style={styles.sdLabel}>Basic Salary</Text><Text style={styles.sdVal}>₹{salary.basic_salary?.toLocaleString('en-IN')}</Text></View>
                <View style={styles.sdRow}><Text style={styles.sdLabel}>Allowances</Text><Text style={styles.sdVal}>₹{salary.allowances?.toLocaleString('en-IN')}</Text></View>
                <View style={styles.sdRow}><Text style={styles.sdLabel}>Fuel Reimbursement</Text><Text style={styles.sdVal}>₹{salary.fuel_reimbursement?.toLocaleString('en-IN')}</Text></View>
                {salary.incentives > 0 && <View style={styles.sdRow}><Text style={styles.sdLabel}>Incentives</Text><Text style={styles.sdVal}>₹{salary.incentives?.toLocaleString('en-IN')}</Text></View>}
                {salary.advance_taken > 0 && <View style={styles.sdRow}><Text style={styles.sdLabel}>Advance Taken</Text><Text style={[styles.sdVal, { color: '#FCA5A5' }]}>-₹{salary.advance_taken?.toLocaleString('en-IN')}</Text></View>}
                {salary.admin_deductions > 0 && <View style={styles.sdRow}><Text style={styles.sdLabel}>Deductions</Text><Text style={[styles.sdVal, { color: '#FCA5A5' }]}>-₹{salary.admin_deductions?.toLocaleString('en-IN')}</Text></View>}
                {salary.penalties > 0 && <View style={styles.sdRow}><Text style={styles.sdLabel}>Penalties</Text><Text style={[styles.sdVal, { color: '#FCA5A5' }]}>-₹{salary.penalties?.toLocaleString('en-IN')}</Text></View>}
              </View>
              <View style={styles.attendanceSalaryRow}>
                <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.6)" />
                <Text style={styles.attendanceSalaryText}>{salary.present_days} days present out of {salary.working_days_so_far} working days · {salary.total_distance_km} km travelled</Text>
              </View>
            </>
          ) : (
            <View style={{ paddingVertical: 16 }}>
              <Text style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', fontSize: 14 }}>Salary not configured for this month</Text>
              <Text style={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', fontSize: 12, marginTop: 4 }}>Contact admin to set up salary</Text>
            </View>
          )}
        </View>

        {/* Attendance Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { borderLeftColor: Colors.achieved }]}>
            <Text style={styles.summaryValue}>{presentCount}</Text>
            <Text style={styles.summaryLabel}>Present</Text>
          </View>
          <View style={[styles.summaryCard, { borderLeftColor: Colors.failed }]}>
            <Text style={styles.summaryValue}>{daysInMonth - presentCount}</Text>
            <Text style={styles.summaryLabel}>Absent</Text>
          </View>
          <View style={[styles.summaryCard, { borderLeftColor: Colors.accent }]}>
            <Text style={styles.summaryValue}>{daysInMonth}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
        </View>

        {/* Calendar */}
        <View style={styles.card}>
          <View style={styles.calHeader}>
            <TouchableOpacity testID="prev-month-btn" onPress={prevMonth}><Ionicons name="chevron-back" size={22} color={Colors.textMain} /></TouchableOpacity>
            <Text style={styles.calTitle}>{MONTHS_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}</Text>
            <TouchableOpacity testID="next-month-btn" onPress={nextMonth}><Ionicons name="chevron-forward" size={22} color={Colors.textMain} /></TouchableOpacity>
          </View>
          <View style={styles.calGrid}>
            {WEEKDAYS.map(d => <Text key={d} style={styles.calDayName}>{d}</Text>)}
            {Array.from({ length: firstDay }).map((_, i) => <View key={`e${i}`} style={styles.calCell} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isPresent = presentDates.has(dateStr);
              const isToday = dateStr === today;
              return (
                <View key={day} style={[styles.calCell, isToday && styles.calCellToday]}>
                  <Text style={[styles.calDayNum, isPresent && styles.calDayPresent, isToday && styles.calDayTodayText]}>{day}</Text>
                  {isPresent && <View style={styles.calDot} />}
                </View>
              );
            })}
          </View>
        </View>

        {/* Advance History */}
        {salary?.advances_detail?.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Advance History</Text>
            {salary.advances_detail.map((adv: any, i: number) => (
              <View key={adv.id || i} style={styles.advRow}>
                <View>
                  <Text style={styles.advReason}>{adv.reason || 'Advance Payment'}</Text>
                  <Text style={styles.advDate}>{new Date(adv.created_at).toLocaleDateString('en-IN')}</Text>
                </View>
                <Text style={styles.advAmount}>-₹{adv.amount?.toLocaleString('en-IN')}</Text>
              </View>
            ))}
          </View>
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
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: Colors.border },
  todayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  todayLabel: { fontSize: 12, color: Colors.textMuted },
  todayDate: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginTop: 2 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: 13, fontWeight: '600' },
  markBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  markBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  selfieNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 10, backgroundColor: '#EFF6FF', borderRadius: 8 },
  selfieNoteText: { fontSize: 12, color: Colors.accent, flex: 1 },
  msgText: { fontSize: 13, marginTop: 10, textAlign: 'center' },
  // Salary Card
  salaryCard: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  salaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  salaryTitle: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  salaryAmount: { fontSize: 36, fontWeight: '900', color: '#FFF', marginTop: 8 },
  salaryGrid: { flexDirection: 'row', gap: 12, marginTop: 12 },
  salaryGridItem: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: 12 },
  sgLabel: { fontSize: 11, color: 'rgba(255,255,255,0.6)' },
  sgValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  salaryDetails: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)' },
  sdRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  sdLabel: { fontSize: 13, color: 'rgba(255,255,255,0.6)' },
  sdVal: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },
  attendanceSalaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  attendanceSalaryText: { fontSize: 12, color: 'rgba(255,255,255,0.5)' },
  // Summary
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 4, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontWeight: '800', color: Colors.textMain },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  // Calendar
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  calTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayName: { width: '14.28%', textAlign: 'center', fontSize: 12, fontWeight: '600', color: Colors.textMuted, marginBottom: 8 },
  calCell: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center' },
  calCellToday: { backgroundColor: Colors.surfaceAlt, borderRadius: 20 },
  calDayNum: { fontSize: 14, color: Colors.textMain },
  calDayPresent: { color: Colors.achieved, fontWeight: '700' },
  calDayTodayText: { fontWeight: '800' },
  calDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.achieved, marginTop: 2 },
  // Section
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginBottom: 12 },
  advRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.surfaceAlt },
  advReason: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
  advDate: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  advAmount: { fontSize: 16, fontWeight: '700', color: Colors.failed },
});
