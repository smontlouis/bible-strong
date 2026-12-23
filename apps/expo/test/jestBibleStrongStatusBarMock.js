// The iOS status bar module is native only: under Jest its calls do nothing.
module.exports = {
  hasStatusBarModule: true,
  setStatusBarHidden: () => undefined,
  setStatusBarStyle: () => undefined,
}
