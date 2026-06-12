// app/SplashVideo.tsx
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Video from "react-native-video";
import type { RootStackParamList } from "../navigation/types";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const { width, height } = Dimensions.get("window");

export default function SplashVideo() {
  const navigation = useNavigation<NavProp>();

  const goToLogin = () => {
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  useEffect(() => {
    // Fallback: navigate after 5 seconds if video never finishes
    const fallback = setTimeout(goToLogin, 5000);
    return () => clearTimeout(fallback);
  }, []);

  return (
    <View style={styles.container}>
      <Video
        source={require("../assets/video/Portrait.mp4")}
        style={styles.video}
        resizeMode="cover"
        paused={false}
        muted={false}
        volume={1.0}
        repeat={false}
        onEnd={goToLogin}
        onError={goToLogin}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000", width, height },
  video:     { width, height },
});