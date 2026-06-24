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

const CLASS_COLORS: Record<string, { bg: string; text: string }> = {
  nurture: { bg: '#EFF6FF', text: '#3B82F6' },
  intent: { bg: '#FEF3C7', text: '#F97316' },
  activation: { bg: '#DCFCE7', text: '#16A34A' },
};

export default function DoctorsScreen() {
  const { token } = useAuth();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ name: '', address: '', area: '', classification: 'nurture', phone: '', specialization: '' });
  const [message, setMessage] = useState('');

  const fetchDoctors = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/doctors', token);
      if (res.ok) setDoctors(await res.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchDoctors(); }, [fetchDoctors]);

  const handleCreate = async () => {
    if (!form.name) { setMessage('Doctor name is required'); return; }
    setSubmitting(true);
    setMessage('');
    try {
      const res = await api.post('/api/admin/doctors', form, token);
      if (res.ok) {
        setShowForm(false);
        setForm({ name: '', address: '', area: '', classification: 'nurture', phone: '', specialization: '' });
        fetchDoctors();
      } else {
        const data = await res.json();
        setMessage(data.detail || 'Failed');
      }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/admin/doctors/${id}`, token);
      fetchDoctors();
    } catch (e) { console.warn(e); }
  };

  const filtered = filter === 'all' ? doctors : doctors.filter(d => d.classification === filter);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Doctors</Text>
        <TouchableOpacity testID="add-doctor-btn" style={styles.addBtn} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={20} color={Colors.white} />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
          {['all', 'nurture', 'intent', 'activation'].map(f => (
            <TouchableOpacity
              key={f}
              testID={`filter-${f}`}
              style={[styles.chip, filter === f && styles.chipActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchDoctors(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="medkit-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No doctors found</Text>
          </View>
        ) : filtered.map((doc) => {
          const cls = CLASS_COLORS[doc.classification] || CLASS_COLORS.nurture;
          return (
            <View key={doc.id} style={styles.card}>
              <View style={styles.docRow}>
                <View style={styles.docInfo}>
                  <Text style={styles.docName}>{doc.name}</Text>
                  <Text style={styles.docSpec}>{doc.specialization || 'General'}</Text>
                </View>
                <View style={[styles.classBadge, { backgroundColor: cls.bg }]}>
                  <Text style={[styles.classText, { color: cls.text }]}>{doc.classification}</Text>
                </View>
                <TouchableOpacity testID={`delete-doctor-${doc.id}`} onPress={() => handleDelete(doc.id)} style={styles.delBtn}>
                  <Ionicons name="trash-outline" size={16} color={Colors.failed} />
                </TouchableOpacity>
              </View>
              <View style={styles.docMeta}>
                {doc.area ? <Text style={styles.metaText}><Ionicons name="location-outline" size={12} color={Colors.textMuted} /> {doc.area}</Text> : null}
                {doc.phone ? <Text style={styles.metaText}><Ionicons name="call-outline" size={12} color={Colors.textMuted} /> {doc.phone}</Text> : null}
                <Text style={styles.metaText}>Visits: {doc.visit_count || 0}</Text>
              </View>
            </View>
          );
        })}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Add Doctor Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Doctor</Text>
              <TouchableOpacity testID="close-doctor-form" onPress={() => { setShowForm(false); setMessage(''); }}>
                <Ionicons name="close" size={24} color={Colors.textMain} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {message ? <Text style={styles.errMsg}>{message}</Text> : null}
              {[
                { key: 'name', label: 'Name', placeholder: 'Doctor name' },
                { key: 'specialization', label: 'Specialization', placeholder: 'e.g. Cardiologist' },
                { key: 'area', label: 'Area', placeholder: 'e.g. North Zone' },
                { key: 'address', label: 'Address', placeholder: 'Full address' },
                { key: 'phone', label: 'Phone', placeholder: 'Phone number', keyboard: 'phone-pad' as const },
              ].map(f => (
                <View key={f.key} style={styles.formGroup}>
                  <Text style={styles.formLabel}>{f.label}</Text>
                  <TextInput
                    testID={`doctor-form-${f.key}`}
                    style={styles.formInput}
                    placeholder={f.placeholder}
                    placeholderTextColor={Colors.textMuted}
                    value={(form as any)[f.key]}
                    onChangeText={v => setForm(prev => ({ ...prev, [f.key]: v }))}
                    keyboardType={f.keyboard || 'default'}
                  />
                </View>
              ))}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Classification</Text>
                <View style={styles.classRow}>
                  {['nurture', 'intent', 'activation'].map(c => (
                    <TouchableOpacity
                      key={c}
                      testID={`class-${c}`}
                      style={[styles.classOption, form.classification === c && styles.classOptionActive]}
                      onPress={() => setForm(prev => ({ ...prev, classification: c }))}
                    >
                      <Text style={[styles.classOptText, form.classification === c && styles.classOptTextActive]}>
                        {c.charAt(0).toUpperCase() + c.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TouchableOpacity testID="submit-doctor-btn" style={styles.submitBtn} onPress={handleCreate} disabled={submitting}>
                {submitting ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.submitText}>Add Doctor</Text>}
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
  filterRow: { height: 56, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  filterContent: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  chipTextActive: { color: Colors.white },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  emptyCard: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Colors.textMuted, marginTop: 12 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docInfo: { flex: 1 },
  docName: { fontSize: 15, fontWeight: '700', color: Colors.textMain },
  docSpec: { fontSize: 12, color: Colors.textMuted },
  classBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  classText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  delBtn: { padding: 6 },
  docMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.surfaceAlt },
  metaText: { fontSize: 12, color: Colors.textMuted },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  errMsg: { color: Colors.failed, fontSize: 13, marginBottom: 12 },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 13, fontWeight: '600', color: Colors.textMain, marginBottom: 6 },
  formInput: { backgroundColor: Colors.background, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, height: 48, fontSize: 14, color: Colors.textMain },
  classRow: { flexDirection: 'row', gap: 8 },
  classOption: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  classOptionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  classOptText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  classOptTextActive: { color: Colors.white },
  submitBtn: { backgroundColor: Colors.primary, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 20 },
  submitText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
});
