import type { BaseLang } from '../../content/types.ts'
import type { Mood } from './Kili.tsx'

// Kili jokes about itself, tea and parrots. It never mocks a mistake or an accent.
export const KILI_LINES: Record<BaseLang, Record<Mood, string[]>> = {
  en: {
    happy: ['Tea first, verbs next!', 'I am a parrot. Repeating things is my whole career.', 'Say it loud. My ears are small!'],
    cheer: ['Look at you, talking already!', 'That deserves a biscuit. I will eat it for you.', 'Stamp! Your passport is getting heavy.'],
    think: ['Hmm, this one is slippery. Once more?', 'Even parrots need a second try.', 'Listen again, slowly. No hurry.'],
    sulk: ['You skipped a day. I talked to the mirror.', 'I saved your seat. It got cold.', 'Where were you? My tea is now iced tea.'],
    sleep: ['Good work today. Parrot nap time.', 'All done. Wake me tomorrow.', 'Zzz… kya… zzz…'],
  },
  ta: {
    happy: ['முதலில் டீ, பிறகு வினைச்சொல்!', 'நான் கிளி. சொன்னதையே சொல்வதுதான் என் வேலை.', 'சத்தமாகச் சொல்லுங்கள். என் காது சின்னது!'],
    cheer: ['அடடா, பேசவே ஆரம்பித்துவிட்டீர்கள்!', 'இதற்கு ஒரு பிஸ்கட் உண்டு. உங்களுக்காக நானே சாப்பிடுகிறேன்.', 'முத்திரை! உங்கள் passport கனமாகிறது.'],
    think: ['ம்ம், இது கொஞ்சம் வழுக்குகிறது. இன்னொரு முறை?', 'கிளிக்கும் இரண்டாவது முயற்சி தேவைதான்.', 'மீண்டும் மெதுவாகக் கேளுங்கள். அவசரமில்லை.'],
    sulk: ['ஒரு நாள் வரவில்லை. நான் கண்ணாடியோடு பேசிக்கொண்டிருந்தேன்.', 'உங்கள் இடத்தை வைத்திருந்தேன். அது ஆறிப்போனது.', 'எங்கே போனீர்கள்? என் டீ ஐஸ் டீ ஆகிவிட்டது.'],
    sleep: ['இன்று நன்றாகச் செய்தீர்கள். கிளிக்குத் தூக்கம்.', 'எல்லாம் முடிந்தது. நாளை எழுப்புங்கள்.', 'Zzz… க்யா… zzz…'],
  },
}

export function kiliLine(mood: Mood, base: BaseLang, random: () => number): string {
  const lines = KILI_LINES[base][mood]
  return lines[Math.min(lines.length - 1, Math.floor(random() * lines.length))]
}
