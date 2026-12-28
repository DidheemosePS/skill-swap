// The one look for anything that floats over the page (dialogs, the welcome tour, menus, popovers, dropdowns):
// white, a hairline edge, the app's 14px surface corners (the week strip, the black tiles) and one soft shadow.
export const FLOATING_SURFACE = 'rounded-[14px] border border-line bg-card text-ink shadow-[0_16px_40px_-12px_rgb(17_17_17/0.22)]'

// Form fields: white, a hairline edge, the buttons' 8px corners, the magenta focus ring.
export const FIELD = 'rounded-[8px] border border-line bg-surface outline-none transition-colors duration-180 ease-kit hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/25'

/**
 * Opens a dialog as a modal. The browser focuses its first control, which is often the close or skip button and
 * shows a focus ring as if it were the main action; then the dialog itself takes focus instead (screen readers
 * still read its title, Tab reaches the first control). A text field that got focus keeps it, so typing can start.
 */
export function openModal(dialog: HTMLDialogElement) {
  if (dialog.open) return
  dialog.showModal()
  if (!(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement)) dialog.focus()
}
