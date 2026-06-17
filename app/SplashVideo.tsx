<<<<<<< HEAD
import { ResizeMode, Video } from "expo-av";
import { useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { Dimensions, StyleSheet, View } from "react-native";

SplashScreen.preventAutoHideAsync();
=======
// app/SplashVideo.tsx
import React, { useEffect, useRef } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Video from "react-native-video";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";

type NavProp = NativeStackNavigationProp<RootStackParamList>;
>>>>>>> 5399326 (add new fdh admin account creation screen)

const { width, height } = Dimensions.get("window");

export default function SplashVideo() {
<<<<<<< HEAD
  const router = useRouter();
  const videoRef = useRef<Video>(null);

  useEffect(() => {
    SplashScreen.hideAsync();

    // Fallback: if video never fires didJustFinish (e.g. codec issue on device),
    // navigate after 5 seconds regardless
    const fallback = setTimeout(() => {
      router.replace("/login");
    }, 5000);

    return () => clearTimeout(fallback);
  }, []);

  const handlePlaybackStatusUpdate = (status: any) => {
    if (status.didJustFinish) {
      router.replace("/login");
    }
  };

  return (
    <View style={styles.container}>
      <Video
        ref={videoRef}
        source={require("../assets/video/Portrait.mp4")}
        style={styles.video}
        resizeMode={ResizeMode.COVER}
        shouldPlay
        isLooping={false}
        isMuted={false}
        volume={1.0}
        onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
        onLoad={() => videoRef.current?.playAsync()}
        onError={() => router.replace("/login")}
=======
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
>>>>>>> 5399326 (add new fdh admin account creation screen)
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000", width, height },
  video:     { width, height },
});