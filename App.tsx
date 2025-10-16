import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Button,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Platform,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

type BiometricLabel = 'Face ID' | 'Fingerprint' | 'Iris' | 'Other' | 'None';

export default function App() {
  const [supportedTypes, setSupportedTypes] = useState<
    LocalAuthentication.AuthenticationType[] | null
  >(null);
  const [biometricLabel, setBiometricLabel] = useState<BiometricLabel>('None');
  const [authenticated, setAuthenticated] = useState(false);
  const [preferred, setPreferred] = useState<
    'auto' | LocalAuthentication.AuthenticationType
  >('auto');

  // Khởi tạo: đọc hardware + loại hỗ trợ
  useEffect(() => {
    (async () => {
      // hasHardwareAsync: có cảm biến sinh trắc không
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        setSupportedTypes([]);
        setBiometricLabel('None');
        return;
      }

      // supportedAuthenticationTypesAsync trả mảng các loại supported
      const types =
        await LocalAuthentication.supportedAuthenticationTypesAsync();
      setSupportedTypes(types);

      // Map types -> label con người dễ đọc, và chọn mặc định ưu tiên
      const mapTypeToLabel = (
        ts: LocalAuthentication.AuthenticationType[]
      ): BiometricLabel => {
        // Ưu tiên Face nếu có
        if (
          ts.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        )
          return 'Face ID';
        if (ts.includes(LocalAuthentication.AuthenticationType.FINGERPRINT))
          return 'Fingerprint';
        if (ts.includes(LocalAuthentication.AuthenticationType.IRIS))
          return 'Iris';
        if (ts.length > 0) return 'Other';
        return 'None';
      };

      setBiometricLabel(mapTypeToLabel(types));
    })();
  }, []);

  // Hàm gọi authenticate; logic này dùng "preferred" nếu là 'auto' thì chọn theo ưu tiên Face>Fingerprint>Iris
  const authenticate = async (
    forceType?: LocalAuthentication.AuthenticationType
  ) => {
    // Kiểm tra đã đăng ký (enrolled)
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!enrolled) {
      Alert.alert(
        'Chưa đăng ký sinh trắc',
        'Vui lòng đăng ký FaceID/TouchID/vân tay trong cài đặt thiết bị.'
      );
      return;
    }

    // Quyết định dùng loại nào: nếu forceType có (user chọn), dùng nó; nếu preferred = 'auto' chọn theo hỗ trợ
    let selectedType: LocalAuthentication.AuthenticationType | undefined;
    if (forceType !== undefined) {
      selectedType = forceType;
    } else if (preferred === 'auto') {
      if (
        supportedTypes?.includes(
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
        )
      ) {
        selectedType =
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION;
      } else if (
        supportedTypes?.includes(
          LocalAuthentication.AuthenticationType.FINGERPRINT
        )
      ) {
        selectedType = LocalAuthentication.AuthenticationType.FINGERPRINT;
      } else if (
        supportedTypes?.includes(LocalAuthentication.AuthenticationType.IRIS)
      ) {
        selectedType = LocalAuthentication.AuthenticationType.IRIS;
      } else {
        selectedType = undefined;
      }
    } else {
      selectedType = preferred as LocalAuthentication.AuthenticationType;
    }

    // Tạo promptMessage tuỳ loại để UX tốt hơn
    const promptMsg =
      selectedType === LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
        ? 'Xác thực bằng khuôn mặt'
        : selectedType === LocalAuthentication.AuthenticationType.FINGERPRINT
        ? 'Xác thực bằng vân tay'
        : selectedType === LocalAuthentication.AuthenticationType.IRIS
        ? 'Xác thực bằng mống mắt'
        : 'Xác thực sinh trắc học';

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: promptMsg,
        fallbackLabel: 'Sử dụng mã PIN',
        disableDeviceFallback: false, // cho phép fallback sang device passcode nếu user muốn
      });

      if (result.success) {
        setAuthenticated(true);
        Alert.alert('Thành công', 'Bạn đã xác thực thành công.');
      } else {
        setAuthenticated(false);
        // result.error có thể là 'user_cancel', 'system_cancel', 'not_enrolled', ...
        Alert.alert('Thất bại', result.error || 'Xác thực không thành công.');
      }
    } catch (e: any) {
      setAuthenticated(false);
      Alert.alert('Lỗi', e?.message ?? String(e));
    }
  };

  // UI helper: render các nút lựa chọn nếu thiết bị hỗ trợ nhiều loại
  const renderTypeButtons = () => {
    if (!supportedTypes || supportedTypes.length === 0) {
      return (
        <Text style={styles.info}>Thiết bị không hỗ trợ sinh trắc học</Text>
      );
    }

    // map to readable items
    const items: {
      type: LocalAuthentication.AuthenticationType;
      label: string;
    }[] = [];
    if (
      supportedTypes.includes(
        LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
      )
    ) {
      items.push({
        type: LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
        label: 'Sử dụng Face ID',
      });
    }
    if (
      supportedTypes.includes(
        LocalAuthentication.AuthenticationType.FINGERPRINT
      )
    ) {
      items.push({
        type: LocalAuthentication.AuthenticationType.FINGERPRINT,
        label: 'Sử dụng Fingerprint',
      });
    }
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      items.push({
        type: LocalAuthentication.AuthenticationType.IRIS,
        label: 'Sử dụng Iris',
      });
    }

    return (
      <View style={{ width: '100%' }}>
        <Text style={styles.info}>Hệ thống hỗ trợ: {biometricLabel}</Text>

        <View style={styles.row}>
          <TouchableOpacity
            style={[
              styles.smallBtn,
              preferred === 'auto' ? styles.smallBtnActive : null,
            ]}
            onPress={() => setPreferred('auto')}
          >
            <Text
              style={styles.smallBtnText}
            >{`Tự động (Face > Fingerprint)`}</Text>
          </TouchableOpacity>
        </View>

        {items.map((it) => (
          <View key={String(it.type)} style={styles.row}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => authenticate(it.type)}
            >
              <Text style={styles.smallBtnText}>{it.label}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.smallBtn,
                preferred === it.type ? styles.smallBtnActive : null,
              ]}
              onPress={() => setPreferred(it.type)}
            >
              <Text style={styles.smallBtnText}>Đặt làm ưu tiên</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Multi-Biometric Demo</Text>
      <Text style={styles.subtitle}>
        Hỗ trợ: {biometricLabel} {Platform.OS === 'ios' ? '(iOS)' : '(Android)'}
      </Text>

      {renderTypeButtons()}

      <View style={{ height: 16 }} />

      <Button
        title='Bắt đầu xác thực (theo ưu tiên)'
        onPress={() => authenticate()}
      />

      <View style={{ height: 12 }} />

      <Text style={styles.status}>
        Trạng thái: {authenticated ? 'Đã xác thực' : 'Chưa xác thực'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  title: { fontSize: 24, fontWeight: '700', marginTop: 48 },
  subtitle: { marginTop: 8, fontSize: 14, color: '#444' },
  info: { marginTop: 16, fontSize: 14, color: '#333', textAlign: 'center' },
  row: {
    flexDirection: 'row',
    marginTop: 12,
    width: '100%',
    justifyContent: 'space-between',
  },
  smallBtn: {
    flex: 1,
    padding: 10,
    marginHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#666',
    alignItems: 'center',
  },
  smallBtnActive: { backgroundColor: '#e0f7ff', borderColor: '#00aaff' },
  smallBtnText: { fontSize: 14, color: '#222' },
  status: { marginTop: 18, fontSize: 16, fontWeight: '600' },
});
