import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import { receiveLiveUpdates, USER_LOGOUT } from './user'

// The children's stories read to their last page: story id → when it was first read. Synced as the
// `kidsStories` field of the user document. It only grows: what the account holds is added to what
// this device holds, and what the account lacks (read before signing in) goes to it
// (`firestoreMiddleware`), as for the reading journal.

export type ReadKidsStories = Record<string, number>

type KidsState = {
  read: ReadKidsStories
}

const initialState: KidsState = {
  read: {},
}

/** The well-formed entries of the account's document. */
export const parseReadKidsStories = (value: unknown): ReadKidsStories => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => Number.isFinite(entry[1]) && !!entry[0]
    )
  )
}

/** What is read here and unknown to the account. */
export const getMissingKidsStories = (local: ReadKidsStories, account: unknown) => {
  const known = parseReadKidsStories(account)
  const missing = Object.entries(local).filter(([id]) => known[id] === undefined)
  return missing.length ? Object.fromEntries(missing) : undefined
}

const kidsSlice = createSlice({
  name: 'kids',
  initialState,
  reducers: {
    readKidsStory(state, action: PayloadAction<{ id: string; readAt: number }>) {
      const { id, readAt } = action.payload
      if (state.read[id] === undefined) state.read[id] = readAt
    },
  },
  extraReducers: builder => {
    builder.addCase(receiveLiveUpdates, (state, action) => {
      Object.assign(state.read, parseReadKidsStories(action.payload.remoteUserData.kidsStories))
    })
    builder.addCase(USER_LOGOUT, state => {
      state.read = initialState.read
    })
  },
})

export const { readKidsStory } = kidsSlice.actions

export default kidsSlice.reducer
