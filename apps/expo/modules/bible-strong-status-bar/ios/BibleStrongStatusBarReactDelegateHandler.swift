import ExpoModulesCore

/// Gives the app its root view controller, the one that decides the status bar.
public class BibleStrongStatusBarReactDelegateHandler: ExpoReactDelegateHandler {
  public override func createRootViewController() -> UIViewController? {
    return StatusBarRootViewController()
  }
}
