import { describe, expect, it } from 'vitest'
import { geometry } from './geometry.ts'

const context = { rowNumber: 4, field: 'geometry', row: {} }

describe('geometry', () => {
  it.each([
    ['a polygon', 'POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.61,-1.10 52.60))'],
    ['a triangle, the smallest closed ring', 'POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.60))'],
    ['a polygon with a hole', 'POLYGON((-1.2 52.5,-1.0 52.5,-1.0 52.7,-1.2 52.5),(-1.1 52.55,-1.05 52.55,-1.05 52.6,-1.1 52.55))'],
    ['a multipolygon', 'MULTIPOLYGON(((-1.20 52.60,-1.19 52.60,-1.19 52.61,-1.20 52.61,-1.20 52.60)))'],
    ['a polygon on the edge of the bounding box', 'POLYGON((-6.5 49.8,2.0 49.8,2.0 55.9,-6.5 55.9,-6.5 49.8))'],
  ])('accepts %s', (_description, value) => {
    expect(geometry(value, context)).toBeUndefined()
  })

  it.each([
    ['text that is not WKT', 'somewhere near the church'],
    ['a polygon with a missing bracket', 'POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.60'],
    ['coordinates that are not numbers', 'POLYGON((a b,c d,e f,a b))'],
  ])('reports %s as invalid WKT', (_description, value) => {
    expect(geometry(value, context)).toEqual({
      rowNumber: 4,
      field: 'geometry',
      issueType: 'invalid WKT',
      severity: 'error',
      message: 'geometry must be in WKT format, for example POLYGON((-1.10 52.60, -1.09 52.60, -1.09 52.61, -1.10 52.60)).',
    })
  })

  it.each([
    ['POINT', 'POINT(-1.10 52.60)'],
    ['LINESTRING', 'LINESTRING(-1.10 52.60,-1.09 52.61)'],
  ])('reports a %s as an unexpected geometry type', (type, value) => {
    expect(geometry(value, context)).toMatchObject({
      issueType: 'unexpected geom type',
      severity: 'error',
      message: `geometry must be a POLYGON or MULTIPOLYGON, not a ${type}.`,
    })
  })

  it.each([
    ['a ring with 3 points', 'POLYGON((-1.10 52.60,-1.09 52.60,-1.10 52.60))'],
    ['a ring that does not end where it starts', 'POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.61))'],
    ['a polygon with no rings', 'POLYGON EMPTY'],
    ['a multipolygon where one polygon has an open ring', 'MULTIPOLYGON(((-1.2 52.6,-1.1 52.6,-1.1 52.7,-1.2 52.6)),((-1.0 52.6,-0.9 52.6,-0.9 52.7,-1.0 52.7)))'],
  ])('reports %s as invalid geometry', (_description, value) => {
    expect(geometry(value, context)).toMatchObject({
      issueType: 'invalid geometry',
      severity: 'error',
      message: 'Each ring in geometry must have at least 4 points, and the last point must be the same as the first.',
    })
  })

  it.each([
    ['west of', 'POLYGON((-6.6 52.6,-6.4 52.6,-6.4 52.7,-6.6 52.6))'],
    ['east of', 'POLYGON((1.9 52.6,2.1 52.6,1.9 52.7,1.9 52.6))'],
    ['south of', 'POLYGON((-1.1 49.7,-1.0 49.9,-1.1 49.9,-1.1 49.7))'],
    ['north of', 'POLYGON((-1.1 55.8,-1.0 55.8,-1.0 56.0,-1.1 55.8))'],
  ])('reports a polygon with a point %s England as out of bounds', (_description, value) => {
    expect(geometry(value, context)).toMatchObject({
      issueType: 'WGS84 out of bounds of England',
      severity: 'error',
      message: 'geometry must be inside England.',
    })
  })

  it('adds a hint when the points would be inside England with longitude and latitude swapped', () => {
    const swapped = 'POLYGON((52.60 -1.10,52.60 -1.09,52.61 -1.09,52.61 -1.10,52.60 -1.10))'

    expect(geometry(swapped, context)).toMatchObject({
      issueType: 'WGS84 out of bounds of England',
      message: 'geometry must be inside England. Check that longitude comes before latitude in each point.',
    })
  })
})
