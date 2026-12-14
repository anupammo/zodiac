'use client'
import { useEffect, useState } from 'react'
import { cityById, cityIdFor, guessCityId } from '@/lib/astro/places'

/** The place used for a member's guidance: where they live, else a guess from the phone. */
export function placeFor(member) {
  return cityById(cityIdFor(member)) || cityById(guessCityId()) || cityById('delhi')
}

export const keyIn = (tz, offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000)
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
const mondayOf = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7))
  return dt.toISOString().slice(0, 10)
}

/**
 * Profile + today's guidance for a member. The astronomy code (~110 kB) is
 * loaded on demand and run after the first paint, so the checklist shows at once.
 * `scope`: 'day' (default) or 'all' (also week and month guides).
 */
export function useCosmic(member, scope = 'day') {
  const [data, setData] = useState(null)
  const where = member ? placeFor(member) : null
  useEffect(() => {
    if (!member?.dob) { setData(null); return }
    let live = true
    const id = setTimeout(() => {
      import('@/lib/cosmic').then((C) => {
        if (!live) return
        const profile = C.cosmicProfile(member)
        if (!profile) { setData({ profile: null }); return }
        const key = keyIn(where.tz)
        const day = C.dayGuide(profile, member, key, where)
        const out = { profile, day, where, key, C }
        if (scope === 'all') {
          out.week = C.weekGuide(profile, member, mondayOf(key), where)
          out.month = C.monthGuide(profile, member, key.slice(0, 7), where)
        }
        setData(out)
      })
    }, 30)
    return () => { live = false; clearTimeout(id) }
  }, [member?.id, member?.dob, member?.birthTime, member?.birthCity, member?.system, member?.country, member?.state, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  return data
}

/** A stable pick from a list for a given day (same answer all day, varies day to day). */
export function pickFor(list, seed) {
  if (!list?.length) return null
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return list[(h >>> 0) % list.length]
}

/** Profiles and today's guide for several members at once (Family page). Keyed by member id. */
export function useProfiles(members) {
  const [data, setData] = useState(null)
  const sig = members.map((m) => [m.id, m.dob, m.birthTime, m.birthCity, m.system, m.country, m.state].join('|')).join(';')
  useEffect(() => {
    let live = true
    const id = setTimeout(() => {
      import('@/lib/cosmic').then((C) => {
        if (!live) return
        const out = {}
        for (const m of members) {
          const profile = m.dob ? C.cosmicProfile(m) : null
          if (!profile) continue
          const where = placeFor(m)
          const key = keyIn(where.tz)
          out[m.id] = { profile, day: C.dayGuide(profile, m, key, where), where, key, C }
        }
        setData(out)
      })
    }, 30)
    return () => { live = false; clearTimeout(id) }
  }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps
  return data
}
