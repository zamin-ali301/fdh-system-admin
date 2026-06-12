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
}