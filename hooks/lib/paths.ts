// Paths, read without the file system. Every path rule in lib/ matches forward slashes. Windows tools report
// backslashes, so a rule that skips this step never matches there: an edit to src\auth\login.ts read as no risk.

// slashes: one path with forward slashes. For matching only. The engine gets the path as it came.
export const slashes = (path: string): string => path.replace(/\\/g, '/')

// slashesInText: the Windows paths inside free text, with forward slashes. A token is a path when it starts with a drive
// or .\, ends in a file extension, or has two or more separators between real names. A token whose every separator is
// \. is a regex (auth\.service\.ts). One without an extension whose every separator reads as \n, \r or \t is text with
// escapes. `src\nav.ts` is ambiguous and counts as a path: a wrong path can only raise the risk, a missed one hides it.
const WINDOWS_TOKEN = /(?<![\w.-])(?:[A-Za-z]:\\+)?[\w.-]+(?:\\+[\w.-]+)*/g
export const slashesInText = (text: string): string => text.replace(WINDOWS_TOKEN, (token) => {
  if (!token.includes('\\')) return token
  const anchored = /^(?:[A-Za-z]:|\.{1,2})\\/.test(token)
  const names = token.split(/\\+/)
  const after = names.slice(1)
  const extension = /\w\.[A-Za-z]\w{0,5}\.?$/.test(token)
  const isPath = anchored || (!after.every((n) => n.startsWith('.'))
    && (extension || (after.length >= 2 && names.every((n) => n.length >= 2) && !after.every((n) => /^[nrt.]/.test(n)))))
  return isPath ? slashes(token) : token
})

// A path in the machine's temp folder, not in the work: /tmp, macOS /var/folders, $TMPDIR, and on Windows %TEMP%, $TEMP,
// $env:TEMP or the user's AppData\Local\Temp, as C:\, C:/ or Git Bash's /c/.
const TEMP = /^(?:\/(?:private\/)?(?:tmp|var\/folders)\/|\$\{?(?:TMPDIR|TEMP|TMP)\b|\$env:TE?MP\b|%TE?MP%|(?:[a-z]:|(?:\/mnt)?\/[a-z])\/(?:[^/]+\/)*?AppData\/Local\/Temp(?:\/|$))/i
export const isTempPath = (path: string): boolean => TEMP.test(slashes(path.replace(/^['"]/, '')).replace(/\/{2,}/g, '/').replace(/['"]$/, ''))
