import type { Match } from '../../types'

export const mockMatches: Match[] = [
  {
    id: 'match-bea',
    peerId: 'user-bea',
    swapType: 'two_way',
    score: 96,
    teachesYou: ['skill-spanish'],
    learnsFromYou: ['skill-python'],
  },
  {
    id: 'match-cole',
    peerId: 'user-cole',
    swapType: 'two_way',
    score: 91,
    teachesYou: ['skill-ui-design'],
    learnsFromYou: ['skill-react'],
  },
  {
    id: 'match-dina',
    peerId: 'user-dina',
    swapType: 'two_way',
    score: 84,
    teachesYou: ['skill-speaking'],
    learnsFromYou: ['skill-python'],
  },
  {
    id: 'match-faye',
    peerId: 'user-faye',
    swapType: 'one_way',
    score: 88,
    teachesYou: ['skill-ui-design'],
    learnsFromYou: [],
  },
  {
    id: 'match-evan',
    peerId: 'user-evan',
    swapType: 'one_way',
    score: 79,
    teachesYou: ['skill-french'],
    learnsFromYou: [],
  },
  {
    id: 'match-gus',
    peerId: 'user-gus',
    swapType: 'one_way',
    score: 72,
    teachesYou: ['skill-speaking'],
    learnsFromYou: [],
  },
]
