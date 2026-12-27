// The iOS status bar module is native only: under Jest its calls do nothing.
module.exports = {
  setStatusBarHidden: () => undefined,
  setStatusBarStyle: () => undefined,
}
