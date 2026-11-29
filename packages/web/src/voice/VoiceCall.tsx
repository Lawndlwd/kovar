import { IconButton } from '../components/IconButton'
import { t } from '../i18n/t'
import { IconMic } from '../icons'
import { useVoice } from './VoiceProvider'

/** The top bar's mic: starts or ends the shared call (⌘⇧. too). */
export function VoiceCall() {
  const call = useVoice()
  return (
    <IconButton
      label={call.active ? t('voice.voiceCall.hangUp') : t('voice.voiceCall.talkToKovar')}
      aria-pressed={call.active}
      className={call.active ? 'voice-on' : ''}
      onClick={call.toggle}
    >
      <IconMic />
    </IconButton>
  )
}
