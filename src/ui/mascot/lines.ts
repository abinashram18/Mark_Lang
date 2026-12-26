import type { BaseLang } from '../../content/types.ts'
import type { MascotId } from './Mascot.tsx'

/** What each friend says about itself. */
export const MASCOT_HELLO: Record<MascotId, Record<BaseLang, string>> = {
  ghost: { en: 'Boo! Did I scare a new word into you?', ta: 'பூ! பயமுறுத்தி ஒரு புதுச் சொல்லை உள்ளே அனுப்பினேனா?' },
  genie: { en: 'Three wishes? I have only one: speak today.', ta: 'மூன்று வரங்களா? எனக்கு ஒரே ஆசை: இன்று பேசுங்கள்.' },
  bat: { en: 'I sleep upside down and still remember my verbs.', ta: 'தலைகீழாகத் தூங்கினாலும் சொற்களை மறக்கமாட்டேன்.' },
  flyer: { en: 'Fast as lightning? Say it slowly first.', ta: 'மின்னல் வேகமா? முதலில் மெதுவாகச் சொல்லுங்கள்.' },
  ant: { en: 'Small steps. I carry big words one at a time.', ta: 'சின்னச் சின்ன அடிகள். பெரிய சொற்களையும் ஒவ்வொன்றாகத் தூக்குவேன்.' },
  robot: { en: 'Beep. No AI inside me. Just a loyal friend.', ta: 'பீப். எனக்குள் AI இல்லை. உண்மையான நண்பன் மட்டுமே.' },
  dragon: { en: 'Warm up your voice. I will warm up the room.', ta: 'நீங்கள் குரலைச் சூடாக்குங்கள். அறையை நான் சூடாக்குகிறேன்.' },
  parrot: { en: 'I am a parrot. Repeating things is my whole career.', ta: 'நான் கிளி. சொன்னதையே சொல்வதுதான் என் வேலை.' },
}
