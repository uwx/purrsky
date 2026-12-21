import {useCallback} from 'react'
import {View, type ViewStyle} from 'react-native'
import {Slider as RNSlider} from '@miblanchard/react-native-slider'

import {useTheme, web} from '#/alf'

interface SliderProps {
  value: number
  onValueChange: (value: number) => void
  onSlidingComplete?: (value: number) => void
  minimumValue?: number
  maximumValue?: number
  step?: number
  trackMarks?: number[]
  renderTrackMarkComponent?: (index: number) => React.ReactNode
  trackStyle?: ViewStyle
  minimumTrackStyle?: ViewStyle
  thumbStyle?: ViewStyle
  thumbTouchSize?: {width: number; height: number}
  debounceFull?: boolean
}

export function Slider({
  value,
  onValueChange,
  onSlidingComplete,
  minimumValue = 0,
  maximumValue = 1,
  step = 1,
  trackMarks,
  renderTrackMarkComponent,
  trackStyle,
  minimumTrackStyle,
  thumbStyle,
  thumbTouchSize = {width: 40, height: 40},
  debounceFull,
}: SliderProps) {
  const t = useTheme()

  /*
   * Do not feed a locally-tracked value back in as the controlled `value`
   * during a drag. The underlying slider already tracks the gesture in its
   * own animated state; echoing every move back through React re-renders
   * the slider several times per pointermove (new value array, new style
   * objects, state sync in componentDidUpdate), which makes web drags lag,
   * stick, and occasionally snap back. The parent value only changes on
   * commit (debounceFull) or on external updates, both of which still sync
   * through normally.
   */
  const handleValueChange = useCallback(
    (values: number[]) => {
      if (!debounceFull) {
        onValueChange(values[0])
      }
    },
    [debounceFull, onValueChange],
  )
  const handleSlidingComplete = useCallback(
    (values: number[]) => {
      if (debounceFull) {
        onValueChange(values[0])
      }
      onSlidingComplete?.(values[0])
    },
    [debounceFull, onValueChange],
  )

  return (
    // Stop the surrounding scroll view from stealing touch drags that start
    // on the slider. Horizontal mouse drags are unaffected.
    <View style={web({touchAction: 'none'})}>
      <RNSlider
        value={[value]}
        onValueChange={handleValueChange}
        onSlidingComplete={handleSlidingComplete}
        // Explicit: the library defaults to true today, but track presses
        // jumping the thumb to the pointer is the web behavior we rely on.
        trackClickable
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        trackMarks={trackMarks}
        renderTrackMarkComponent={renderTrackMarkComponent}
        trackStyle={{
          height: 4,
          borderRadius: 2,
          backgroundColor: t.atoms.bg_contrast_50.backgroundColor,
          ...trackStyle,
        }}
        minimumTrackStyle={{
          height: 4,
          borderRadius: 2,
          backgroundColor: t.palette.primary_500,
          ...minimumTrackStyle,
        }}
        thumbStyle={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: t.atoms.border_contrast_low.borderColor,
          backgroundColor: t.atoms.bg.backgroundColor,
          shadowColor: '#000',
          shadowOffset: {width: 0, height: 2},
          shadowOpacity: 0.15,
          shadowRadius: 4,
          elevation: 3,
          ...thumbStyle,
        }}
        thumbTouchSize={thumbTouchSize}
      />
    </View>
  )
}
