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
import { getCurrentLocation } from '@/src/utils/location';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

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

  useEffect(() => { fetchAttendance(); }, [fetchAttendance]);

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
        setMessage('Attendance marked successfully with selfie!');
        fetchAttendance();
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
    return (
      <CameraCapture
        onCapture={handleSelfieCapture}
        onCancel={() => setShowCamera(false)}
        facing="front"
        title="Attendance Selfie"
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Attendance</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchAttendance(); }} />}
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
                  <>
                    <Ionicons name="camera" size={16} color={Colors.white} />
                    <Text style={styles.markBtnText}>Take Selfie</Text>
                  </>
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
          {message ? <Text style={[styles.message, { color: message.includes('success') ? Colors.achieved : Colors.failed }]}>{message}</Text> : null}
        </View>

        {/* Summary */}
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
            <Text style={styles.summaryLabel}>Total Days</Text>
          </View>
        </View>

        {/* Calendar */}
        <View style={styles.card}>
          <View style={styles.calHeader}>
            <TouchableOpacity testID="prev-month-btn" onPress={prevMonth}><Ionicons name="chevron-back" size={22} color={Colors.textMain} /></TouchableOpacity>
            <Text style={styles.calTitle}>{MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}</Text>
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
                  <Text style={[styles.calDayNum, isPresent && styles.calDayPresent, isToday && styles.calDayTodayText]}>
                    {day}
                  </Text>
                  {isPresent && <View style={styles.calDot} />}
                </View>
              );
            })}
          </View>
        </View>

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
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 18, marginBottom: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  todayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  todayLabel: { fontSize: 12, color: Colors.textMuted },
  todayDate: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginTop: 2 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: 13, fontWeight: '600' },
  markBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10,
  },
  markBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  selfieNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 10, backgroundColor: '#EFF6FF', borderRadius: 8 },
  selfieNoteText: { fontSize: 12, color: Colors.accent, flex: 1 },
  message: { fontSize: 13, marginTop: 10, textAlign: 'center' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 4, alignItems: 'center',
  },
  summaryValue: { fontSize: 22, fontWeight: '800', color: Colors.textMain },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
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
});
