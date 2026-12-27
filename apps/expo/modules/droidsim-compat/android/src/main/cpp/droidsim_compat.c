#include <jni.h>
#include <signal.h>

/*
 * Ignores SIGPIPE for the whole process, in droidsim only (see DroidsimCompatApplicationListener).
 * On Linux, Chromium and the other libraries write to sockets with MSG_NOSIGNAL; droidsim runs them
 * on macOS, where a write to a closed connection raises SIGPIPE, which kills the app.
 * Ignored, the write fails with EPIPE, as on a device.
 */
JNIEXPORT jboolean JNICALL
Java_expo_modules_droidsimcompat_DroidsimNative_ignoreSigpipe(JNIEnv *env, jclass clazz) {
  (void)env;
  (void)clazz;
  struct sigaction action = {0};
  action.sa_handler = SIG_IGN;
  sigemptyset(&action.sa_mask);
  struct sigaction current = {0};
  return sigaction(SIGPIPE, &action, NULL) == 0 &&
         sigaction(SIGPIPE, NULL, &current) == 0 &&
         current.sa_handler == SIG_IGN;
}
