import { Component, type ErrorInfo, type ReactNode } from 'react'

import { t } from '../i18n/t'
import { Button } from './Button'

type Props = {
  children: ReactNode
  /** When it changes (e.g. the page's path), a failed view gets another try. */
  resetKey?: string
}

type State = { error: Error | null; key: string | undefined }

/**
 * Catches a view that crashes while rendering, so the rest of the app keeps working, and offers a
 * reload. React only supports this as a class component.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, key: this.props.resetKey }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.key ? null : { error: null, key: props.resetKey }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[kovar] view crashed', error, info.componentStack)
  }

  override render(): ReactNode {
    if (!this.state.error) return this.props.children
    return (
      <div className="page col g16" role="alert">
        <h1 className="display" style={{ fontSize: 'var(--fs-28)' }}>
          {t('components.errorBoundary.somethingWentWrong')}
        </h1>
        <p className="lede">{t('components.errorBoundary.thisViewHitAn')}</p>
        <div className="row g8">
          <Button variant="primary" onClick={() => window.location.reload()}>
            {t('components.errorBoundary.reload')}
          </Button>
        </div>
      </div>
    )
  }
}
