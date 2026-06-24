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
  const [chemists, setChemists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showChemistForm, setShowChemistForm] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({ name: '', address: '', area: '', classification: 'nurture', phone: '', specialization: '' });
  const [chemistForm, setChemistForm] = useState({ name: '', address: '', area: '', phone: '' });
  const [message, setMessage] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [docRes, chemRes] = await Promise.all([
        api.get('/api/admin/doctors', token),
        api.get('/api/admin/chemists', token),
      ]);
      if (docRes.ok) setDoctors(await docRes.json());
      if (chemRes.ok) setChemists(await chemRes.json());
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreateDoctor = async () => {
    if (!form.name) { setMessage('Doctor name is required'); return; }
    setSubmitting(true); setMessage('');
    try {
      const res = await api.post('/api/admin/doctors', form, token);
      if (res.ok) {
        setShowForm(false);
        setForm({ name: '', address: '', area: '', classification: 'nurture', phone: '', specialization: '' });
        fetchData();
      } else { setMessage((await res.json()).detail || 'Failed'); }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting(false);
  };

  const handleCreateChemist = async () => {
    if (!chemistForm.name) { setMessage('Chemist name is required'); return; }
    setSubmitting(true); setMessage('');
    try {
      const res = await api.post('/api/admin/chemists', chemistForm, token);
      if (res.ok) {
        setShowChemistForm(false);
        setChemistForm({ name: '', address: '', area: '', phone: '' });
        fetchData();
      } else { setMessage((await res.json()).detail || 'Failed'); }
    } catch (e: any) { setMessage(e.message); }
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/admin/doctors/${id}`, token);
    fetchData();
  };

  const handleLinkChemist = async (chemistId: string) => {
    if (!showLinkModal) return;
    const currentLinks = showLinkModal.linked_chemist_ids || [];
    const newLinks = currentLinks.includes(chemistId)
      ? currentLinks.filter((id: string) => id !== chemistId)
      : [...currentLinks, chemistId];
    try {
      await api.post('/api/admin/doctor-chemist-link', { doctor_id: showLinkModal.id, chemist_ids: newLinks }, token);
      fetchData();
      setShowLinkModal({ ...showLinkModal, linked_chemist_ids: newLinks });
    } catch (e) { console.warn(e); }
  };

  const filtered = filter === 'all' ? doctors : doctors.filter(d => d.classification === filter);

  const getLinkedChemistNames = (doc: any) => {
    return (doc.linked_chemist_ids || []).map((id: string) => chemists.find(c => c.id === id)?.name || 'Unknown').join(', ');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Doctors & Chemists</Text>
        <View style={styles.headerBtns}>
          <TouchableOpacity testID="add-chemist-btn" style={[styles.addBtn, { backgroundColor: Colors.progress }]} onPress={() => setShowChemistForm(true)}>
            <Ionicons name="storefront-outline" size={16} color={Colors.white} />
          </TouchableOpacity>
          <TouchableOpacity testID="add-doctor-btn" style={styles.addBtn} onPress={() => setShowForm(true)}>
            <Ionicons name="add" size={18} color={Colors.white} />
            <Text style={styles.addBtnText}>Doctor</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
          {['all', 'nurture', 'intent', 'activation'].map(f => (
            <TouchableOpacity key={f} testID={`filter-${f}`} style={[styles.chip, filter === f && styles.chipActive]} onPress={() => setFilter(f)}>
              <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
                {f === 'all' ? `All (${doctors.length})` : `${f.charAt(0).toUpperCase() + f.slice(1)} (${doctors.filter(d => d.classification === f).length})`}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Chemists Summary */}
        {chemists.length > 0 && (
          <View style={styles.chemistSummary}>
            <Ionicons name="storefront" size={16} color={Colors.progress} />
            <Text style={styles.chemistSummaryText}>{chemists.length} Chemists registered</Text>
          </View>
        )}

        {loading ? <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} /> :
         filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="medkit-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No doctors found</Text>
          </View>
        ) : filtered.map((doc) => {
          const cls = CLASS_COLORS[doc.classification] || CLASS_COLORS.nurture;
          const linkedNames = getLinkedChemistNames(doc);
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
                {doc.area ? <Text style={styles.metaText}><Ionicons name="location-outline" size={12} /> {doc.area}</Text> : null}
                <Text style={styles.metaText}>Visits: {doc.visit_count || 0}</Text>
              </View>
              {/* Chemist Mapping */}
              <View style={styles.chemistSection}>
                <View style={styles.chemistHeader}>
                  <Text style={styles.chemistLabel}>Linked Chemists:</Text>
                  <TouchableOpacity testID={`link-chemist-${doc.id}`} style={styles.linkBtn} onPress={() => setShowLinkModal(doc)}>
                    <Ionicons name="link-outline" size={14} color={Colors.accent} />
                    <Text style={styles.linkBtnText}>Manage</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.chemistNames}>{linkedNames || 'No chemists linked'}</Text>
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
                  <TextInput testID={`doctor-form-${f.key}`} style={styles.formInput} placeholder={f.placeholder} placeholderTextColor={Colors.textMuted}
                    value={(form as any)[f.key]} onChangeText={v => setForm(p => ({ ...p, [f.key]: v }))} keyboardType={f.keyboard || 'default'} />
                </View>
              ))}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Classification</Text>
                <View style={styles.classRow}>
                  {['nurture', 'intent', 'activation'].map(c => (
                    <TouchableOpacity key={c} testID={`class-${c}`} style={[styles.classOption, form.classification === c && styles.classOptionActive]} onPress={() => setForm(p => ({ ...p, classification: c }))}>
                      <Text style={[styles.classOptText, form.classification === c && styles.classOptTextActive]}>{c.charAt(0).toUpperCase() + c.slice(1)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TouchableOpacity testID="submit-doctor-btn" style={styles.submitBtn} onPress={handleCreateDoctor} disabled={submitting}>
                {submitting ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.submitText}>Add Doctor</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Chemist Modal */}
      <Modal visible={showChemistForm} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Chemist</Text>
              <TouchableOpacity testID="close-chemist-form" onPress={() => { setShowChemistForm(false); setMessage(''); }}>
                <Ionicons name="close" size={24} color={Colors.textMain} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {message ? <Text style={styles.errMsg}>{message}</Text> : null}
              {[
                { key: 'name', label: 'Name', placeholder: 'Chemist/Pharmacy name' },
                { key: 'area', label: 'Area', placeholder: 'e.g. North Zone' },
                { key: 'address', label: 'Address', placeholder: 'Full address' },
                { key: 'phone', label: 'Phone', placeholder: 'Phone number', keyboard: 'phone-pad' as const },
              ].map(f => (
                <View key={f.key} style={styles.formGroup}>
                  <Text style={styles.formLabel}>{f.label}</Text>
                  <TextInput testID={`chemist-form-${f.key}`} style={styles.formInput} placeholder={f.placeholder} placeholderTextColor={Colors.textMuted}
                    value={(chemistForm as any)[f.key]} onChangeText={v => setChemistForm(p => ({ ...p, [f.key]: v }))} keyboardType={f.keyboard || 'default'} />
                </View>
              ))}
              <TouchableOpacity testID="submit-chemist-btn" style={[styles.submitBtn, { backgroundColor: Colors.progress }]} onPress={handleCreateChemist} disabled={submitting}>
                {submitting ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.submitText}>Add Chemist</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Link Chemist Modal */}
      <Modal visible={!!showLinkModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Link Chemists to {showLinkModal?.name}</Text>
              <TouchableOpacity testID="close-link-modal" onPress={() => setShowLinkModal(null)}>
                <Ionicons name="close" size={24} color={Colors.textMain} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {chemists.length === 0 ? (
                <Text style={styles.emptyLinkText}>No chemists available. Add chemists first.</Text>
              ) : chemists.map(ch => {
                const isLinked = (showLinkModal?.linked_chemist_ids || []).includes(ch.id);
                return (
                  <TouchableOpacity key={ch.id} testID={`toggle-chemist-${ch.id}`} style={[styles.chemistItem, isLinked && styles.chemistItemLinked]} onPress={() => handleLinkChemist(ch.id)}>
                    <View style={styles.chemistItemInfo}>
                      <Text style={styles.chemistItemName}>{ch.name}</Text>
                      <Text style={styles.chemistItemArea}>{ch.area}</Text>
                    </View>
                    <Ionicons name={isLinked ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={isLinked ? Colors.achieved : Colors.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  headerBtns: { flexDirection: 'row', gap: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { color: Colors.white, fontWeight: '700', fontSize: 13 },
  filterRow: { height: 56, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  filterContent: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  chipTextActive: { color: Colors.white },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  chemistSummary: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#FEF3C7', borderRadius: 10, marginBottom: 12 },
  chemistSummaryText: { fontSize: 13, color: Colors.progress, fontWeight: '600' },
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
  docMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  metaText: { fontSize: 12, color: Colors.textMuted },
  chemistSection: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.surfaceAlt },
  chemistHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chemistLabel: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  linkBtnText: { fontSize: 12, color: Colors.accent, fontWeight: '600' },
  chemistNames: { fontSize: 13, color: Colors.textMain, marginTop: 4 },
  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.primary, flex: 1 },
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
  emptyLinkText: { fontSize: 14, color: Colors.textMuted, textAlign: 'center', padding: 20 },
  chemistItem: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, marginBottom: 8 },
  chemistItemLinked: { borderColor: Colors.achieved, backgroundColor: '#F0FDF4' },
  chemistItemInfo: { flex: 1 },
  chemistItemName: { fontSize: 14, fontWeight: '600', color: Colors.textMain },
  chemistItemArea: { fontSize: 12, color: Colors.textMuted },
});
