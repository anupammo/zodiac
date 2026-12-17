// Heavy astronomy jobs, run inside the sky Web Worker (see ./sky.worker.js) or,
// where workers are unavailable, on the main thread through ./run.js.
// Inputs and outputs are plain data: structured clone keeps Date objects.
import { retrogrades, eclipses } from '@/lib/astro'
import { cosmicProfile, dayGuide, weekGuide, monthGuide, moodInsights } from '@/lib/cosmic'

export const jobs = {
  /** Retrograde stations + eclipses for the next `days` days, and planets retrograde now. */
  sky({ from, days, place }) {
    const start = new Date(from)
    const r = retrogrades(start, days)
    const events = [...r.events, ...eclipses(start, days, place)].sort((a, b) => a.date - b.date)
    return { now: Object.keys(r.now).filter((k) => r.now[k]), events }
  },
  eclipses({ from, days, place }) {
    return eclipses(new Date(from), days, place)
  },
  /** A member's profile and day guide; with `monday` and `month`, also the week and month guides. */
  cosmic({ member, key, where, monday, month }) {
    const profile = cosmicProfile(member)
    if (!profile) return { profile: null }
    const out = { profile, day: dayGuide(profile, member, key, where) }
    if (monday) out.week = weekGuide(profile, member, monday, where)
    if (month) out.month = monthGuide(profile, member, month, where)
    return out
  },
  /** Profiles and day guides for several members: [{ id, member, key, where }] → { id: { profile, day } }. */
  profiles({ items }) {
    const out = {}
    for (const { id, member, key, where } of items) {
      const profile = member.dob ? cosmicProfile(member) : null
      if (profile) out[id] = { profile, day: dayGuide(profile, member, key, where) }
    }
    return out
  },
  mood({ profile, logs, tz }) {
    return moodInsights(profile, logs, tz)
  },
}
