import { act, create } from 'react-test-renderer'

import { useAnnotationTools, type AnnotationToolbarProps } from '../AnnotationControls'

jest.mock('~helpers/useHighlightColors', () => ({ useResolvedColor: () => '#000' }))
jest.mock('~themes/ThemeProvider', () => ({ useTheme: () => ({ colors: { grey: '#999' } }) }))
jest.mock('~helpers/verseToReference', () => () => 'Jean 3:16')
jest.mock('~common/ui/Box', () => ({ HStack: 'HStack', TouchableBox: 'TouchableBox' }))
jest.mock('~common/ui/classNames', () => ({ twMerge: () => '' }))
jest.mock('../AnnotationPreview', () => 'AnnotationPreview')

const annotation = {
  id: 'annotation-1',
  verseKey: '43-3-16',
  text: 'aimé',
  color: 'color2',
  type: 'background' as const,
  ranges: [],
}

const renderTools = (selectedAnnotation: AnnotationToolbarProps['selectedAnnotation']) => {
  const onChangeAnnotationType = jest.fn()
  const onChangeAnnotationColor = jest.fn()
  const onApplyAnnotation = jest.fn()
  let tools!: ReturnType<typeof useAnnotationTools>
  const Probe = () => {
    tools = useAnnotationTools({
      isEnabled: true,
      hasSelection: !selectedAnnotation,
      selectedAnnotation,
      onApplyAnnotation,
      onChangeAnnotationColor,
      onChangeAnnotationType,
      onClearSelection: jest.fn(),
      onEraseAnnotations: jest.fn(),
      onClose: jest.fn(),
    })
    return null
  }
  act(() => {
    create(<Probe />)
  })
  return {
    choose: (type: 'background' | 'underline' | 'circle') =>
      act(() => tools.setActiveAnnotationType(type)),
    activeType: () => tools.activeAnnotationType,
    onChangeAnnotationType,
    onChangeAnnotationColor,
    onApplyAnnotation,
  }
}

describe('choosing how words are marked', () => {
  it('changes an open annotation at once, and leaves its color', () => {
    const tools = renderTools(annotation)
    tools.choose('underline')
    expect(tools.onChangeAnnotationType).toHaveBeenCalledWith('underline')
    expect(tools.onChangeAnnotationColor).not.toHaveBeenCalled()
  })

  it('writes nothing when the annotation already has that type', () => {
    const tools = renderTools(annotation)
    tools.choose('background')
    expect(tools.onChangeAnnotationType).not.toHaveBeenCalled()
  })

  it('waits for a color when the words are not annotated yet', () => {
    const tools = renderTools(null)
    tools.choose('circle')
    expect(tools.activeType()).toBe('circle')
    expect(tools.onChangeAnnotationType).not.toHaveBeenCalled()
    expect(tools.onApplyAnnotation).not.toHaveBeenCalled()
  })
})
