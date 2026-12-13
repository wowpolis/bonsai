import { version } from './runtime.js'
import { blue, bold, dim, italic, magenta, mint, purple, rule, white, yellow } from './feedback.js'

export const title = mint(bold('Bonsai'))

const filters = '--warn (-w) | --info (-i)'
const yes = '--yes (-y)'
const example = 'Cool'

function commands(rows) {
  const verbWidth = Math.max(...rows.map(([verb]) => verb.length))
  const targetWidth = Math.max(...rows.map(([, target]) => target.length))
  return rows.map(([verb, target, suffix, optional]) => {
    const prefix = `${bold('bonsai')} ${verb.padEnd(verbWidth)}  `
    if (!suffix) return prefix + target
    const option = optional ? dim(suffix) : suffix
    const aligned = target.padEnd(targetWidth) + '  ' + option
    const columns = process.stdout.columns || 80
    const fits = 4 + 7 + verbWidth + 2 + targetWidth + 2 + suffix.length <= columns
    return prefix + (fits ? aligned : target + '\n      ' + option)
  })
}

function section(name, lines) {
  return [mint(bold(name)), dim(rule()), ...lines.map((line) => line && '    ' + line)].join('\n')
}

function note(label, text) {
  return `${label} · ${italic(text)}`
}

export function help(versionOnly = false) {
  if (versionOnly) return console.log(version)
  const sections = [
    section('Bonsai', [
      note(`${bold('bonsai')}        `, 'Open the menu.'),
      note(`${bold('bonsai')} welcome`, 'Check your setup.'),
      note(`${bold('bonsai')} doctor `, 'Check the Supabase connection.'),
      note(`${bold('bonsai')} help   `, 'Show this guide. Also -h or --help.'),
      note(`${bold('bonsai')} version`, 'Print the version. Also -v or --version.')
    ]),
    section('Project', [
      ...commands([
        ['project', '<folder>'],
        ['update', '<folder>', '--keep | --lack', true],
        ['delete', '<project>', yes, true]
      ]),
      '',
      italic('--keep   Keep the published posts.'),
      italic('--lack   Replace them with change.json. An empty list clears the log.'),
      italic('--yes    Skip confirmation on either delete command.')
    ]),
    section('Changes', [
      ...commands([
        ['log', '<project>', filters, true],
        ['post info', '<project>', '"message"'],
        ['post warn', '<project>', '"message"'],
        ['post edit', '<project:number>', '"message"'],
        ['post become', '<project:number>', filters],
        ['post delete', '<project:number>', yes, true]
      ]),
      '',
      note(`${example}:3    `, 'The third post, even in a filtered log.'),
      note(`${example}:first`, 'The first post.'),
      note(`${example}:last `, 'The last post right now.'),
      '',
      italic('Filters are optional for log. Choose one type for post become.'),
      italic('Use -w, -i or -y for short.')
    ]),
    section(
      'Try it',
      [
        `project ${example}`,
        `post info ${example} "Lorem ipsum dolor sit amet."`,
        `post warn ${example} "Consectetur adipiscing elit."`,
        `post edit ${example}:first "Sed do eiusmod tempor."`,
        `log ${example} --warn`
      ].map((line) => `${bold('bonsai')} ${line}`)
    ),
    section('Folder', [
      ...[
        magenta('sprite.png'),
        yellow('change.json'),
        white('resume.txt'),
        white('github.txt'),
        white('pindex.txt'),
        blue('foo.py'),
        blue('bar.py'),
        blue('baz.py')
      ].map((file) => `${dim('→')} ${file}`),
      '',
      `${bold('(!)')} ${purple('864 × 1156')}`,
      `${bold('(!)')} ${yellow(note('[]', 'Start with an empty changelog.'))}`
    ]),
    section('Environment', [
      note('URL', 'Your Supabase project URL.'),
      note('KEY', 'Your Supabase secret key. Keep it private.')
    ])
  ]
  console.log(sections.join('\n\n'))
}
