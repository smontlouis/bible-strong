// Metro takes the package's TypeScript source (its `react-native` field): the counter must be this
// module, the one Canvas and SkiaPictureView number their views from, not a copy under lib/.
import { SkiaViewNativeId } from '@shopify/react-native-skia/src/views/SkiaViewNativeId'

/**
 * A Skia drawing can stay blank after the JavaScript reloads in the same process (an update
 * applied with Updates.reloadAsync, the error screen's restart, a reset of the app, a Metro reload).
 *
 * In @shopify/react-native-skia 2.14.0 the JavaScript numbers its canvases from 1000 at each load,
 * while the native registry of views lives as long as the process and remembers the ids of the
 * views it unregistered. After a reload, a new canvas can take such an id: if its picture arrives
 * before its native view registers, the registry drops it and the canvas stays empty until it is
 * drawn again. Upstream fixed it in 2.15.2 (wcandillon/react-native-skia#4322, ids allocated by
 * the native side), not published on npm when this was written.
 *
 * Until then, each load starts its ids at a random point, far from those of the loads before it.
 * The ids stay under 2^31: iOS and Android read them as 32-bit integers.
 */
SkiaViewNativeId.current = 1000 + Math.floor(Math.random() * 2_000_000_000)
