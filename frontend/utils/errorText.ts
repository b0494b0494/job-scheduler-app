/** What to show for a failed call. `data` is set only when the server answered with an error. */
export function errorText(error: { message: string; data?: unknown }): string {
  return error.data
    ? error.message
    : 'サーバーにつながりません。起動直後は1分ほど待ってから、読み込み直してください。';
}
