import ExpoModulesCore

public class BibleStrongStatusBarModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BibleStrongStatusBar")

    Function("setHidden") { (hidden: Bool) in
      DispatchQueue.main.async {
        StatusBarState.hidden = hidden
        StatusBarRootViewController.update()
      }
    }

    /// "light" for light text over a dark app, "dark" for dark text over a light one.
    Function("setStyle") { (style: String) in
      DispatchQueue.main.async {
        switch style {
        case "light": StatusBarState.style = .lightContent
        case "dark": StatusBarState.style = .darkContent
        default: StatusBarState.style = .default
        }
        StatusBarRootViewController.update()
      }
    }
  }
}
