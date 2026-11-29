import { ALLOWED, ROLE_LABEL, type StudioAction } from '../helpers/studio'
import { t, language } from '../i18n/t'
import { IconCheck } from '../icons'
import type { AccessRole, StudioData } from '../types/studio'

const ROLES: AccessRole[] = ['owner', 'producer', 'reviewer', 'viewer', 'agent']

/** The permissions in the design's groups, each in plain words. */
const GROUPS: Array<{ name: string; rows: Array<{ action: StudioAction; label: string }> }> = [
  {
    name: t('common.piecesCaps'),
    rows: [
      { action: 'read', label: t('studio.rolesSettings.seePiecesPagesVideos') },
      { action: 'make', label: t('studio.rolesSettings.createWriteMoveUpload') },
    ],
  },
  {
    name: t('common.review'),
    rows: [
      { action: 'review', label: t('studio.rolesSettings.approveOrSendBack') },
      { action: 'comment', label: t('studio.rolesSettings.comment2') },
    ],
  },
  {
    name: t('studio.rolesSettings.postingNumbers'),
    rows: [
      { action: 'post', label: t('studio.rolesSettings.markPostedPasteLinks') },
      { action: 'numbers', label: t('studio.rolesSettings.typeOrRefreshNumbers') },
    ],
  },
  {
    name: t('studio.rolesSettings.studio'),
    rows: [
      { action: 'configure', label: t('studio.rolesSettings.channelsSeriesPipelineSprints') },
      { action: 'members', label: t('studio.rolesSettings.membersRolesAgents') },
    ],
  },
]

/** What the owner can always do, whatever else changes. */
const ALWAYS = new Set<StudioAction>(['review', 'configure', 'members'])

/** What each role may do (the same rules the server applies), as the design's matrix. */
export function RolesSettings({ studio }: { studio: StudioData }) {
  const count = (r: AccessRole) => (r === 'agent' ? null : studio.members.filter((m) => m.role === r).length)
  return (
    <section className="col g16">
      <div className="roles-legend">
        <span>
          <IconCheck size={11} />
          {t('studio.rolesSettings.yes')}
        </span>
        <span>{t('studio.rolesSettings.no')}</span>
        <span>
          <b>{t('studio.rolesSettings.always')}</b>
          {t('studio.rolesSettings.theOwnerCanFixed')}
        </span>
      </div>
      <div className="mem-table">
        <table className="roles">
          <thead>
            <tr>
              <th scope="col" className="roles-perm">
                {t('studio.rolesSettings.permission')}
              </th>
              {ROLES.map((r) => (
                <th key={r} scope="col" className={r === 'agent' ? 'agent' : undefined}>
                  {r === 'agent' ? t('studio.rolesSettings.agent') : ROLE_LABEL[r].toLocaleUpperCase(language)}
                  <br />
                  <span className="roles-n">{count(r) ?? t('studio.rolesSettings.keys')}</span>
                </th>
              ))}
            </tr>
          </thead>
          {GROUPS.map((g) => (
            <tbody key={g.name}>
              <tr>
                <td colSpan={ROLES.length + 1} className="ptable-group">
                  {g.name}
                </td>
              </tr>
              {g.rows.map((row) => (
                <tr key={row.action}>
                  <th scope="row">{row.label}</th>
                  {ROLES.map((r) => {
                    const v =
                      r === 'owner' && ALWAYS.has(row.action) ? 'always' : ALLOWED[r].includes(row.action) ? 'yes' : '—'
                    return (
                      <td
                        key={r}
                        className={`${r === 'agent' ? 'agent ' : ''}${v === '—' ? 'no' : 'yes'}`}
                        aria-label={v === '—' ? t('studio.rolesSettings.no2') : t('studio.rolesSettings.yes2')}
                      >
                        {v === 'yes' ? <IconCheck size={12} /> : v === 'always' ? t('studio.rolesSettings.always') : v}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <section className="set-storage roles-always">
        <span className="set-storage-k">{t('studio.rolesSettings.alwaysTrueWhateverThe')}</span>
        <span>{t('studio.rolesSettings.nobodyAndNothingCan')}</span>
        <span>{t('studio.rolesSettings.aReviewStepNeeds')}</span>
        <span>{t('studio.rolesSettings.everyChangeIsIn')}</span>
      </section>
    </section>
  )
}
