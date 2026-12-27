import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import {
  type ActivityEntry,
  type ActivityJournal,
  type ActivityYear,
  type ElsewhereChange,
  emptyActivityYear,
  type FirstDateField,
  getActivityEntryWrite,
  getElsewhereWrites,
  getFirstDateWrite,
  getJournalYear,
  isClearedSince,
  isJournalDate,
  mergeActivityYears,
  parseActivityYear,
} from '~features/reading-journal/journalModel'
import { USER_LOGOUT } from './user'

// The reading journal (ADR-0128): one year of flags per civil year, synced as the documents of
// the `activity` subcollection of the user, one write per new flag. It only grows: an account's
// snapshot is merged into it, never put in its place, unless the account was emptied since.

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
    /** A first date: a Strong entry opened, a level of an Étape reached (« Mon parcours »). */
    recordFirstDate(
      state,
      action: PayloadAction<{ field: FirstDateField; key: string; date: string; year?: string }>
    ) {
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
    /** Chapters read outside the app, marked or taken back (« J'ai lu ailleurs », ADR-0132). */
    recordElsewhere(state, action: PayloadAction<{ changes: ElsewhereChange[]; at: string }>) {
      const { changes, at } = action.payload
      Object.entries(getElsewhereWrites(state.journal, changes, at)).forEach(([yearId, write]) => {
        state.journal[yearId] = mergeActivityYears(
          state.journal[yearId] ?? emptyActivityYear(),
          write
        )
      })
    },
    /** Empties the journal, here and in the account (each year's document keeps only the time). */
    clearActivityJournal(state) {
      state.journal = {}
    },
    /** A year read from the account, merged with what the device holds. */
    receiveActivityYear(state, action: PayloadAction<{ year: string; data: ActivityYear }>) {
      const { year, data } = action.payload
      if (!/^\d{4}$/.test(year)) return
      const remote = parseActivityYear(data)
      // Emptied on another device since: the account's year takes the device's place.
      if (isClearedSince(state.journal[year], remote)) {
        state.journal[year] = remote
        return
      }
      state.journal[year] = mergeActivityYears(state.journal[year] ?? emptyActivityYear(), remote)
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
  recordElsewhere,
  clearActivityJournal,
  receiveActivityYear,
} = activitySlice.actions

export default activitySlice.reducer
