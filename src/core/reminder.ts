import { localDate } from './progress.ts'

const two = (n: number) => String(n).padStart(2, '0')
const escape = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')

/** A calendar file with a daily alarm at `time` ("19:00"), in the phone's own time zone. */
export function buildReminderIcs(time: string, title: string, now: Date): string {
  const [hours, minutes] = time.split(':')
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mozhi//EN',
    'BEGIN:VEVENT',
    'UID:daily-reminder@mozhi',
    `DTSTAMP:${stamp}`,
    `DTSTART:${localDate(now).replace(/-/g, '')}T${two(Number(hours))}${two(Number(minutes))}00`,
    'DURATION:PT20M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escape(title)}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
