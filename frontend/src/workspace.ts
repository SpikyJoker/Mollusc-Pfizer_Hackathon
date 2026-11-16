function getDevicePlatform(): 'windows' | 'mac' | 'other' {
  const platform = navigator.platform || navigator.userAgent
  if (/^win|windows/i.test(platform)) return 'windows'
  if (/^mac|macintosh/i.test(platform)) return 'mac'
  return 'other'
}

const devicePlatform = getDevicePlatform()

const supportedApps = [
  { id: 'word', label: 'Microsoft Word', platforms: ['windows', 'mac', 'other'] },
  { id: 'notepad', label: 'Notepad', platforms: ['windows'] },
  { id: 'sticky-notes', label: 'Sticky Notes', platforms: ['windows'] },
  { id: 'apple-notes', label: 'Notes', platforms: ['mac'] },
] as const

export const scanApps = supportedApps.filter(app => app.platforms.some(platform => platform === devicePlatform))

export const scanFileTypes = [
  { id: 'docx', label: 'Word (.docx)' },
  { id: 'txt', label: 'Plain text (.txt)' },
  { id: 'md', label: 'Markdown (.md)' },
] as const

type ScanApp = (typeof scanApps)[number]['id']
type ScanFileType = (typeof scanFileTypes)[number]['id']

export type FolderExclusion = { path: string; label: string }

export interface Settings {
  apps: ScanApp[]
  fileTypes: ScanFileType[]
  excludedFolders: FolderExclusion[]
  recent: boolean
  skipSeen: boolean
  folder: string
}

export const settingsKey = 'mollusc.scan-settings'
const defaults: Settings = {
  apps: scanApps.map(app => app.id),
  fileTypes: scanFileTypes.map(fileType => fileType.id),
  excludedFolders: ['AppData', 'node_modules', '.git'].map(path => ({ path, label: path })),
  recent: true,
  skipSeen: false,
  folder: '',
}

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? '{}')
    const appIds = saved.apps
    const fileTypeIds = saved.fileTypes
    return {
      apps: Array.isArray(appIds)
        ? defaults.apps.filter(id => appIds.includes(id))
        : defaults.apps.filter(id => id === 'word' ? saved.documents !== false : saved.notes !== false),
      fileTypes: Array.isArray(fileTypeIds) ? defaults.fileTypes.filter(id => fileTypeIds.includes(id)) : defaults.fileTypes,
      excludedFolders: loadFolderExclusions(saved.excludedFolders),
      recent: typeof saved.recent === 'boolean' ? saved.recent : defaults.recent,
      skipSeen: typeof saved.skipSeen === 'boolean' ? saved.skipSeen : defaults.skipSeen,
      folder: typeof saved.folder === 'string' ? saved.folder : defaults.folder,
    }
  } catch {
    return defaults
  }
}

export function folderLabel(path: string) {
  const segments = path.trim().split(/[/\\]+/).filter(Boolean)
  return segments[segments.length - 1] ?? path.trim()
}

function loadFolderExclusions(saved: unknown): FolderExclusion[] {
  if (typeof saved === 'string') {
    return saved.split(/\r?\n/).map(path => path.trim()).filter(Boolean)
      .map(path => ({ path, label: folderLabel(path) }))
  }
  if (Array.isArray(saved)) {
    return saved.filter(entry => typeof entry?.path === 'string' && entry.path.trim())
      .map(entry => ({
        path: entry.path.trim(),
        label: (typeof entry.label === 'string' && entry.label.trim()) || folderLabel(entry.path),
      }))
  }
  return defaults.excludedFolders
}

export function normalisePath(path: string) {
  return path.trim().replace(/[/\\]+/g, '/').replace(/\/$/, '').toLowerCase()
}

export function findFiles(settings: Settings, seen: string[]) {
  const exclusions = settings.excludedFolders.map(folder => normalisePath(folder.path)).filter(Boolean)

  return sampleNotes.filter(note => {
    const directory = normalisePath(note.directory)
    const excluded = exclusions.some(exclusion => {
      if (/^([a-z]:\/|\/)/.test(exclusion)) {
        return directory === exclusion || directory.startsWith(exclusion + '/')
      }
      return ('/' + directory + '/').includes('/' + exclusion + '/')
    })

    return settings.apps.includes(note.app) &&
      settings.fileTypes.includes(note.fileType) &&
      !excluded &&
      (!settings.recent || note.age <= 7) &&
      (!settings.skipSeen || !seen.includes(note.id))
  })
}

const meetingStart = new Date()
meetingStart.setDate(meetingStart.getDate() + 1)
meetingStart.setHours(10, 0, 0, 0)
const meetingEnd = new Date(meetingStart.getTime() + 30 * 60 * 1000)
const meetingTime = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(meetingStart)

export const sampleNotes = [
  {
    id: 'team-check-in',
    kind: 'meeting',
    app: 'notepad',
    fileType: 'txt',
    directory: 'C:/Users/Manager/Documents/Meetings',
    age: 1,
    filename: 'Team check-in.txt',
    excerpt: `Meet with Priya and Sam on ${meetingTime} to review delivery risks and agree on next steps.`,
  },
  {
    id: 'project-scratchpad',
    kind: 'note',
    app: 'word',
    fileType: 'docx',
    directory: devicePlatform === 'mac' ? '/Users/Manager/Documents/Projects' : 'C:/Users/Manager/Documents/Projects',
    age: 3,
    filename: 'Project scratchpad.docx',
    excerpt: 'Confirm owners for the handoff, share the updated timeline, and gather feedback before the next review.',
    titles: ['Project handoff and next steps', 'Delivery review action items', 'Team handoff checklist'],
    tags: ['Delivery', 'Handoff', 'Action items'],
  },
  {
    id: 'planning-retro',
    kind: 'note',
    app: 'apple-notes',
    fileType: 'md',
    directory: '/Users/Manager/Documents/Planning',
    age: 5,
    filename: 'Planning retrospective.md',
    excerpt: 'Share the agenda a day early and record decision owners in the meeting notes.',
    titles: ['Planning retrospective', 'Improvements for the next planning session', 'Planning follow-up notes'],
    tags: ['Planning', 'Retrospective'],
  },
  {
    id: 'handoff-reminder',
    kind: 'note',
    app: 'sticky-notes',
    fileType: 'txt',
    directory: 'C:/Users/Manager/Documents/Reminders',
    age: 2,
    filename: 'Handoff reminder.txt',
    excerpt: 'Ask the team to update their handoff notes before Friday.',
    titles: ['Friday handoff reminder', 'Team handoff follow-up', 'Handoff notes deadline'],
    tags: ['Handoff', 'Reminder'],
  },
] as const

type Note = Extract<typeof sampleNotes[number], { kind: 'note' }>

function downloadFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function calendarDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

export function downloadCalendar() {
  downloadFile('weekly-delivery-check-in.ics', [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mollusc//Workspace//EN',
    'BEGIN:VEVENT',
    `UID:delivery-check-in-${calendarDate(meetingStart)}@mollusc.local`,
    `DTSTAMP:${calendarDate(new Date())}`,
    `DTSTART:${calendarDate(meetingStart)}`,
    `DTEND:${calendarDate(meetingEnd)}`,
    'SUMMARY:Weekly delivery check-in',
    'DESCRIPTION:Review delivery risks and next steps with Priya and Sam.',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n'), 'text/calendar;charset=utf-8')
}

export function downloadNote(note: Note, title: string) {
  const slug = title.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-|-$/g, '')
  const filename = slug ? slug.slice(0, 120) : 'organised-note'
  const safeFilename = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(filename) ? filename + '-note' : filename
  downloadFile(`${safeFilename}.md`, `# ${title}\n\n${note.excerpt}\n\nTags: ${note.tags.join(', ')}\n\nSource: ${note.filename}\n`, 'text/markdown;charset=utf-8')
}
