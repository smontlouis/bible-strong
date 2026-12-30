import { isSidebarPage, isSignInPath } from '../workspaceRoutes'

it('switches Home and the settings at once beside the sidebar, and only there', () => {
  expect(isSidebarPage('home', true)).toBe(true)
  expect(isSidebarPage('more', true)).toBe(true)
  expect(isSidebarPage('plans', true)).toBe(false)
  expect(isSidebarPage('index', true)).toBe(false)
  expect(isSidebarPage('home', false)).toBe(false)
  expect(isSidebarPage('more', false)).toBe(false)
})

it('knows the sign-in pages, which show Strobi themselves', () => {
  expect(['/login', '/register', '/forgot-password'].every(isSignInPath)).toBe(true)
  expect(isSignInPath('/profile')).toBe(false)
  expect(isSignInPath('/')).toBe(false)
})
