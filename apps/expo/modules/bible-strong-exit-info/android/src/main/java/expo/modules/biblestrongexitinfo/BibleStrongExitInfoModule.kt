package expo.modules.biblestrongexitinfo

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val PREFERENCES = "bible_strong_exit_info"
private const val LAST_SEEN_KEY = "last_seen_exit_timestamp"

// With nothing seen yet (first launch of a build that has the module), older exits are still
// worth reporting: they tell what happened just before the update.
private const val FIRST_LOOK_BACK_MS = 3L * 24 * 60 * 60 * 1000
private const val MAX_EXITS = 10

/**
 * Android keeps why each of the app's last processes ended (API 30+): killed for memory, ANR,
 * crash, frozen, stopped by the user. Sentry only sees crashes and ANRs; a kill by the system
 * leaves no trace in it. This module hands the exits the app has not looked at yet to JS.
 */
class BibleStrongExitInfoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BibleStrongExitInfo")

    Function("takeNewExitReasons") {
      takeNewExitReasons()
    }
  }

  private fun takeNewExitReasons(): Map<String, Any?> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return mapOf("supported" to false)
    val context = appContext.reactContext?.applicationContext
      ?: return mapOf("supported" to false)
    val activityManager =
      context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        ?: return mapOf("supported" to false)

    val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
    val now = System.currentTimeMillis()
    val lastSeen = preferences.getLong(LAST_SEEN_KEY, now - FIRST_LOOK_BACK_MS)

    val exits = activityManager
      .getHistoricalProcessExitReasons(context.packageName, 0, MAX_EXITS)
      // The list includes this process when Android already knows of it (it never has a reason).
      .filter { it.timestamp > lastSeen && it.pid != android.os.Process.myPid() }

    exits.maxOfOrNull { it.timestamp }?.let {
      preferences.edit().putLong(LAST_SEEN_KEY, it).apply()
    }

    val memoryInfo = ActivityManager.MemoryInfo().also { activityManager.getMemoryInfo(it) }

    return mapOf(
      "supported" to true,
      "lowMemoryKillReportSupported" to ActivityManager.isLowMemoryKillReportSupported(),
      "deviceTotalMemoryBytes" to memoryInfo.totalMem.toDouble(),
      "exits" to exits.map { exit ->
        mapOf(
          "timestamp" to exit.timestamp.toDouble(),
          "reason" to reasonName(exit.reason),
          "status" to exit.status,
          "importance" to exit.importance,
          "pssKb" to exit.pss.toDouble(),
          "rssKb" to exit.rss.toDouble(),
          "processName" to exit.processName,
          "description" to exit.description,
        )
      },
    )
  }

  private fun reasonName(reason: Int) = when (reason) {
    ApplicationExitInfo.REASON_EXIT_SELF -> "EXIT_SELF"
    ApplicationExitInfo.REASON_SIGNALED -> "SIGNALED"
    ApplicationExitInfo.REASON_LOW_MEMORY -> "LOW_MEMORY"
    ApplicationExitInfo.REASON_CRASH -> "CRASH"
    ApplicationExitInfo.REASON_CRASH_NATIVE -> "CRASH_NATIVE"
    ApplicationExitInfo.REASON_ANR -> "ANR"
    ApplicationExitInfo.REASON_INITIALIZATION_FAILURE -> "INITIALIZATION_FAILURE"
    ApplicationExitInfo.REASON_PERMISSION_CHANGE -> "PERMISSION_CHANGE"
    ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "EXCESSIVE_RESOURCE_USAGE"
    ApplicationExitInfo.REASON_USER_REQUESTED -> "USER_REQUESTED"
    ApplicationExitInfo.REASON_USER_STOPPED -> "USER_STOPPED"
    ApplicationExitInfo.REASON_DEPENDENCY_DIED -> "DEPENDENCY_DIED"
    ApplicationExitInfo.REASON_OTHER -> "OTHER"
    ApplicationExitInfo.REASON_FREEZER -> "FREEZER"
    ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE -> "PACKAGE_STATE_CHANGE"
    ApplicationExitInfo.REASON_PACKAGE_UPDATED -> "PACKAGE_UPDATED"
    else -> "UNKNOWN"
  }
}
