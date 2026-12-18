package expo.modules.droidsimcompat

import android.app.Application
import android.net.ConnectivityManager
import android.os.Build
import android.os.HandlerThread
import android.os.Looper
import android.util.Log
import expo.modules.core.interfaces.ApplicationLifecycleListener

/**
 * Makes the app usable in droidsim, Google's Android simulator for the Mac (Android CLI, apksim).
 * Does nothing anywhere else: droidsim reports `ro.hardware=droidsim`.
 *
 * droidsim runs Linux libraries on macOS, where writing to a closed connection raises SIGPIPE
 * (Linux code avoids it with MSG_NOSIGNAL). ART turns that signal into a crash, so the process
 * ignores it: the write then fails with EPIPE, as on a device.
 *
 * droidsim's `ConnectivityThread` has no Looper, so every
 * `ConnectivityManager.registerDefaultNetworkCallback(callback)` without a Handler throws a
 * NullPointerException (NetInfo, Firestore, Glide, Sentry). Compiled framework code often turns it
 * into a SIGSEGV at 0x18 (`Looper.mQueue`) instead. Seeding the default callback handler with our
 * own thread gives those calls the Looper they expect.
 */
class DroidsimCompatApplicationListener : ApplicationLifecycleListener {
  override fun onCreate(application: Application) {
    if (Build.HARDWARE != "droidsim") return
    try {
      System.loadLibrary("droidsimcompat")
      Log.i(TAG, "SIGPIPE ignored: ${DroidsimNative.ignoreSigpipe()}")
    } catch (error: Throwable) {
      Log.w(TAG, "could not ignore SIGPIPE", error)
    }
    try {
      seedConnectivityCallbackHandler(application)
    } catch (error: Throwable) {
      Log.w(TAG, "could not seed ConnectivityManager's callback handler", error)
    }
  }

  private fun seedConnectivityCallbackHandler(application: Application) {
    val manager = application.getSystemService(ConnectivityManager::class.java) ?: return
    val field = ConnectivityManager::class.java.getDeclaredField("sCallbackHandler")
    field.isAccessible = true
    if (field.get(null) != null) return

    val thread = HandlerThread("DroidsimConnectivityThread").apply { start() }
    val handlerClass = Class.forName("android.net.ConnectivityManager\$CallbackHandler")
    // An inner class: its constructors take the enclosing ConnectivityManager first.
    val constructor = handlerClass.declaredConstructors.first { constructor ->
      constructor.parameterTypes.contentEquals(
        arrayOf(ConnectivityManager::class.java, Looper::class.java)
      ) || constructor.parameterTypes.contentEquals(arrayOf(Looper::class.java))
    }
    constructor.isAccessible = true
    val handler = if (constructor.parameterTypes.size == 2) {
      constructor.newInstance(manager, thread.looper)
    } else {
      constructor.newInstance(thread.looper)
    }
    field.set(null, handler)
    Log.i(TAG, "ConnectivityManager callbacks now run on ${thread.name}")
  }

  private companion object {
    const val TAG = "DroidsimCompat"
  }
}
