import { t } from '../i18n/t'

/**
 * What someone sees on a workspace's studio before they're in it, laid out as the design's No access
 * page: a kovar account (an invite) doesn't make you a studio member; an owner or admin adds you in
 * Studio settings › Members.
 */
export function StudioNoAccess() {
  return (
    <main className="noaccess">
      <div className="noaccess-box">
        <span className="dash-k">{t('studio.studioNoAccess.noAccessStudio')}</span>
        <h1 className="noaccess-h">{t('studio.studioNoAccess.youReInKovar')}</h1>
        <span className="noaccess-p">{t('studio.studioNoAccess.askAnOwnerOr')}</span>
      </div>
    </main>
  )
}
