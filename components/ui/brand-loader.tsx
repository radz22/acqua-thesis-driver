import { View } from "@/src/tw";
import { Image } from "@/src/tw/image";
import { APP_LOGO } from "@/constants/assets";

export function BrandLoader() {
  return (
    <View className="flex-1 items-center justify-center bg-brand">
      <Image
        source={APP_LOGO}
        className="h-20 w-40"
        contentFit="contain"
        accessibilityLabel="Loading AquaBest"
      />
    </View>
  );
}
