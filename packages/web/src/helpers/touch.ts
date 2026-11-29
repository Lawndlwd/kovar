// Phones and tablets: a field focused on its own opens the on-screen keyboard over the page, so a panel or
// the chat opens without a cursor there; the person taps the field when they want to type.

/** Whether the main pointer is a finger (read once: a device doesn't change its screen). */
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** `autoFocus` for a field a panel opens with: on with a mouse, off on a touch screen. */
export const focusOnOpen = !TOUCH
