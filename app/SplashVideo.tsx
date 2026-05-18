import { ResizeMode, Video } from "expo-av";
import { useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { Dimensions, StyleSheet, View } from "react-native";

SplashScreen.preventAutoHideAsync();

const { width, height } = Dimensions.get("window");

export default function SplashVideo() {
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000", width, height },
  video:     { width, height },
});