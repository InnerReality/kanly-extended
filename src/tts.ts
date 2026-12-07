import { Capacitor } from '@capacitor/core'
import { TextToSpeech } from '@capacitor-community/text-to-speech'

/** Installed as an Android or iOS app: the phone's own speech engine reads aloud (an app's web view has no speechSynthesis). */
export const NATIVE = Capacitor.isNativePlatform()
export function nativeSay(text: string, lang: string, rate: number) {
  TextToSpeech.stop().catch(() => {}).finally(() => TextToSpeech.speak({ text, lang, rate, category: 'playback' }).catch(() => {}))
}
