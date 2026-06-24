import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  RefreshControl, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { api } from '@/src/utils/api';
import { Colors } from '@/src/constants/colors';

export default function EmployeesScreen() {
  const { token } = useAuth();
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '', mobile: '', territory: '', designation: 'Medical Representative', employee_id: '' });
  const [message, setMessage] = useState('');

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/employees', token);
      if (res.ok) setEmployees(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);

  const handleCreate = async () => {
    if (!form.name || !form.email || !form.password) {
      setMessage('Name, email and password are required');
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      const res = await api.post('/api/admin/employees', form, token);
      const data = await res.json();
      if (res.ok) {
        setShowForm(false);
        setForm({ name: '', email: '', password: '', mobile: '', territory: '', designation: 'Medical Representative', employee_id: '' });
        fetchEmployees();
      } else {
        setMessage(data.detail || 'Failed to create');
      }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/admin/employees/${id}`, token);
      fetchEmployees();
    } catch (e) { console.warn(e); }
  };

  const filtered = employees.filter(e =>
    e.name?.toLowerCase().includes(search.toLowerCase()) ||
    e.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Employees</Text>
        <TouchableOpacity testID="add-employee-btn" style={styles.addBtn} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={20} color={Colors.white} />
          <Text style={styles.addBtnText}>Add MR</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
        <TextInput
          testID="employee-search-input"
          style={styles.searchInput}
          placeholder="Search employees..."
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchEmployees(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No employees found</Text>
          </View>
        ) : filtered.map((emp) => (
          <View key={emp.id} style={styles.card}>
            <View style={styles.empRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{emp.name?.[0]?.toUpperCase() || 'M'}</Text>
              </View>
              <View style={styles.empInfo}>
                <Text style={styles.empName}>{emp.name}</Text>
                <Text style={styles.empEmail}>{emp.email}</Text>
                <View style={styles.empTags}>
                  {emp.territory ? <View style={styles.tag}><Text style={styles.tagText}>{emp.territory}</Text></View> : null}
                  <View style={[styles.tag, { backgroundColor: emp.is_active ? '#DCFCE7' : '#FEF2F2' }]}>
                    <Text style={[styles.tagText, { color: emp.is_active ? Colors.achieved : Colors.failed }]}>
                      {emp.is_active ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity testID={`delete-employee-${emp.id}`} onPress={() => handleDelete(emp.id)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={18} color={Colors.failed} />
              </TouchableOpacity>
            </View>
            <View style={styles.empDetails}>
              <Text style={styles.empDetail}>ID: {emp.employee_id}</Text>
              <Text style={styles.empDetail}>Mobile: {emp.mobile || '—'}</Text>
              <Text style={styles.empDetail}>{emp.designation}</Text>
            </View>
          </View>
        ))}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Add Employee Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New MR</Text>
              <TouchableOpacity testID="close-add-form-btn" onPress={() => { setShowForm(false); setMessage(''); }}>
                <Ionicons name="close" size={24} color={Colors.textMain} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {message ? <Text style={styles.errorMsg}>{message}</Text> : null}
              {[
                { key: 'name', label: 'Full Name', placeholder: 'Enter name' },
                { key: 'email', label: 'Email', placeholder: 'Enter email', keyboard: 'email-address' as const },
                { key: 'password', label: 'Password', placeholder: 'Enter password', secure: true },
                { key: 'employee_id', label: 'Employee ID (optional)', placeholder: 'e.g. MR-001' },
                { key: 'mobile', label: 'Mobile', placeholder: 'Enter mobile', keyboard: 'phone-pad' as const },
                { key: 'territory', label: 'Territory', placeholder: 'Enter territory' },
                { key: 'designation', label: 'Designation', placeholder: 'Designation' },
              ].map((f) => (
                <View key={f.key} style={styles.formGroup}>
                  <Text style={styles.formLabel}>{f.label}</Text>
                  <TextInput
                    testID={`employee-form-${f.key}`}
                    style={styles.formInput}
                    placeholder={f.placeholder}
                    placeholderTextColor={Colors.textMuted}
                    value={(form as any)[f.key]}
                    onChangeText={(v) => setForm(prev => ({ ...prev, [f.key]: v }))}
                    keyboardType={f.keyboard || 'default'}
                    secureTextEntry={f.secure}
                    autoCapitalize="none"
                  />
                </View>
              ))}
              <TouchableOpacity testID="submit-employee-btn" style={styles.submitBtn} onPress={handleCreate} disabled={submitting}>
                {submitting ? <ActivityIndicator color={Colors.white} /> : (
                  <Text style={styles.submitBtnText}>Create Employee</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12,
    backgroundColor: Colors.surface, borderRadius: 10, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 12, height: 44, gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.textMain },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  emptyCard: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.textMuted, marginTop: 12 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  empRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: Colors.white, fontSize: 18, fontWeight: '700' },
  empInfo: { flex: 1 },
  empName: { fontSize: 15, fontWeight: '700', color: Colors.textMain },
  empEmail: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  empTags: { flexDirection: 'row', gap: 6, marginTop: 4 },
  tag: { backgroundColor: Colors.surfaceAlt, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: '600', color: Colors.textMuted },
  deleteBtn: { padding: 8 },
  empDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.surfaceAlt },
  empDetail: { fontSize: 12, color: Colors.textMuted },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  errorMsg: { color: Colors.failed, fontSize: 13, marginBottom: 12, textAlign: 'center' },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 13, fontWeight: '600', color: Colors.textMain, marginBottom: 6 },
  formInput: {
    backgroundColor: Colors.background, borderRadius: 10, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 14, height: 48, fontSize: 14, color: Colors.textMain,
  },
  submitBtn: {
    backgroundColor: Colors.primary, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    marginTop: 8, marginBottom: 20,
  },
  submitBtnText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
});
