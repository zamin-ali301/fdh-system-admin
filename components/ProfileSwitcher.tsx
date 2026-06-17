<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
    Modal,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useLang } from "../context/LangContext";

interface Props {
  visible: boolean;
  onClose: () => void;
  currentRole?: "corporate" | "system";
}

const PROFILES = [
  {
    id: "corporate" as const,
    title: "Corporate Admin",
    subtitle: "CorpAdmin01 • FDH Corporate",
    icon: "briefcase-outline" as const,
    color: "#3B82F6",
    route: "/home",
  },
  {
    id: "system" as const,
    title: "System Administrator",
    subtitle: "RetroSA12 • Full Access",
    icon: "shield-checkmark-outline" as const,
    color: "#10B981",
    route: "/system-admin/home",
  },
];

export default function ProfileSwitcher({ visible, onClose, currentRole = "corporate" }: Props) {
  const router = useRouter();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const handleSwitch = (route: string) => {
    onClose();
    router.replace(route as any);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <Text style={s.sheetTitle}>Switch Profile</Text>
        <Text style={s.sheetSub}>Select the role you want to work as</Text>
        <View style={s.profileList}>
          {PROFILES.map((p) => {
            const isActive = p.id === currentRole;
            return (
              <TouchableOpacity
                key={p.id}
                style={[s.profileCard, isActive && { borderColor: p.color, borderWidth: 2 }]}
                onPress={() => handleSwitch(p.route)}
                activeOpacity={0.7}
              >
                <View style={[s.profileIconBox, { backgroundColor: p.color + "18" }]}>
                  <Ionicons name={p.icon} size={26} color={p.color} />
                </View>
                <View style={s.profileInfo}>
                  <Text style={s.profileTitle}>{p.title}</Text>
                  <Text style={s.profileSub}>{p.subtitle}</Text>
                </View>
                {isActive ? (
                  <View style={[s.activePill, { backgroundColor: p.color + "20" }]}>
                    <Text style={[s.activePillText, { color: p.color }]}>Active</Text>
                  </View>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={isDark ? "#475569" : "#94A3B8"} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity style={s.cancelBtn} onPress={onClose}>
          <Text style={s.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: {
      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      paddingHorizontal: 20,
      paddingBottom: Platform.OS === "ios" ? 36 : 24,
      paddingTop: 14,
      shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.12, shadowRadius: 16, elevation: 20,
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: isDark ? "#334155" : "#E2E8F0",
      alignSelf: "center", marginBottom: 20,
    },
    sheetTitle:   { fontSize: 20, fontWeight: "800", color: colors.text, textAlign: "center" },
    sheetSub:     { fontSize: 13, color: colors.textMuted, textAlign: "center", marginTop: 4, marginBottom: 24 },
    profileList:  { gap: 12, marginBottom: 20 },
    profileCard: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
      borderRadius: 16, padding: 16, gap: 14,
      borderWidth: 1.5, borderColor: isDark ? "#1E293B" : "#F1F5F9",
    },
    profileIconBox: {
      width: 52, height: 52, borderRadius: 14,
      alignItems: "center", justifyContent: "center",
    },
    profileInfo:     { flex: 1 },
    profileTitle:    { fontSize: 15, fontWeight: "700", color: colors.text },
    profileSub:      { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    activePill:      { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    activePillText:  { fontSize: 12, fontWeight: "700" },
    cancelBtn: {
      paddingVertical: 14, borderRadius: 12,
      borderWidth: 1, borderColor: isDark ? "#334155" : "#E2E8F0",
      alignItems: "center",
    },
    cancelText: { fontSize: 14, fontWeight: "600", color: colors.textMuted },
  });
=======
// components/ProfileSwitcher.tsx
import React from "react";
import { View } from "react-native";

interface ProfileSwitcherProps {
  visible: boolean;
  onClose: () => void;
  currentRole: string;
}

export default function ProfileSwitcher({ visible, onClose, currentRole }: ProfileSwitcherProps) {
  return <View />;
>>>>>>> 5399326 (add new fdh admin account creation screen)
}