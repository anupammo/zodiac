'use client'
import { useEffect, useState } from 'react'
import { cityById, cityIdFor, guessCityId } from '@/lib/astro/places'
import * as C from '@/lib/cosmic/data'
import { runAstro } from '@/lib/astro/run'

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
 * Profile + today's guidance for a member. The astronomy (~110 kB, thousands of
 * position look-ups) runs in a Web Worker, so the checklist shows and responds at once.
 * `scope`: 'day' (default) or 'all' (also week and month guides).
 * `C` is the light data module (signs, colours, harmony) for the UI.
 */
export function useCosmic(member, scope = 'day') {
  const [data, setData] = useState(null)
  const where = member ? placeFor(member) : null
  useEffect(() => {
    if (!member?.dob) { setData(null); return }
    let live = true
    const key = keyIn(where.tz)
    const args = { member: plain(member), key, where }
    if (scope === 'all') Object.assign(args, { monday: mondayOf(key), month: key.slice(0, 7) })
    runAstro('cosmic', args).then((r) => {
      if (live) setData(r.profile ? { ...r, where, key, C } : { profile: null })
    }).catch(() => live && setData({ profile: null }))
    return () => { live = false }
  }, [member?.id, member?.dob, member?.birthTime, member?.birthCity, member?.system, member?.country, member?.state, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  return data
}

// Only the fields the cosmic engine reads, as plain data for the worker.
const plain = (m) => JSON.parse(JSON.stringify(m))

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
    const places = {}
    const items = members.filter((m) => m.dob).map((m) => {
      const where = (places[m.id] = placeFor(m))
      return { id: m.id, member: plain(m), key: keyIn(where.tz), where }
    })
    runAstro('profiles', { items }).then((r) => {
      if (!live) return
      const out = {}
      for (const it of items) if (r[it.id]) out[it.id] = { ...r[it.id], where: it.where, key: it.key, C }
      setData(out)
    }).catch(() => live && setData({}))
    return () => { live = false }
  }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps
  return data
}
