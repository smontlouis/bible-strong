Pod::Spec.new do |s|
  s.name           = 'BibleStrongStatusBar'
  s.version        = '1.0.0'
  s.summary        = 'Hides the iOS status bar and sets its style from JavaScript'
  s.description    = 'A root view controller whose status bar follows the app: hidden in reading mode, styled from the theme.'
  s.author         = 'Bible Strong'
  s.homepage       = 'https://bible-strong.app'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
