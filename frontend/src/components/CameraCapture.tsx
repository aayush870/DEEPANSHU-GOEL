import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Image, Linking,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/src/constants/colors';

interface CameraCaptureProps {
  onCapture: (base64: string) => void;
  onCancel: () => void;
  facing?: CameraType;
  title?: string;
}

export default function CameraCapture({ onCapture, onCancel, facing = 'front', title = 'Take Photo' }: CameraCaptureProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraFacing, setCameraFacing] = useState<CameraType>(facing);
  const [capturing, setCapturing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading camera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionCard}>
          <Ionicons name="camera-outline" size={56} color={Colors.primary} />
          <Text style={styles.permTitle}>Camera Access Required</Text>
          <Text style={styles.permDesc}>We need camera access to capture photos for verification</Text>
          {permission.canAskAgain ? (
            <TouchableOpacity testID="grant-camera-btn" style={styles.permBtn} onPress={requestPermission}>
              <Text style={styles.permBtnText}>Grant Permission</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity testID="open-settings-btn" style={styles.permBtn} onPress={() => Linking.openSettings()}>
              <Ionicons name="settings-outline" size={18} color={Colors.white} />
              <Text style={styles.permBtnText}>Open Settings</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity testID="camera-cancel-btn" style={styles.cancelLink} onPress={onCancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const takePicture = async () => {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.5,
        skipProcessing: true,
      });
      if (photo?.base64) {
        setPreview(`data:image/jpeg;base64,${photo.base64}`);
      }
    } catch (e) {
      console.warn('Failed to capture:', e);
    }
    setCapturing(false);
  };

  const confirmPhoto = () => {
    if (preview) {
      onCapture(preview);
    }
  };

  const retake = () => {
    setPreview(null);
  };

  if (preview) {
    return (
      <View style={styles.container}>
        <View style={styles.previewHeader}>
          <Text style={styles.previewTitle}>Photo Preview</Text>
        </View>
        <Image source={{ uri: preview }} style={styles.previewImage} />
        <View style={styles.previewActions}>
          <TouchableOpacity testID="retake-photo-btn" style={styles.retakeBtn} onPress={retake}>
            <Ionicons name="refresh-outline" size={20} color={Colors.textMain} />
            <Text style={styles.retakeBtnText}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="confirm-photo-btn" style={styles.confirmBtn} onPress={confirmPhoto}>
            <Ionicons name="checkmark" size={20} color={Colors.white} />
            <Text style={styles.confirmBtnText}>Use Photo</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cameraHeader}>
        <TouchableOpacity testID="camera-back-btn" onPress={onCancel} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.cameraTitle}>{title}</Text>
        <TouchableOpacity
          testID="flip-camera-btn"
          onPress={() => setCameraFacing(f => f === 'front' ? 'back' : 'front')}
          style={styles.headerBtn}
        >
          <Ionicons name="camera-reverse-outline" size={24} color={Colors.white} />
        </TouchableOpacity>
      </View>
      <CameraView ref={cameraRef} style={styles.camera} facing={cameraFacing} />
      <View style={styles.cameraFooter}>
        <View style={styles.captureOuter}>
          <TouchableOpacity
            testID="capture-photo-btn"
            style={styles.captureBtn}
            onPress={takePicture}
            disabled={capturing}
            activeOpacity={0.7}
          >
            {capturing ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <View style={styles.captureInner} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingText: { color: Colors.white, textAlign: 'center', marginTop: 12 },
  // Permission
  permissionCard: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  permTitle: { fontSize: 20, fontWeight: '800', color: Colors.white, marginTop: 16 },
  permDesc: { fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  permBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 14,
    borderRadius: 12, marginTop: 24,
  },
  permBtnText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
  cancelLink: { marginTop: 16 },
  cancelText: { color: 'rgba(255,255,255,0.6)', fontSize: 14 },
  // Camera
  cameraHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 50, paddingBottom: 12, position: 'absolute',
    top: 0, left: 0, right: 0, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.4)',
  },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  cameraTitle: { fontSize: 16, fontWeight: '700', color: Colors.white },
  camera: { flex: 1 },
  cameraFooter: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingBottom: 40, paddingTop: 20, alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  captureOuter: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  captureBtn: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  captureInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.white },
  // Preview
  previewHeader: { paddingTop: 50, paddingBottom: 12, paddingHorizontal: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
  previewTitle: { fontSize: 18, fontWeight: '700', color: Colors.white, textAlign: 'center' },
  previewImage: { flex: 1, resizeMode: 'cover' },
  previewActions: {
    flexDirection: 'row', gap: 16, padding: 20, paddingBottom: 40,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  retakeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  retakeBtnText: { color: Colors.white, fontWeight: '600', fontSize: 14 },
  confirmBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 12, backgroundColor: Colors.achieved,
  },
  confirmBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
});
