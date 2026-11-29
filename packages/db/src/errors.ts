/**
 * An error the API answers with `status` (its error handler reads it). @kovar/db sits below
 * @kovar/jobs, so it can't use jobs' httpError; this is the same shape.
 */
export const studioError = (status: number, message: string) => Object.assign(new Error(message), { status })
