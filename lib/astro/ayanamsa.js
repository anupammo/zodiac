// The mean Lahiri (Chitrapaksha) ayanamsa, as the Swiss Ephemeris computes it (SE_SIDM_LAHIRI
// with SEFLG_NONUT): its value at J2000 (23°51′25.5″ against the mean equinox) plus the IAU
// 2006 general precession in longitude since then. Matches the Swiss Ephemeris to under
// 0.001″ from 1800 to 2200. Dependency-free and tiny, so client code (the hero wheel, the
// birth-date finder) shares it with lib/astro, which adds the nutation for the true ayanamsa.
//
// Sidereal = tropical − ayanamsa, with both against the same equinox: true equinox of date
// with the true ayanamsa (lib/astro), or mean equinox of date with this mean one (the
// low-precision Sun and Moon series of the client). The nutation cancels either way.

export const AYANAMSA_J2000 = 23.85709235

/** Mean Lahiri ayanamsa in degrees, for T in Julian centuries (TT) since J2000. */
export function meanAyanamsaT(T) {
  return AYANAMSA_J2000 + ((((-0.000023857 * T + 0.00007964) * T + 1.1054348) * T + 5028.796195) * T) / 3600
}

/**
 * Mean Lahiri ayanamsa in degrees at a UTC instant in ms. Takes UT for TT: the ΔT of about a
 * minute moves it by 0.0001″.
 */
export const meanAyanamsaAt = (ms) => meanAyanamsaT((ms - 946728000000) / 3155760000000)
