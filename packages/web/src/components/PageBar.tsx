import { Fragment, type ReactNode } from 'react'

/**
 * Every page's header, the same structure everywhere:
 *   line 1 — where you are (`path`: "PRODUCTION / PIECES", each part text or a link) and `tags`,
 *            the page's tools on the right (`children`: search, its main action, a view switch);
 *   line 2 — the page's `title` (text, or a field when it can be renamed) and `sub` under it,
 *            with `aside` on the right (a sprint, counts, a range);
 *   line 3 — `main`: what spans the page (filters and saved views, tabs, a piece's waiting banner).
 * It stays at the top while the page's body scrolls (see Page).
 */
export function PageBar({
  path,
  tags,
  title,
  sub,
  aside,
  main,
  children,
}: {
  path: ReactNode[]
  tags?: ReactNode
  title?: ReactNode
  sub?: ReactNode
  aside?: ReactNode
  main?: ReactNode
  children?: ReactNode
}) {
  const where = (
    <span className="pagebar-path" dir="auto">
      {path.map((p, i) => (
        // The path never reorders: a position is its identity.
        // oxlint-disable-next-line react/no-array-index-key -- fixed, positional crumbs
        <Fragment key={i}>
          {i > 0 && <span className="pagebar-sep"> / </span>}
          {p}
        </Fragment>
      ))}
    </span>
  )
  if (title)
    return (
      <header className="pagebar has-title">
        <span className="pagebar-where">
          {where}
          {tags}
        </span>
        <span className="pagebar-tools">{children}</span>
        <span className="pagebar-title">
          {typeof title === 'string' ? (
            <h1 className="pagebar-h1" dir="auto">
              {title}
            </h1>
          ) : (
            title
          )}
          {sub && <span className="pagebar-sub">{sub}</span>}
        </span>
        {aside && <span className="pagebar-aside">{aside}</span>}
        {main && <span className="pagebar-main">{main}</span>}
      </header>
    )
  return (
    <header className="pagebar">
      {tags ? (
        <span className="pagebar-where">
          {where}
          {tags}
        </span>
      ) : (
        where
      )}
      <span className="grow" />
      {children}
    </header>
  )
}
