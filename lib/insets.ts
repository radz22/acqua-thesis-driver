import { Dimensions, Platform, StatusBar, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ANDROID_NAV_FALLBACK = 48;

export function useSystemBottomInset() {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  if (Platform.OS !== "android") {
    return insets.bottom;
  }

  if (insets.bottom > 0) {
    return insets.bottom;
  }

  const screenHeight = Dimensions.get("screen").height;
  const statusBarHeight = StatusBar.currentHeight ?? 0;
  const reservedOutsideWindow = screenHeight - windowHeight - statusBarHeight;

  if (reservedOutsideWindow > 0) {
    return 0;
  }

  return ANDROID_NAV_FALLBACK;
}
