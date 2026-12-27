import {
  checkAndApplyAutomaticUpdate,
  createAutomaticUpdater,
  updateErrorCode,
} from '../useAutomaticUpdates'

jest.mock('expo-updates', () => ({
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}))
jest.mock('../agentObservability', () => ({ appLogger: { captureError: jest.fn() } }))
jest.mock('../runtimeConfig', () => ({ areAutomaticUpdatesEnabled: false }))
jest.mock('react-native', () => ({ AppState: { addEventListener: jest.fn() } }))

describe('checkAndApplyAutomaticUpdate', () => {
  const createOptions = (isAvailable: boolean, isRollBackToEmbedded = false) => {
    const updates = {
      checkForUpdateAsync: jest.fn().mockResolvedValue({ isAvailable, isRollBackToEmbedded }),
      fetchUpdateAsync: jest.fn().mockResolvedValue({ isNew: true }),
      reloadAsync: jest.fn().mockResolvedValue(undefined),
    }
    const onDownloading = jest.fn()
    const onReady = jest.fn()

    return {
      options: { updates, onDownloading, onReady },
      updates,
      onDownloading,
      onReady,
    }
  }

  it('downloads an available update, telling when it starts and ends, without reloading the app', async () => {
    const { options, updates, onDownloading, onReady } = createOptions(true)

    await expect(checkAndApplyAutomaticUpdate(options)).resolves.toBe(true)

    expect(onDownloading).toHaveBeenCalledTimes(1)
    expect(updates.fetchUpdateAsync).toHaveBeenCalledTimes(1)
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(updates.reloadAsync).not.toHaveBeenCalled()
    expect(onDownloading.mock.invocationCallOrder[0]).toBeLessThan(
      updates.fetchUpdateAsync.mock.invocationCallOrder[0]
    )
    expect(updates.fetchUpdateAsync.mock.invocationCallOrder[0]).toBeLessThan(
      onReady.mock.invocationCallOrder[0]
    )
  })

  it('fetches a rollback to the embedded JavaScript, which the check does not call available', async () => {
    const { options, updates, onReady } = createOptions(false, true)

    await expect(checkAndApplyAutomaticUpdate(options)).resolves.toBe(true)

    expect(updates.fetchUpdateAsync).toHaveBeenCalledTimes(1)
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(updates.reloadAsync).not.toHaveBeenCalled()
  })

  it('does nothing when no update is available', async () => {
    const { options, updates, onDownloading, onReady } = createOptions(false)

    await expect(checkAndApplyAutomaticUpdate(options)).resolves.toBe(false)

    expect(onDownloading).not.toHaveBeenCalled()
    expect(updates.fetchUpdateAsync).not.toHaveBeenCalled()
    expect(onReady).not.toHaveBeenCalled()
    expect(updates.reloadAsync).not.toHaveBeenCalled()
  })
})

describe('createAutomaticUpdater', () => {
  const createOptions = () => {
    const updates = {
      checkForUpdateAsync: jest.fn().mockResolvedValue({ isAvailable: true }),
      fetchUpdateAsync: jest.fn().mockResolvedValue({ isNew: true }),
    }
    return {
      updates,
      onDownloading: jest.fn(),
      onReady: jest.fn(),
      onFailed: jest.fn(),
      onError: jest.fn(),
    }
  }

  it('tries again after a download cut short, putting the status back each time', async () => {
    const options = createOptions()
    options.updates.fetchUpdateAsync
      .mockRejectedValueOnce(new Error('Failed to load all assets'))
      .mockResolvedValueOnce({ isNew: true })
    const update = createAutomaticUpdater()

    await update(options)
    expect(options.onError).toHaveBeenCalledTimes(1)
    expect(options.onFailed).toHaveBeenCalledTimes(1)
    expect(options.onReady).not.toHaveBeenCalled()

    const onRetry = jest.fn()
    await update({ ...options, onRetry })
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(options.updates.fetchUpdateAsync).toHaveBeenCalledTimes(2)
    expect(options.onDownloading).toHaveBeenCalledTimes(2)
    expect(options.onReady).toHaveBeenCalledTimes(1)
  })

  it('stops once the update is downloaded or none is available', async () => {
    const options = createOptions()
    const update = createAutomaticUpdater()

    await update(options)
    await update(options)

    expect(options.updates.checkForUpdateAsync).toHaveBeenCalledTimes(1)
  })

  it('ignores an attempt while another one runs', async () => {
    const options = createOptions()
    const update = createAutomaticUpdater()

    await Promise.all([update(options), update(options)])

    expect(options.updates.checkForUpdateAsync).toHaveBeenCalledTimes(1)
  })

  it('reports only the first failure of a launch', async () => {
    const options = createOptions()
    options.updates.checkForUpdateAsync.mockRejectedValue(new Error('offline'))
    const update = createAutomaticUpdater()

    await update(options)
    await update(options)

    expect(options.updates.checkForUpdateAsync).toHaveBeenCalledTimes(2)
    expect(options.onError).toHaveBeenCalledTimes(1)
    expect(options.onFailed).toHaveBeenCalledTimes(2)
  })
})

describe('updateErrorCode', () => {
  const rejected = (cause: string) =>
    new Error(
      `Call to function 'ExpoUpdates.fetchUpdateAsync' has been rejected.\n→ Caused by: ${cause}`
    )

  it('names the failures of a download, without the asset address that changes each update', () => {
    expect(
      updateErrorCode(
        rejected(
          'Failed to download asset from URL https://updates.bible-strong.app/x (index.android): timeout'
        )
      )
    ).toBe('OTA_DOWNLOAD_TIMEOUT')
    expect(updateErrorCode(rejected('java.net.SocketTimeoutException: Read timed out'))).toBe(
      'OTA_DOWNLOAD_TIMEOUT'
    )
    expect(updateErrorCode(rejected('Unable to resolve host "updates.bible-strong.app"'))).toBe(
      'OTA_NETWORK_UNAVAILABLE'
    )
    expect(
      updateErrorCode(
        rejected(
          'Failed to download asset from URL https://updates.bible-strong.app/y (index.android)'
        )
      )
    ).toBe('OTA_ASSET_DOWNLOAD_FAILED')
    expect(updateErrorCode(new Error('Failed to load all assets'))).toBe(
      'OTA_ASSET_DOWNLOAD_FAILED'
    )
  })

  it('leaves other failures uncoded', () => {
    expect(updateErrorCode(new Error('Manifest signature is invalid'))).toBeUndefined()
    expect(updateErrorCode(undefined)).toBeUndefined()
  })
})
