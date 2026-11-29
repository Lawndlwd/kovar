// Studio data for tests: a whole piece, channel, stage or studio, with only what a test cares about set.
import type { Channel, PieceSummary, Stage, StudioData } from '../types/studio'

export const pieceOf = (o: Partial<PieceSummary> = {}): PieceSummary => ({
  id: 'p',
  key: 'BIX-1',
  title: 'A piece',
  seriesId: 's',
  format: 'video',
  channelId: 'en',
  stageId: 'idea',
  number: null,
  numberLabel: null,
  approval: 'none',
  posts: [],
  postAt: null,
  sprintId: null,
  dropped: false,
  cover: null,
  views: null,
  follows: null,
  createdAt: 0,
  updatedAt: 0,
  ...o,
})

export const channelOf = (o: Partial<Channel> = {}): Channel => ({
  id: 'en',
  name: 'English',
  dir: 'ltr',
  counter: null,
  perDayMin: null,
  perDayMax: null,
  platforms: ['youtube'],
  nextNumber: 1,
  about: '',
  audience: '',
  language: 'en',
  voice: '',
  pillars: [],
  ...o,
})

export const stageOf = (o: Partial<Stage> = {}): Stage => ({
  id: 'idea',
  name: 'Idea',
  kind: 'idea',
  review: false,
  backTo: null,
  numbers: false,
  doneBy: '',
  position: 0,
  ...o,
})

export const studioOf = (o: Partial<StudioData> = {}): StudioData => ({
  studio: { id: 'prod', name: 'Production' },
  channels: [channelOf()],
  series: [],
  stages: [stageOf()],
  members: [],
  agents: [],
  me: { userId: 'u', role: 'owner', channels: [] },
  ...o,
})
