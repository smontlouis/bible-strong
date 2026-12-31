import { WebView } from 'react-native-webview'

export type HelpFilmPlayerProps = {
  url: string
  poster: string
  title: string
  onError: () => void
}

const escapeAttribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** A film of the guide, started by the touch that opened it. */
const HelpFilmPlayer = ({ url, poster, title, onError }: HelpFilmPlayerProps) => (
  <WebView
    originWhitelist={['https://*', 'about:blank']}
    source={{
      html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:transparent"><video controls autoplay playsinline aria-label="${escapeAttribute(title)}" poster="${escapeAttribute(poster)}" src="${escapeAttribute(url)}" style="display:block;width:100%;height:100vh;object-fit:cover" onerror="window.ReactNativeWebView.postMessage('error')"></video></body></html>`,
      baseUrl: 'https://media.bible-strong.app',
    }}
    allowsInlineMediaPlayback
    allowsFullscreenVideo
    mediaPlaybackRequiresUserAction={false}
    scrollEnabled={false}
    onError={onError}
    onMessage={({ nativeEvent }) => {
      if (nativeEvent.data === 'error') onError()
    }}
    style={{ flex: 1, backgroundColor: 'transparent' }}
  />
)

export default HelpFilmPlayer
