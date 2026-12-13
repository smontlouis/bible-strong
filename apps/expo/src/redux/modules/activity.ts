import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import {
  type ActivityEntry,
  type ActivityJournal,
  type ActivityYear,
  emptyActivityYear,
  type FirstDateField,
  getActivityEntryWrite,
  getFirstDateWrite,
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
  /** The reader stopped the journal from « Mon parcours »: nothing new is recorded. */
  paused?: boolean
}

const initialState: ActivityState = {
  journal: {},
}

const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    recordActivity(state, action: PayloadAction<ActivityEntry>) {
      if (state.paused) return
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
    /** A first date: a Strong entry opened, a level of an Étape reached (« Mon parcours »). */
    recordFirstDate(
      state,
      action: PayloadAction<{ field: FirstDateField; key: string; date: string; year?: string }>
    ) {
      if (state.paused) return
      const { field, key, date } = action.payload
      // A level reached by old notes is kept in this year's document, not in the old year's.
      const yearId = action.payload.year ?? getJournalYear(date)
      const write = getFirstDateWrite(state.journal[yearId], field, key, date)
      if (!write) return
      state.journal[yearId] = mergeActivityYears(
        state.journal[yearId] ?? emptyActivityYear(),
        write
      )
    },
    /** Stops or resumes the journal; what it holds stays. */
    setJournalPaused(state, action: PayloadAction<boolean>) {
      state.paused = action.payload || undefined
    },
    /** Empties the journal, here and in the account (each year's document is deleted). */
    clearActivityJournal(state) {
      state.journal = {}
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

export const {
  recordActivity,
  recordFirstDate,
  setJournalPaused,
  clearActivityJournal,
  receiveActivityYear,
} = activitySlice.actions

export default activitySlice.reducer
