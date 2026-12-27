import { Image, type ImageProps } from 'expo-image'
import { useState } from 'react'

import { pictureCame, pictureFailed, useKidsUri, useNetworkReturns } from './kidsFiles'

/** A picture of the section by its name: from this device once it is kept, else from the network. */
const KidsImage = ({
  name,
  onError,
  onLoad,
  ...props
}: Omit<ImageProps, 'source' | 'recyclingKey'> & { name: string }) => {
  const uri = useKidsUri(name)
  const returns = useNetworkReturns()
  // A picture that failed is asked again, as a new one, when the network comes back.
  const [failedAt, setFailedAt] = useState<number>()
  const attempt = failedAt === undefined ? 0 : returns > failedAt ? failedAt + 1 : failedAt
  return (
    <Image
      key={attempt}
      {...props}
      source={uri ? { uri } : undefined}
      recyclingKey={name}
      onLoad={event => {
        if (attempt) pictureCame()
        onLoad?.(event)
      }}
      onError={event => {
        setFailedAt(returns)
        pictureFailed(name)
        onError?.(event)
      }}
    />
  )
}

export default KidsImage
