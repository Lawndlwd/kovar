import { t, language } from '../i18n/t'
import type { Member, PieceEvent, PieceSummary, Stage } from '../types/studio'
import { ago, MONTHS_SHORT } from './dates'
import { whenLabel } from './pieceCard'
import { nameOf } from './studio'
import { checkpointList } from './studioStats'

/** The status banner on a piece: how it feels (go: your move; bad: sent back; calm: in hand), its words, its buttons. */
export type PieceBanner = {
  tone: 'go' | 'bad' | 'calm'
  label: string
  text: string
  /** The main button: approve a review, or "I posted it". */
  primary: { label: string; action: 'approve' | 'posted' } | null
  /** "Send back…" (a review you can make). */
  back: boolean
  /** A quieter button. */
  extra: { label: string; action: 'numbers' | 'restore' } | null
}

type Input = {
  piece: PieceSummary
  stage: Stage | undefined
  stages: Stage[]
  events: PieceEvent[]
  members: Member[]
  me: string
  canReview: boolean
  canPost: boolean
  canMake: boolean
  now: Date
}

const upper = (s: string) => s.toLocaleUpperCase(language)

/** What a piece's banner says, from its stage and where its review stands. */
export function pieceBanner(i: Input): PieceBanner {
  const { piece, stage, canReview } = i
  const none = { primary: null, back: false, extra: null }
  if (piece.dropped)
    return {
      tone: 'bad',
      label: t('helpers.pieceStatus.dropped'),
      text: t('helpers.pieceStatus.itLeftTheBoard'),
      ...none,
      extra: i.canMake ? { label: t('helpers.pieceStatus.putItBack'), action: 'restore' } : null,
    }
  if (!stage)
    return {
      tone: 'calm',
      label: t('helpers.pieceStatus.noStage'),
      text: t('helpers.pieceStatus.itsStageIsGone'),
      ...none,
    }
  const name = upper(stage.name)
  const firstReview = i.stages.find((s) => s.review)?.id === stage.id
  const approve = {
    label: firstReview ? t('helpers.pieceStatus.approveName', { name }) : t('common.approve'),
    action: 'approve' as const,
  }
  if (stage.review && piece.approval === 'waiting')
    return canReview
      ? {
          tone: 'go',
          label: t('helpers.pieceStatus.nameReviewStep', { name }),
          text: t('helpers.pieceStatus.nameWaitsForYour', { name: stage.name }),
          primary: approve,
          back: true,
          extra: null,
        }
      : {
          tone: 'calm',
          label: t('helpers.pieceStatus.nameReviewStep', { name }),
          text: t('helpers.pieceStatus.itWaitsForA'),
          ...none,
        }
  if (stage.review && piece.approval === 'sent-back') {
    const last = i.events.findLast((e) => e.kind === 'sent-back')
    const who = last
      ? last.userId === i.me
        ? t('helpers.pieceStatus.you')
        : upper(nameOf(i.members, last.userId))
      : t('helpers.pieceStatus.aReviewer')
    const whose =
      last && last.userId !== i.me
        ? t('helpers.pieceStatus.theirNote', { name: nameOf(i.members, last.userId) })
        : t('helpers.pieceStatus.yourNote')
    return {
      tone: 'bad',
      label: last
        ? t('helpers.pieceStatus.sentBackByAgo', { name, who, ago: upper(ago(new Date(last.createdAt), i.now)) })
        : t('helpers.pieceStatus.sentBackBy', { name, who }),
      text: last?.text
        ? t('helpers.pieceStatus.waitingForNewVersionNote', { whose, note: last.text })
        : t('helpers.pieceStatus.waitingForNewVersion'),
      ...none,
    }
  }
  if (stage.review && piece.approval === 'new-version') {
    const last = i.events.findLast((e) => e.kind === 'sent-back')
    const who = last && last.userId !== i.me ? upper(nameOf(i.members, last.userId)) : t('helpers.pieceStatus.you')
    return {
      tone: canReview ? 'go' : 'calm',
      label: t('helpers.pieceStatus.nameNewVersionSince', { name, who }),
      text: canReview ? t('helpers.pieceStatus.seeWhatChangedThen') : t('helpers.pieceStatus.itWaitsForA'),
      primary: canReview ? approve : null,
      back: canReview,
      extra: null,
    }
  }
  switch (stage.kind) {
    case 'idea':
      return { tone: 'calm', label: name, text: t('helpers.pieceStatus.writeTheBriefThen'), ...none }
    case 'make':
      return { tone: 'calm', label: name, text: t('helpers.pieceStatus.beingMadeItComes'), ...none }
    case 'post':
      return {
        tone: 'go',
        label: piece.postAt
          ? t('helpers.pieceStatus.suggested', { name, when: whenLabel(piece.postAt, i.now) })
          : t('helpers.pieceStatus.noTimeSet', { name }),
        text: t('helpers.pieceStatus.approvedPostItOn'),
        primary: i.canPost ? { label: t('helpers.pieceStatus.iPostedIt'), action: 'posted' } : null,
        back: false,
        extra: null,
      }
    case 'live': {
      const live = piece.posts.filter((p) => p.state === 'live').length
      return {
        tone: 'calm',
        label: t('helpers.pieceStatus.nameLiveOfPostscount', { name, live, total: piece.posts.length }),
        text: t('helpers.pieceStatus.numbersAreReadAt', { checkpoints: checkpointList() }),
        primary: null,
        back: false,
        extra: { label: t('helpers.pieceStatus.typeNumbers'), action: 'numbers' },
      }
    }
  }
}

/** One step of the piece's road through the pipeline. */
export type PipelineStep = { id: string; name: string; state: 'done' | 'now' | 'next'; note: string }

const shortDay = (time: number) => {
  const d = new Date(time)
  return `${(MONTHS_SHORT[d.getMonth()] ?? '').toLocaleUpperCase(language)} ${d.getDate()}`
}

/** Each stage, done, now or next, with a word: when it was done (or approved), what it waits for now. */
export function piecePipeline(i: Omit<Input, 'members' | 'me' | 'canPost' | 'canMake'>): PipelineStep[] {
  const { piece, stages, events, canReview } = i
  const at = stages.find((s) => s.id === piece.stageId)?.position ?? 0
  const live = piece.posts.filter((p) => p.state === 'live').length
  const entered = (s: Stage) =>
    events.findLast((e) => (e.kind === 'stage' || e.kind === 'approved') && e.data.stage === s.name)?.createdAt
  return stages.map((s) => {
    const name = s.review ? t('helpers.pieceStatus.stageReview', { name: s.name }) : s.name
    if (s.position < at || (s.position === at && s.kind === 'live'))
      return {
        id: s.id,
        name,
        state: 'done',
        note:
          s.kind === 'live'
            ? `${live} / ${piece.posts.length}`
            : s.review
              ? t('helpers.pieceStatus.approved')
              : shortDay(s.kind === 'idea' ? piece.createdAt : (entered(s) ?? piece.createdAt)),
      }
    if (s.position === at) {
      const note =
        piece.approval === 'waiting'
          ? canReview
            ? t('helpers.pieceStatus.waitsForYou')
            : t('helpers.pieceStatus.inReview')
          : piece.approval === 'sent-back'
            ? t('helpers.pieceStatus.sentBack')
            : piece.approval === 'new-version'
              ? t('helpers.pieceStatus.newVersion')
              : s.kind === 'post'
                ? t('helpers.pieceStatus.youPost')
                : t('helpers.pieceStatus.now')
      return { id: s.id, name, state: 'now', note }
    }
    return {
      id: s.id,
      name,
      state: 'next',
      note: s.kind === 'post' && piece.postAt ? whenLabel(piece.postAt, i.now) : '',
    }
  })
}
