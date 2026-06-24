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

export default function SettingsScreen() {
  const { token, logout } = useAuth();
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fuelRate, setFuelRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Target form
  const [employees, setEmployees] = useState<any[]>([]);
  const [targetForm, setTargetForm] = useState({ mr_id: '', territory: '', month: String(new Date().getMonth() + 1), year: String(new Date().getFullYear()), target_value: '' });
  const [savingTarget, setSavingTarget] = useState(false);
  const [targetMsg, setTargetMsg] = useState('');

  // Beat plan generation
  const [beatMrId, setBeatMrId] = useState('');
  const [beatStartDate, setBeatStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [generatingBeat, setGeneratingBeat] = useState(false);
  const [beatMsg, setBeatMsg] = useState('');

  const fetchConfig = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/config', token);
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
        setFuelRate(String(data.fuel_rate_per_km || 1));
      }
      const empRes = await api.get('/api/admin/employees', token);
      if (empRes.ok) setEmployees(await empRes.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const saveFuelRate = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await api.put('/api/admin/config', { fuel_rate_per_km: parseFloat(fuelRate) }, token);
      if (res.ok) {
        setMessage('Fuel rate updated!');
        fetchConfig();
      }
    } catch (e: any) { setMessage(e.message); }
    setSaving(false);
  };

  const saveTarget = async () => {
    if (!targetForm.mr_id || !targetForm.target_value) {
      setTargetMsg('Select MR and enter target value');
      return;
    }
    setSavingTarget(true);
    setTargetMsg('');
    try {
      const res = await api.post('/api/admin/targets', {
        mr_id: targetForm.mr_id,
        territory: targetForm.territory,
        month: parseInt(targetForm.month),
        year: parseInt(targetForm.year),
        target_value: parseFloat(targetForm.target_value),
      }, token);
      if (res.ok) {
        setTargetMsg('Target saved!');
        setTargetForm(prev => ({ ...prev, target_value: '' }));
      } else {
        const data = await res.json();
        setTargetMsg(data.detail || 'Failed');
      }
    } catch (e: any) { setTargetMsg(e.message); }
    setSavingTarget(false);
  };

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
        <Text style={styles.headerTitle}>Settings</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchConfig(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Fuel Rate Config */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="speedometer-outline" size={22} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Fuel Rate Configuration</Text>
          </View>
          <Text style={styles.infoText}>Bike: {config?.bike_name || 'Bajaj Freedom 125 CNG'}</Text>
          <View style={styles.inputRow}>
            <Text style={styles.inputPrefix}>₹</Text>
            <TextInput
              testID="fuel-rate-input"
              style={styles.input}
              value={fuelRate}
              onChangeText={setFuelRate}
              keyboardType="numeric"
              placeholder="Rate per km"
              placeholderTextColor={Colors.textMuted}
            />
            <Text style={styles.inputSuffix}>/km</Text>
          </View>
          <TouchableOpacity testID="save-fuel-rate-btn" style={styles.saveBtn} onPress={saveFuelRate} disabled={saving}>
            {saving ? <ActivityIndicator color={Colors.white} size="small" /> : (
              <Text style={styles.saveBtnText}>Save Fuel Rate</Text>
            )}
          </TouchableOpacity>
          {message ? <Text style={[styles.msg, { color: message.includes('updated') ? Colors.achieved : Colors.failed }]}>{message}</Text> : null}
        </View>

        {/* Target Settings */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="trophy-outline" size={22} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Set Monthly Target</Text>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Select MR</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mrScroll}>
              {employees.map(emp => (
                <TouchableOpacity
                  key={emp.id}
                  testID={`target-mr-${emp.id}`}
                  style={[styles.mrChip, targetForm.mr_id === emp.id && styles.mrChipActive]}
                  onPress={() => setTargetForm(prev => ({ ...prev, mr_id: emp.id, territory: emp.territory || '' }))}
                >
                  <Text style={[styles.mrChipText, targetForm.mr_id === emp.id && styles.mrChipTextActive]}>
                    {emp.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.rowFields}>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.label}>Month</Text>
              <TextInput testID="target-month-input" style={styles.formInput} value={targetForm.month} onChangeText={v => setTargetForm(prev => ({ ...prev, month: v }))} keyboardType="numeric" />
            </View>
            <View style={[styles.formGroup, { flex: 1 }]}>
              <Text style={styles.label}>Year</Text>
              <TextInput testID="target-year-input" style={styles.formInput} value={targetForm.year} onChangeText={v => setTargetForm(prev => ({ ...prev, year: v }))} keyboardType="numeric" />
            </View>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Target Value (₹)</Text>
            <TextInput testID="target-value-input" style={styles.formInput} value={targetForm.target_value} onChangeText={v => setTargetForm(prev => ({ ...prev, target_value: v }))} keyboardType="numeric" placeholder="e.g. 50000" placeholderTextColor={Colors.textMuted} />
          </View>
          <TouchableOpacity testID="save-target-btn" style={styles.saveBtn} onPress={saveTarget} disabled={savingTarget}>
            {savingTarget ? <ActivityIndicator color={Colors.white} size="small" /> : (
              <Text style={styles.saveBtnText}>Save Target</Text>
            )}
          </TouchableOpacity>
          {targetMsg ? <Text style={[styles.msg, { color: targetMsg.includes('saved') ? Colors.achieved : Colors.failed }]}>{targetMsg}</Text> : null}
        </View>

        {/* Beat Plan Generation */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="calendar-outline" size={22} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Generate 10-Day Beat Plan</Text>
          </View>
          <Text style={styles.infoText}>Auto-generate a 10-day cycle beat plan for an MR. Doctors are distributed across days by area.</Text>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Select MR</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mrScroll}>
              {employees.map(emp => (
                <TouchableOpacity
                  key={emp.id}
                  testID={`beat-mr-${emp.id}`}
                  style={[styles.mrChip, beatMrId === emp.id && styles.mrChipActive]}
                  onPress={() => setBeatMrId(emp.id)}
                >
                  <Text style={[styles.mrChipText, beatMrId === emp.id && styles.mrChipTextActive]}>
                    {emp.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>
            <TextInput testID="beat-start-date-input" style={styles.formInput} value={beatStartDate} onChangeText={setBeatStartDate} placeholder="2026-06-24" placeholderTextColor={Colors.textMuted} />
          </View>
          <TouchableOpacity testID="generate-beat-plan-btn" style={[styles.saveBtn, { backgroundColor: Colors.accent }]} onPress={async () => {
            if (!beatMrId) { setBeatMsg('Select an MR first'); return; }
            setGeneratingBeat(true); setBeatMsg('');
            try {
              const res = await api.post('/api/admin/beat-plans/generate', { mr_id: beatMrId, start_date: beatStartDate }, token);
              const data = await res.json();
              if (res.ok) {
                setBeatMsg(`Generated ${data.plans?.length || 0} beat plans!`);
              } else {
                setBeatMsg(data.detail || 'Failed');
              }
            } catch (e: any) { setBeatMsg(e.message); }
            setGeneratingBeat(false);
          }} disabled={generatingBeat}>
            {generatingBeat ? <ActivityIndicator color={Colors.white} size="small" /> : (
              <Text style={styles.saveBtnText}>Generate Beat Plans</Text>
            )}
          </TouchableOpacity>
          {beatMsg ? <Text style={[styles.msg, { color: beatMsg.includes('Generated') ? Colors.achieved : Colors.failed }]}>{beatMsg}</Text> : null}
        </View>

        {/* Logout */}
        <TouchableOpacity testID="admin-settings-logout-btn" style={styles.logoutBtn} onPress={logout}>
          <Ionicons name="log-out-outline" size={20} color={Colors.failed} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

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
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMain },
  infoText: { fontSize: 13, color: Colors.textMuted, marginBottom: 14 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, height: 48, paddingHorizontal: 14 },
  inputPrefix: { fontSize: 16, fontWeight: '700', color: Colors.textMain, marginRight: 4 },
  input: { flex: 1, fontSize: 16, color: Colors.textMain },
  inputSuffix: { fontSize: 14, color: Colors.textMuted, marginLeft: 4 },
  saveBtn: { backgroundColor: Colors.primary, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  saveBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  msg: { fontSize: 13, textAlign: 'center', marginTop: 8 },
  formGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textMain, marginBottom: 6 },
  formInput: { backgroundColor: Colors.background, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, height: 44, fontSize: 14, color: Colors.textMain },
  mrScroll: { flexDirection: 'row', marginBottom: 4 },
  mrChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, marginRight: 8 },
  mrChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  mrChipText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  mrChipTextActive: { color: Colors.white },
  rowFields: { flexDirection: 'row', gap: 12 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2',
  },
  logoutText: { color: Colors.failed, fontWeight: '700', fontSize: 14 },
});
