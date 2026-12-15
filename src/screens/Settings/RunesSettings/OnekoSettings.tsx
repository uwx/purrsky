import {useState} from 'react'
import {Pressable, View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {type NativeStackScreenProps} from '@react-navigation/native-stack'

import {type CommonNavigatorParams} from '#/lib/routes/types'
import {useOneko, useSetOneko} from '#/state/preferences/oneko'
import * as SettingsList from '#/screens/Settings/components/SettingsList'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {AutosizedTextarea} from '#/components/forms/AutosizedTextarea'
import {Slider} from '#/components/forms/Slider'
import * as TextField from '#/components/forms/TextField'
import * as Toggle from '#/components/forms/Toggle'
import {Pet_Stroke as PetIcon} from '#/components/icons/Pet'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {DEFAULT_ONEKO_PREFS, ONEKO_SKINS} from '#/features/oneko/config'
import {RunesScreenLayout} from './components/RunesScreenLayout'

type Props = NativeStackScreenProps<CommonNavigatorParams, 'RunesOnekoSettings'>

export function RunesOnekoSettingsScreen({}: Props) {
  const {t: l} = useLingui()
  const t = useTheme()
  const prefs = useOneko()
  const setPrefs = useSetOneko()

  // Text drafts commit on blur so sliding/typing does not persist (and
  // re-resolve) on every keystroke.
  const [spriteDraft, setSpriteDraft] = useState(prefs.spriteSrc)
  const [bubbleDraft, setBubbleDraft] = useState(prefs.bubbleText)

  if (!IS_WEB) {
    return (
      <RunesScreenLayout titleText={l`Oneko cat`}>
        <SettingsList.Group>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            <Trans>
              The oneko cat chases your cursor, so it is only available on the
              web.
            </Trans>
          </Text>
        </SettingsList.Group>
      </RunesScreenLayout>
    )
  }

  const resetCat = () => {
    setPrefs({...DEFAULT_ONEKO_PREFS})
    setSpriteDraft(DEFAULT_ONEKO_PREFS.spriteSrc)
    setBubbleDraft(DEFAULT_ONEKO_PREFS.bubbleText)
  }

  return (
    <RunesScreenLayout titleText={l`Oneko cat`}>
      <SettingsList.Group contentContainerStyle={[a.gap_sm]}>
        <SettingsList.ItemIcon icon={PetIcon} />
        <SettingsList.ItemText>
          <Trans>Oneko cat</Trans>
        </SettingsList.ItemText>
        <Text
          style={[
            a.text_sm,
            a.leading_snug,
            t.atoms.text_contrast_medium,
            a.w_full,
          ]}>
          <Trans>
            A tiny pixel cat that chases your cursor around the web app. Pick
            its coat, size and speed, teach it your own thoughts, or turn on
            treats, tossing and a laser-pointer cursor.
          </Trans>
        </Text>
        <Toggle.Item
          name="oneko_enabled"
          label={l`Show the cat`}
          value={prefs.enabled}
          onChange={value => setPrefs({enabled: value})}
          style={[a.w_full]}>
          <Toggle.LabelText style={[a.flex_1]}>
            <Trans>Show the cat</Trans>
          </Toggle.LabelText>
          <Toggle.Platform />
        </Toggle.Item>
      </SettingsList.Group>

      {prefs.enabled && (
        <>
          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_md]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Coat</Trans>
            </Text>
            <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
              {ONEKO_SKINS.map(skin => {
                const selected =
                  !prefs.spriteSrc.trim() && prefs.skin === skin.id
                return (
                  <Pressable
                    key={skin.id}
                    accessibilityRole="button"
                    accessibilityState={{selected}}
                    accessibilityLabel={skin.name}
                    accessibilityHint={l`Selects this coat`}
                    onPress={() => setPrefs({skin: skin.id, spriteSrc: ''})}
                    style={[
                      a.rounded_full,
                      a.border,
                      a.px_md,
                      a.py_xs,
                      {
                        borderColor: selected
                          ? t.palette.primary_500
                          : t.atoms.border_contrast_low.borderColor,
                      },
                    ]}>
                    <Text
                      style={[
                        a.text_sm,
                        t.atoms.text,
                        selected && a.font_bold,
                      ]}>
                      {skin.name}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            <View style={[a.w_full, a.gap_xs]}>
              <TextField.LabelText>
                <Trans>Custom sprite URL</Trans>
              </TextField.LabelText>
              <TextField.Root>
                <TextField.Input
                  label={l`Custom sprite URL`}
                  placeholder="https://example.com/cat.png"
                  value={spriteDraft}
                  onChangeText={setSpriteDraft}
                  onBlur={() => setPrefs({spriteSrc: spriteDraft.trim()})}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="url"
                  keyboardType="url"
                />
              </TextField.Root>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                <Trans>
                  A 256×128 sprite sheet (8×4 frames of 32×32) hosted at this
                  URL replaces the coat above. Leave empty to use a built-in
                  coat.
                </Trans>
              </Text>
            </View>
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_md]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Appearance</Trans>
            </Text>
            <SliderRow
              label={l`Size`}
              valueLabel={`${prefs.scale}×`}
              value={prefs.scale}
              minimumValue={0.5}
              maximumValue={3}
              step={0.25}
              onChange={scale => setPrefs({scale})}
            />
            <SliderRow
              label={l`Speed`}
              valueLabel={`${Math.round(prefs.speed)}`}
              value={prefs.speed}
              minimumValue={1}
              maximumValue={30}
              step={1}
              onChange={speed => setPrefs({speed})}
            />
            <SliderRow
              label={l`Hue`}
              valueLabel={`${Math.round(prefs.hueRotate)}°`}
              value={prefs.hueRotate}
              minimumValue={0}
              maximumValue={360}
              step={15}
              onChange={hueRotate => setPrefs({hueRotate})}
            />
            <SliderRow
              label={l`Opacity`}
              valueLabel={`${Math.round(prefs.opacity * 100)}%`}
              value={prefs.opacity}
              minimumValue={0.1}
              maximumValue={1}
              step={0.1}
              onChange={opacity => setPrefs({opacity})}
            />
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_sm]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Behaviour</Trans>
            </Text>
            <ToggleRow
              name="oneko_follow_cursor"
              label={l`Follow the cursor`}
              value={prefs.followCursor}
              onChange={followCursor => setPrefs({followCursor})}
            />
            <ToggleRow
              name="oneko_sleep"
              label={l`Naps and grooming`}
              value={prefs.sleepEnabled}
              onChange={sleepEnabled => setPrefs({sleepEnabled})}
            />
            <SliderRow
              label={l`Zoomies`}
              valueLabel={`${Math.round(prefs.freerunChance * 100)}%`}
              value={prefs.freerunChance}
              minimumValue={0}
              maximumValue={0.5}
              step={0.01}
              onChange={freerunChance => setPrefs({freerunChance})}
            />
            <ToggleRow
              name="oneko_laser"
              label={l`Laser-pointer cursor`}
              value={prefs.laserPointer}
              onChange={laserPointer => setPrefs({laserPointer})}
            />
            <ToggleRow
              name="oneko_grabbable"
              label={l`Pick up and toss the cat`}
              value={prefs.grabbable}
              onChange={grabbable => setPrefs({grabbable})}
            />
            <ToggleRow
              name="oneko_treats"
              label={l`Double-click for treats`}
              value={prefs.treats}
              onChange={treats => setPrefs({treats})}
            />
            <ToggleRow
              name="oneko_seasonal"
              label={l`Seasonal hats`}
              value={prefs.seasonal}
              onChange={seasonal => setPrefs({seasonal})}
            />
          </View>
        </>
      )}

      {prefs.enabled && (
        <>
          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_sm]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Page reactions</Trans>
            </Text>
            <ToggleRow
              name="oneko_nap_typing"
              label={l`Nap while you type`}
              value={prefs.napWhileTyping}
              onChange={napWhileTyping => setPrefs({napWhileTyping})}
            />
            <ToggleRow
              name="oneko_follow_focus"
              label={l`Follow keyboard focus`}
              value={prefs.followFocus}
              onChange={followFocus => setPrefs({followFocus})}
            />
            <ToggleRow
              name="oneko_perch"
              label={l`Perch on hovered links and buttons`}
              value={prefs.perchOnHover}
              onChange={perchOnHover => setPrefs({perchOnHover})}
            />
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_sm]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Thoughts</Trans>
            </Text>
            <ToggleRow
              name="oneko_bubbles"
              label={l`Speech bubbles`}
              value={prefs.bubbleEnabled}
              onChange={bubbleEnabled => setPrefs({bubbleEnabled})}
            />
            {prefs.bubbleEnabled && (
              <>
                <SliderRow
                  label={l`Chattiness`}
                  valueLabel={`${Math.round(prefs.bubbleChance * 100)}%`}
                  value={prefs.bubbleChance}
                  minimumValue={0}
                  maximumValue={1}
                  step={0.05}
                  onChange={bubbleChance => setPrefs({bubbleChance})}
                />
                <AutosizedTextarea
                  label={l`Custom thoughts`}
                  placeholder={l`One thought per line. Leave empty for the built-in thoughts.`}
                  value={bubbleDraft}
                  onChangeText={setBubbleDraft}
                  onBlur={() => setPrefs({bubbleText: bubbleDraft})}
                  minRows={3}
                  maxRows={8}
                  autoCapitalize="sentences"
                />
              </>
            )}
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_sm]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Sound</Trans>
            </Text>
            <ToggleRow
              name="oneko_meow"
              label={l`Meows and purrs`}
              value={prefs.meow}
              onChange={meow => setPrefs({meow})}
            />
            {prefs.meow && (
              <SliderRow
                label={l`Volume`}
                valueLabel={`${Math.round(prefs.volume * 100)}%`}
                value={prefs.volume}
                minimumValue={0}
                maximumValue={1}
                step={0.05}
                onChange={volume => setPrefs({volume})}
              />
            )}
            <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
              <Trans>
                Sounds are loaded from oneko.dhrv.pw only when this is on.
              </Trans>
            </Text>
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md, a.gap_sm]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text]}>
              <Trans>Accessibility and moods</Trans>
            </Text>
            <ToggleRow
              name="oneko_pettable"
              label={l`“Pet the cat” keyboard button`}
              value={prefs.pettable}
              onChange={pettable => setPrefs({pettable})}
            />
            <ToggleRow
              name="oneko_time_of_day"
              label={l`Follow the clock`}
              value={prefs.timeOfDay}
              onChange={timeOfDay => setPrefs({timeOfDay})}
            />
            <ToggleRow
              name="oneko_affection"
              label={l`Remember pets and treats`}
              value={prefs.affection}
              onChange={affection => setPrefs({affection})}
            />
          </View>

          <SettingsList.Divider />
          <View style={[a.px_xl, a.py_md]}>
            <Button color="secondary" label={l`Reset cat`} onPress={resetCat}>
              <ButtonText>
                <Trans>Reset cat</Trans>
              </ButtonText>
            </Button>
          </View>
        </>
      )}
    </RunesScreenLayout>
  )
}

function ToggleRow({
  name,
  label,
  value,
  onChange,
}: {
  name: string
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <Toggle.Item
      name={name}
      label={label}
      value={value}
      onChange={onChange}
      style={[a.w_full]}>
      <Toggle.LabelText style={[a.flex_1]}>{label}</Toggle.LabelText>
      <Toggle.Platform />
    </Toggle.Item>
  )
}

function SliderRow({
  label,
  valueLabel,
  value,
  minimumValue,
  maximumValue,
  step,
  onChange,
}: {
  label: string
  valueLabel: string
  value: number
  minimumValue: number
  maximumValue: number
  step: number
  onChange: (value: number) => void
}) {
  const t = useTheme()
  return (
    <View style={[a.w_full, a.gap_xs]}>
      <View style={[a.flex_row, a.justify_between, a.align_center]}>
        <Text style={[a.text_sm, a.font_bold, t.atoms.text]}>{label}</Text>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {valueLabel}
        </Text>
      </View>
      <Slider
        value={value}
        onValueChange={onChange}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        debounceFull
      />
    </View>
  )
}
