# Branded Splash Screen: Implementation Plan

Scope: `acqua-user` and `acqua-driver` (Expo SDK 55.0.6, RN 0.83, expo-router 55, NativeWind 5 preview via `react-native-css` 3.0.4).
Status: **approved and implemented** (uncommitted, on `feat/user-branded-splash-screen` and `feat/driver-branded-splash-screen`).

## 1. Findings

Both apps share the same startup code, almost line for line. They differ only in the native splash background color.

| | User app | Driver app |
|---|---|---|
| Branch checked out | `feat/user-branded-splash-screen` (clean) | `feat/driver-branded-splash-screen` (clean) |
| `app.json` `splash.image` | `./assets/splash-icon.png` | `./assets/splash-icon.png` |
| `app.json` `splash.backgroundColor` | `#102e50` (navy) | `#222222` (charcoal) |
| `expo-splash-screen` installed | No | No |
| `assets/logo.png` | 256×119, RGBA, transparent | Byte-identical to the user copy |
| Logo already wired as | `APP_LOGO` in `constants/assets.ts` | Same |
| In-app tokens (`src/global.css`) | `--color-brand: #102e50`, surface `#fff` | Identical file |
| `ios/`, `android/` | Gitignored (CNG). A stale local `android/` exists | Same |

### Where the green comes from

There are two sources. Neither is a deliberate green design choice.

**1. Native splash (both apps). This is the large green square.**
- `assets/splash-icon.png` is a **1×1 placeholder pixel, RGBA(0, 255, 0, 127)** (measured by decoding the PNG). `assets/icon.png` and `assets/adaptive-icon.png` are the same placeholder.
- `expo-splash-screen` is not installed, so prebuild uses the fallback plugin in `@expo/prebuild-config` (`unversioned/expo-splash-screen`). That plugin upscales the pixel to a 200 dp image. The stale `android/app/src/main/res/drawable-*/splashscreen_logo.png` shows the result: a solid green square on navy (user) or on charcoal (driver).
- On Android 12+ the fallback path also leaves the system splash API on its defaults. The OS first shows the **launcher icon**, which is the same green placeholder, and then the window-background splash. So users see two splashes, and both are wrong. This is inferred from Android's SplashScreen API defaults and the generated `Theme.App.SplashScreen` (`android:windowBackground` only). It has not been checked on a device.

**2. In-app startup and auth loading spinner (both apps). This is the small spinner, green-teal on Android.**
- `app/index.tsx` renders `<ActivityIndicator className="text-ink-muted" />` on `bg-white` while `useAppSession().isLoading` is true. This is the cold-start screen before routing to login or home.
- `components/auth/auth-guard.tsx` renders the same spinner while `isLoading`. It is reached on deep links into `(app)` and on web reloads.
- The local `ActivityIndicator` wrapper in `src/tw/index.tsx` maps `className` to `style` only. React Native ignores `style.color` on `ActivityIndicator`, so the `text-ink-muted` class never reaches the spinner. The upstream `react-native-css` component adds `nativeStyleMapping: { color: "color" }`, and the local wrapper leaves it out.
- With no color, RN uses `#999999` on iOS and **`null` on Android**, which falls back to the system accent color (see `ActivityIndicator.js`). The AppCompat DayNight theme sets `colorPrimary` but no `colorAccent`, so Android draws its default teal accent. That is the "green" spinner (inferred from the theme and RN source, not measured on a device).

Classification:

| Indicator | Category | Action |
|---|---|---|
| Green square at launch | 1. Native splash | Replace with logo |
| Spinner in `app/index.tsx` | 2. In-app startup screen | Replace with logo |
| Spinner in `auth-guard.tsx` | 3. Auth loading state | Replace with logo |
| Spinners in `button.tsx`, `chat-thread.tsx`, `dropoff-search.tsx`, `dropoff-map.native.tsx` | 4. Per-screen loading | **Leave alone** (see §7, optional item) |

### Startup sequence today (native)

`OS splash (Android 12+: green launcher icon)` → `window splash (green square on navy or charcoal)` → JS loads → `app/index.tsx` (white + spinner) → `router.replace` to `/(auth)/login` or `/(app)`.

That gives two color jumps (navy or charcoal → white → screen) and up to two splash screens.

## 2. Decisions

Approved outcomes:
- `expo-splash-screen` added.
- Navy `#102e50` for both apps, the driver app included.
- The global spinner color fix (§7) is excluded.
- This plan is copied into both repos under `docs/implementation/`.

Original rationale:

1. **Add `expo-splash-screen` (~55.0.25, first-party Expo SDK package).**
   Without it, the fallback plugin cannot set `imageWidth` (fixed at 200 dp), and on Android 12+ it cannot set `windowSplashScreenAnimatedIcon`. The OS would keep showing the green launcher icon first. Fixing that without the package would mean replacing the launcher icons, which is out of scope. The package touches config only. No JS API calls are planned.
2. **Background color: navy `#102e50` for both apps.**
   It is the user app's current splash color and the `--color-brand` and `--color-hero` token in both apps' `global.css`. The logo was checked composited on navy and on white, and it reads well on both because of its white and light-blue outline. Navy changes the driver splash from `#222222`. The driver's `DESIGN.md` still lists charcoal as its brand color, but the driver's shipped CSS tokens are navy. If you want the driver to stay charcoal, only one hex value changes per file.
3. **Plan file location.** This file lives in both repos at `docs/implementation/`.

## 3. Files to modify (per app, identical in both)

| File | Change |
|---|---|
| `package.json`, `pnpm-lock.yaml` | `npx expo install expo-splash-screen` |
| `app.json` | Remove the root `splash` block. Add the `expo-splash-screen` plugin entry (§4) |
| `components/ui/brand-loader.tsx` | **New**, about 15 lines. A logo centered on brand navy |
| `app/index.tsx` | Swap the spinner view for `<BrandLoader />`. Routing logic is untouched |
| `components/auth/auth-guard.tsx` | Swap the `isLoading` spinner view for `<BrandLoader />`. Guard logic is untouched |

Not touched: `app.config.ts` (it already spreads `config.plugins`, so the new plugin flows through), `assets/*` (the placeholder `splash-icon.png` becomes unused and stays, per the no-unrelated-changes rule), auth, session, routing, backend.

## 4. Native splash

`app.json`. Drop `"splash": {...}` and add this to `plugins`:

```json
[
  "expo-splash-screen",
  {
    "image": "./assets/logo.png",
    "imageWidth": 160,
    "resizeMode": "contain",
    "backgroundColor": "#102e50"
  }
]
```

Sizing rationale:
- **160 dp wide** is about 74 dp tall at the logo's 256:119 ratio. This matches the existing logo size on the native auth screen (`w-40` = 160).
- **Android 12+ icon mask.** The splash icon must fit a 192 dp circle on a 288 dp canvas. The logo's diagonal at 160 dp is √(160² + 74.4²) ≈ 176.5 dp, which is under 192, so the corners are not clipped. 200 dp would give a diagonal of 220 dp and clip the corners.
- `contain` keeps the aspect ratio, so there is no stretching. iOS uses `scaleAspectFit` in the generated storyboard. Android renders the bitmap centered.
- No `dark` variant. Every screen in both apps hard-codes a white or navy ground, so the splash looks the same in dark mode.

## 5. In-app loading screen

`components/ui/brand-loader.tsx`, identical in both repos:

```tsx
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
```

It is the same color, logo, width, and center point as the native splash. When `expo-splash-screen` auto-hides on the first React frame, the handoff is invisible, so there is no flash and no second splash. It reuses the existing `APP_LOGO`, the `tw` `Image` (expo-image), and the `bg-brand` token. No new assets or styles.

`app/index.tsx` and `auth-guard.tsx` keep their `useEffect` routing exactly as is. Only the returned JSX changes, and the now-unused `ActivityIndicator` import is removed.

**Why not `SplashScreen.preventAutoHideAsync()` until the session resolves?** It would remove the in-app loader from cold start entirely. But it needs a `hideAsync()` call wired into auth state, and if `useSession` hangs on a slow network, the native splash stays up with no escape hatch. Matching the in-app loader to the splash gives the same visual result without touching auth timing. If you want it later, it is a small additive change.

## 6. Startup behavior after the change

`OS splash: logo on navy` → (auto-hide on first frame) → `BrandLoader: same logo on navy` → `router.replace` to login or home.

- Android 12+: one splash. The modern theme sets `windowSplashScreenAnimatedIcon` to the logo, so the launcher icon no longer appears at launch.
- Android below 12: `androidx.core.splashscreen` backports the same look.
- iOS: the launch storyboard shows the same image, and the handoff matches.
- Web: no native splash. `BrandLoader` shows during the session fetch.
- Status bar: the loader is navy and Android draws edge-to-edge, so the icons may render dark on navy for the short loader window. This is left as is to stay in scope. Adding `<StatusBar style="light" />` to `BrandLoader` is a one-line follow-up if it looks wrong on a device.

## 7. Out of scope (reported, not changed)

- **Excluded by decision:** the root cause of the Android teal spinners on buttons and in chat is the missing `nativeStyleMapping: { color: "color" }` in `src/tw/index.tsx`'s `ActivityIndicator`. A one-line fix would make every `text-*` spinner color work as designed. It changes visuals on unrelated screens, so it is left for a separate change.
- `icon.png` and `adaptive-icon.png` are 1×1 green placeholders, so the **launcher icon itself is green**.
- Both apps share `bundleIdentifier` and `package` `com.z0.nativeapp` and the same EAS `projectId`. Installing one dev build replaces the other on the same device.
- The driver's `DESIGN.md` (charcoal and cyan) disagrees with the driver's `global.css` (navy and blue).

## 8. Platform considerations and risks

- **A native rebuild is required to see the splash.** Splash config is baked in at prebuild. Expo Go does not show a custom splash. I will not run prebuild, Xcode, or Gradle. You rebuild your dev client when ready (`npx expo prebuild --clean` + run, or an EAS dev build). The stale local `android/` will be regenerated by that.
- **Logo resolution.** At 160 dp, xxhdpi and xxxhdpi devices upscale the 256 px source by about 1.9–2.5×, so it will be slightly soft. The auth screen already upscales it the same way. A higher-resolution export of the same logo would fix it. This is not part of the change.
- **First-frame image decode.** expo-image loads the bundled asset asynchronously, so one navy frame without the logo is possible. The asset is about 30 KB and local, so the risk is low. Check on a device.
- **New native module.** `expo-splash-screen` adds a native dependency, which is why the dev client must be rebuilt (the splash change needs that anyway). The lockfile gains only `expo-splash-screen@55.0.25` and the config tooling it pins (for example its own `@expo/prebuild-config@55.0.22`). No existing entry changes.

## 9. Validation

Automated (I will run these):
- `npx tsc --noEmit` and `pnpm lint` in both repos.
- `npx expo config --type public` to confirm the plugin entry and that the root `splash` is gone.
- `npx expo config --type introspect` to confirm the generated Android `Theme.App.SplashScreen` uses `Theme.SplashScreen` + `windowSplashScreenAnimatedIcon` + `#102e50`, and the iOS splash color and image. This is a dry run that does not write `android/` or `ios/`.
- Grep that no `ActivityIndicator` remains in `app/index.tsx` or `auth-guard.tsx`, and that the other spinner call sites are unchanged.
- `git diff --stat` shows only the files in §3.

On device (yours, after a dev-client rebuild):
- [ ] Cold start: logo on navy, centered, not stretched, no green.
- [ ] Android 12+: only one splash, with no launcher icon before it.
- [ ] Splash to loader to login or home with no white flash or jump.
- [ ] Signed in: goes to home. Signed out: goes to login. Unverified: goes to verify-email.
- [ ] Deep link into an `(app)` route while signed out: brief loader, then login.
- [ ] Wrong-role account still sees "Access Denied".
- [ ] Dark mode: same splash.
