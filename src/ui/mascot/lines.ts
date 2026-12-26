import type { BaseLang } from '../../content/types.ts'
import type { BuddyId, Mood } from './Mascot.tsx'

// The friends joke about themselves, tea and study. They never mock a mistake or an accent.
export const MOOD_LINES: Record<BaseLang, Record<Mood, string[]>> = {
  en: {
    happy: ['Tea first, verbs next!', 'Say it loud. I like a big voice!', 'One line a day beats a hundred on Sunday.'],
    cheer: ['Look at you, talking already!', 'That deserves a biscuit. I will eat it for you.', 'Stamp! Your passport is getting heavy.'],
    think: ['Hmm, this one is slippery. Once more?', 'Everyone needs a second try.', 'Listen again, slowly. No hurry.'],
    sulk: ['You skipped a day. I talked to the mirror.', 'I saved your seat. It got cold.', 'Where were you? My tea is now iced tea.'],
    sleep: ['Good work today. Nap time.', 'All done. Wake me tomorrow.', 'Zzz… kya… zzz…'],
  },
  ta: {
    happy: ['முதலில் டீ, பிறகு வினைச்சொல்!', 'சத்தமாகச் சொல்லுங்கள். எனக்குப் பெரிய குரல் பிடிக்கும்!', 'ஞாயிறு அன்று நூறை விட, தினம் ஒரு வரி நல்லது.'],
    cheer: ['அடடா, பேசவே ஆரம்பித்துவிட்டீர்கள்!', 'இதற்கு ஒரு பிஸ்கட் உண்டு. உங்களுக்காக நானே சாப்பிடுகிறேன்.', 'முத்திரை! உங்கள் passport கனமாகிறது.'],
    think: ['ம்ம், இது கொஞ்சம் வழுக்குகிறது. இன்னொரு முறை?', 'எல்லோருக்கும் இரண்டாவது முயற்சி தேவைதான்.', 'மீண்டும் மெதுவாகக் கேளுங்கள். அவசரமில்லை.'],
    sulk: ['ஒரு நாள் வரவில்லை. நான் கண்ணாடியோடு பேசிக்கொண்டிருந்தேன்.', 'உங்கள் இடத்தை வைத்திருந்தேன். அது ஆறிப்போனது.', 'எங்கே போனீர்கள்? என் டீ ஐஸ் டீ ஆகிவிட்டது.'],
    sleep: ['இன்று நன்றாகச் செய்தீர்கள். இனி ஒரு தூக்கம்.', 'எல்லாம் முடிந்தது. நாளை எழுப்புங்கள்.', 'Zzz… க்யா… zzz…'],
  },
}

/** What each friend says about itself. */
export const MASCOT_HELLO: Record<BuddyId, Record<BaseLang, string>> = {
  ghost: { en: 'Boo! Did I scare a new word into you?', ta: 'பூ! பயமுறுத்தி ஒரு புதுச் சொல்லை உள்ளே அனுப்பினேனா?' },
  genie: { en: 'Three wishes? I have only one: speak today.', ta: 'மூன்று வரங்களா? எனக்கு ஒரே ஆசை: இன்று பேசுங்கள்.' },
  bat: { en: 'I sleep upside down and still remember my verbs.', ta: 'தலைகீழாகத் தூங்கினாலும் சொற்களை மறக்கமாட்டேன்.' },
  flyer: { en: 'Fast as lightning? Say it slowly first.', ta: 'மின்னல் வேகமா? முதலில் மெதுவாகச் சொல்லுங்கள்.' },
  ant: { en: 'Small steps. I carry big words one at a time.', ta: 'சின்னச் சின்ன அடிகள். பெரிய சொற்களையும் ஒவ்வொன்றாகத் தூக்குவேன்.' },
  robot: { en: 'Beep. No AI inside me. Just a loyal friend.', ta: 'பீப். எனக்குள் AI இல்லை. உண்மையான நண்பன் மட்டுமே.' },
  dragon: { en: 'Warm up your voice. I will warm up the room.', ta: 'நீங்கள் குரலைச் சூடாக்குங்கள். அறையை நான் சூடாக்குகிறேன்.' },
  nova: { en: 'Ready when you are. Tap me and say hello.', ta: 'நான் தயார். என்னைத் தொடுங்கள், வணக்கம் சொல்லுங்கள்.' },
  parrot: { en: 'I am a parrot. Repeating things is my whole career.', ta: 'நான் கிளி. சொன்னதையே சொல்வதுதான் என் வேலை.' },
}

export function mascotLine(id: BuddyId, mood: Mood, base: BaseLang, random: () => number): string {
  const lines = mood === 'happy' ? [...MOOD_LINES[base].happy, MASCOT_HELLO[id][base]] : MOOD_LINES[base][mood]
  return lines[Math.min(lines.length - 1, Math.floor(random() * lines.length))]
}
