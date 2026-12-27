// No hinge under Jest: expo-hinge ships ES modules and a native module only.
module.exports = {
  isAvailable: () => false,
  getHinge: () => null,
  addHingeListener: () => ({ remove() {} }),
  useHinge: () => null,
}
