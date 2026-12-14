import { parse } from 'wellknown'
import type { GeoJSONPosition } from 'wellknown'
import type { Issue, RuleContext } from '../types.ts'
import { errorFor } from './issue.ts'

// England's approximate bounding box, as given in the brief.
const england = { west: -6.5, east: 2.0, south: 49.8, north: 55.9 }

function isInEngland ([longitude, latitude]: GeoJSONPosition): boolean {
  return longitude >= england.west && longitude <= england.east &&
    latitude >= england.south && latitude <= england.north
}

function isClosedRing (ring: GeoJSONPosition[]): boolean {
  const first = ring[0]
  const last = ring.at(-1)
  if (ring.length < 4 || first === undefined || last === undefined) return false

  return first[0] === last[0] && first[1] === last[1]
}

function outOfBoundsMessage (field: string, points: GeoJSONPosition[]): string {
  const message = `${field} must be inside England.`
  // WKT puts longitude first. Putting latitude first is a common mistake, so say so when it fits.
  const fitsWhenSwapped = points.every(([x, y]) => isInEngland([y, x]))

  return fitsWhenSwapped ? `${message} Check that longitude comes before latitude in each point.` : message
}

export function geometry (value: string, context: RuleContext): Issue | undefined {
  const { field } = context
  const parsed = parse(value)

  if (parsed === null) {
    return errorFor(context, 'invalid WKT', `${field} must be in WKT format, for example POLYGON((-1.10 52.60, -1.09 52.60, -1.09 52.61, -1.10 52.60)).`)
  }
  if (parsed.type !== 'Polygon' && parsed.type !== 'MultiPolygon') {
    return errorFor(context, 'unexpected geom type', `${field} must be a POLYGON or MULTIPOLYGON, not a ${parsed.type.toUpperCase()}.`)
  }

  // The parser accepts rings that are not valid, such as one with 3 points, so the structure is checked here.
  const rings = parsed.type === 'Polygon' ? parsed.coordinates : parsed.coordinates.flat()
  if (rings.length === 0 || !rings.every(isClosedRing)) {
    return errorFor(context, 'invalid geometry', `Each ring in ${field} must have at least 4 points, and the last point must be the same as the first.`)
  }

  const points = rings.flat()
  if (points.every(isInEngland)) return undefined

  return errorFor(context, 'WGS84 out of bounds of England', outOfBoundsMessage(field, points))
}
