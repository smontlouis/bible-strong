/**
 * The colours of a badge's metal, fixed whatever the theme: a metal reads the same on a light or a
 * dark page. Kept apart from React Native so the chapter's DOM view can draw the same medal.
 */
import type { BadgeMetal } from './steps'

export type MetalColors = { light: string; mid: string; dark: string; ink: string }

export const METAL_COLORS: Record<BadgeMetal, MetalColors> = {
  bronze: { light: '#F2C9A2', mid: '#CD8E5E', dark: '#8E5631', ink: '#5E3519' },
  silver: { light: '#F7F9FC', mid: '#C9D0DA', dark: '#87919F', ink: '#3F4856' },
  gold: { light: '#FFF0B8', mid: '#E9C14F', dark: '#A97A12', ink: '#664503' },
  crown: { light: '#FFF4C7', mid: '#F0C846', dark: '#B07E0C', ink: '#5C3D00' },
}
