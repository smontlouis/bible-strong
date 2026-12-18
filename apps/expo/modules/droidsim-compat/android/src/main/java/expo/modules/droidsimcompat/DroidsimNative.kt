package expo.modules.droidsimcompat

internal object DroidsimNative {
  /** True when SIGPIPE is now ignored by the process. */
  @JvmStatic
  external fun ignoreSigpipe(): Boolean
}
