import UIKit

/// What the app asks of the status bar. Kept apart from the view controller so a call made
/// before the root view controller exists still applies.
enum StatusBarState {
  static var hidden = false
  static var style: UIStatusBarStyle = .default
}

/// The window's root view controller. The app is built on UIScene with
/// UIViewControllerBasedStatusBarAppearance, so iOS asks this controller whether to show the
/// status bar and in which style. It answers itself rather than asking its children: the
/// reader is drawn outside react-native-screens' stack, which is not even mounted on the
/// reading page, and the development client puts its own controller in between.
final class StatusBarRootViewController: UIViewController {
  private(set) static weak var current: StatusBarRootViewController?

  override init(nibName nibNameOrNil: String?, bundle nibBundleOrNil: Bundle?) {
    super.init(nibName: nibNameOrNil, bundle: nibBundleOrNil)
    StatusBarRootViewController.current = self
  }

  required init?(coder: NSCoder) {
    super.init(coder: coder)
    StatusBarRootViewController.current = self
  }

  override var prefersStatusBarHidden: Bool { StatusBarState.hidden }
  override var preferredStatusBarStyle: UIStatusBarStyle { StatusBarState.style }
  override var preferredStatusBarUpdateAnimation: UIStatusBarAnimation { .fade }
  override var childForStatusBarHidden: UIViewController? { nil }
  override var childForStatusBarStyle: UIViewController? { nil }

  static func update() {
    guard let controller = current else { return }
    UIView.animate(withDuration: 0.25) {
      controller.setNeedsStatusBarAppearanceUpdate()
    }
  }
}
