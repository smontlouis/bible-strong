import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import {
  type ActivityEntry,
  type ActivityJournal,
  type ActivityYear,
  emptyActivityYear,
  getActivityEntryWrite,
  getJournalYear,
  isJournalDate,
  mergeActivityYears,
  parseActivityYear,
} from '~features/reading-journal/journalModel'
import { USER_LOGOUT } from './user'

// The reading journal (ADR-0128): one year of flags per civil year, synced as the documents of
// the `activity` subcollection of the user, one write per new flag. It only grows: an account's
// snapshot is merged into it, never put in its place.

type ActivityState = {
  journal: ActivityJournal
}

const initialState: ActivityState = {
  journal: {},
}

const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    recordActivity(state, action: PayloadAction<ActivityEntry>) {
      const entry = action.payload
      if (!isJournalDate(entry.date)) return
      const yearId = getJournalYear(entry.date)
      const write = getActivityEntryWrite(state.journal[yearId], entry)
      if (!write) return
      state.journal[yearId] = mergeActivityYears(
        state.journal[yearId] ?? emptyActivityYear(),
        write
      )
    },
    /** A year read from the account, merged with what the device holds. */
    receiveActivityYear(state, action: PayloadAction<{ year: string; data: ActivityYear }>) {
      const { year, data } = action.payload
      if (!/^\d{4}$/.test(year)) return
      state.journal[year] = mergeActivityYears(
        state.journal[year] ?? emptyActivityYear(),
        parseActivityYear(data)
      )
    },
  },
  extraReducers: builder => {
    builder.addCase(USER_LOGOUT, state => {
      state.journal = initialState.journal
    })
  },
})

export const { recordActivity, receiveActivityYear } = activitySlice.actions

export default activitySlice.reducer
