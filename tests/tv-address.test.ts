import { describe, expect, test } from 'bun:test'
import { candidateUrls, shortServer } from '../tv/src/address'

describe('candidateUrls', () => {
  test('a domain is tried over HTTPS, then HTTP', () => {
    expect(candidateUrls('quefy.snoozyman.eu')).toEqual([
      'https://quefy.snoozyman.eu',
      'http://quefy.snoozyman.eu'
    ])
  })

  test('an IP address or a port means plain HTTP', () => {
    expect(candidateUrls('192.168.1.7:3000')).toEqual([
      'http://192.168.1.7:3000'
    ])
    expect(candidateUrls('192.168.1.7')).toEqual(['http://192.168.1.7'])
    expect(candidateUrls('nas.lan:3000')).toEqual(['http://nas.lan:3000'])
    expect(candidateUrls('unraid')).toEqual(['http://unraid'])
  })

  test('a given scheme is kept, and paths are dropped', () => {
    expect(candidateUrls('https://quefy.snoozyman.eu/app/room')).toEqual([
      'https://quefy.snoozyman.eu'
    ])
    expect(candidateUrls(' HTTP://192.168.1.7:3000/ ')).toEqual([
      'http://192.168.1.7:3000'
    ])
  })

  test('rejects empty input and other schemes', () => {
    expect(candidateUrls('')).toEqual([])
    expect(candidateUrls('   ')).toEqual([])
    expect(candidateUrls('ftp://example.com')).toEqual([])
  })
})

test('shortServer drops the scheme', () => {
  expect(shortServer('http://192.168.1.7:3000')).toBe('192.168.1.7:3000')
  expect(shortServer('https://quefy.snoozyman.eu')).toBe('quefy.snoozyman.eu')
})
