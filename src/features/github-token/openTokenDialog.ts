/** The id of the dialog in the top bar where the GitHub token goes. */
export const TOKEN_DIALOG_ID = 'github-token';

/** Opens that dialog, from wherever on the page something needs a token. */
export function openTokenDialog(): void {
  document.querySelector<HTMLDialogElement>(`#${TOKEN_DIALOG_ID}`)?.showModal();
}
