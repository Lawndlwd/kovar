export type Person = {
  id: string
  name: string
  color?: string
  /** Profile picture URL, for people who have a sign-in account. */
  avatar?: string | null
  builtin?: boolean
  /** A signed-in team member: name and picture come from their account, not people.json. */
  account?: boolean
}
