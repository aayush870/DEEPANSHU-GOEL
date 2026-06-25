import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';
import { Colors } from '@/src/constants/colors';

const ADMIN_URL = process.env.EXPO_PUBLIC_BACKEND_URL + '/api/admin-web/';

export default function LoginScreen() {
  const { login, role, isAuthenticated, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // If admin logged in on mobile, show a redirect message
  if (isAuthenticated && role === 'admin') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.adminMsg}>
          <View style={styles.iconCircle}>
            <Ionicons name="desktop-outline" size={40} color={Colors.white} />
          </View>
          <Text style={styles.adminTitle}>Admin Portal</Text>
          <Text style={styles.adminSubtitle}>The Admin Panel is available on the web portal. Please use a browser to access the admin features.</Text>
          <TouchableOpacity testID="open-admin-web-btn" style={styles.webBtn} onPress={() => Linking.openURL(ADMIN_URL)}>
            <Ionicons name="globe-outline" size={18} color={Colors.white} />
            <Text style={styles.webBtnText}>Open Admin Portal</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="admin-logout-mobile-btn" style={styles.logoutLink} onPress={logout}>
            <Text style={styles.logoutLinkText}>Sign out & login as MR</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter email and password');
      return;
    }
    setError('');
    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);
    if (!result.success) {
      setError(result.error || 'Login failed');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="medical" size={40} color={Colors.white} />
            </View>
            <Text style={styles.title}>MedRep</Text>
            <Text style={styles.subtitle}>Medical Representative App</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.formTitle}>MR Sign In</Text>
            <Text style={styles.formSubtitle}>Enter your credentials to continue</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={Colors.failed} />
                <Text testID="login-error-text" style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.inputRow}>
                <Ionicons name="mail-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  testID="login-email-input"
                  style={styles.input}
                  placeholder="Enter your email"
                  placeholderTextColor={Colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  testID="login-password-input"
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={Colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity testID="toggle-password-btn" onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              testID="login-submit-button"
              style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.loginBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity testID="open-admin-portal-btn" style={styles.adminLink} onPress={() => Linking.openURL(ADMIN_URL)}>
            <Ionicons name="desktop-outline" size={16} color={Colors.accent} />
            <Text style={styles.adminLinkText}>Admin? Open Web Portal</Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Ionicons name="shield-checkmark-outline" size={16} color={Colors.textMuted} />
            <Text style={styles.footerText}>Secured by MedRep System</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 },
  header: { alignItems: 'center', marginBottom: 40 },
  iconCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
  },
  title: { fontSize: 32, fontWeight: '900', color: Colors.primary, letterSpacing: -1 },
  subtitle: { fontSize: 14, color: Colors.textMuted, marginTop: 4 },
  form: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 12, elevation: 3,
    borderWidth: 1, borderColor: Colors.border,
  },
  formTitle: { fontSize: 22, fontWeight: '700', color: Colors.textMain, marginBottom: 4 },
  formSubtitle: { fontSize: 14, color: Colors.textMuted, marginBottom: 20 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2',
    padding: 12, borderRadius: 10, marginBottom: 16, gap: 8,
    borderWidth: 1, borderColor: '#FECACA',
  },
  errorText: { color: Colors.failed, fontSize: 13, flex: 1 },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textMain, marginBottom: 8, letterSpacing: 0.3 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.border, height: 52,
  },
  inputIcon: { marginLeft: 14 },
  input: { flex: 1, paddingHorizontal: 12, fontSize: 15, color: Colors.textMain, height: '100%' },
  eyeBtn: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
  loginBtn: {
    backgroundColor: Colors.primary, height: 52, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
  },
  loginBtnDisabled: { opacity: 0.7 },
  loginBtnText: { color: Colors.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  adminLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 20, paddingVertical: 12,
  },
  adminLinkText: { color: Colors.accent, fontSize: 14, fontWeight: '600' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16, gap: 6 },
  footerText: { color: Colors.textMuted, fontSize: 12 },
  // Admin redirect
  adminMsg: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  adminTitle: { fontSize: 24, fontWeight: '800', color: Colors.primary, marginTop: 16 },
  adminSubtitle: { fontSize: 15, color: Colors.textMuted, textAlign: 'center', lineHeight: 22, marginTop: 8, marginHorizontal: 16 },
  webBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.accent, paddingHorizontal: 24, paddingVertical: 14,
    borderRadius: 12, marginTop: 24,
  },
  webBtnText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
  logoutLink: { marginTop: 16, paddingVertical: 8 },
  logoutLinkText: { color: Colors.textMuted, fontSize: 14, textDecorationLine: 'underline' },
});
