import { parse, position } from './commands.js'
import { readProject } from './project.js'
import { ConnectionError, failure } from './rpc.js'
import { reason } from './model.js'
import {
  approved,
  connect,
  done,
  help,
  interactive,
  menu,
  pickPost,
  printLog,
  resolveLog,
  title
} from './terminal.js'

async function execute(cmd, db, previous) {
  const deleting = cmd.cmd === 'delete' || (cmd.cmd === 'post' && cmd.action === 'delete')
  const ask = deleting && !cmd.yes
  const current =
    previous ?? (await db.read(cmd.name, cmd.cmd === 'log' || (ask && cmd.cmd === 'post')))
  if (cmd.cmd === 'project' && current) throw failure('duplicate', cmd.name)
  if (cmd.cmd === 'log' || cmd.cmd === 'post' || cmd.cmd === 'delete') {
    if (!current) throw failure('missing', cmd.name)
    if (cmd.cmd === 'log') return printLog(current, cmd.kind)
    const n = 'selector' in cmd ? position(cmd.selector, current.total) : null
    if (ask && !(await approved(current, db.origin, n ? current.changes[n - 1] : undefined))) {
      console.log('Cancelled.')
      return
    }
    if (cmd.cmd === 'delete') {
      await db.publish(current.name, current, { operation: 'delete' })
      return done(`${current.name} deleted.`)
    }
    if (cmd.action === 'add' && current.total >= 10000) throw failure('full', cmd.name)
    const index = await db.post(cmd, current, n)
    const verb =
      cmd.action === 'become'
        ? `set to ${cmd.kind}`
        : { add: 'added', edit: 'edited', delete: 'deleted' }[cmd.action]
    return done(`${current.name} · #${index} ${verb}.`)
  }
  if (cmd.cmd === 'update' && !current) throw failure('missing', cmd.name)
  const payload = await readProject(cmd.folder)
  if (interactive) console.log(`  ${cmd.name}  ·  ${payload.repo}  ·  ${payload.package}`)
  let result = await db.publish(cmd.name, current, { operation: cmd.cmd, payload, mode: cmd.mode })
  if (result === 'diverged' && interactive) {
    const mode = await resolveLog()
    if (mode === 'cancel') return console.log('Cancelled.')
    result = await db.publish(cmd.name, current, { operation: 'update', payload, mode })
  }
  if (result === 'diverged') throw failure(result, cmd.name)
  const verb = cmd.cmd === 'update' ? 'updated' : 'published'
  done(`${cmd.name} ${verb}.${result === 'retained' ? ' Published changelog retained.' : ''}`)
}

export async function main(args) {
  const parsed = parse(args)
  if (parsed.cmd === 'menu' && interactive) {
    console.log(`\n  ${title}  ·  We build stuff.\n`)
    if (!process.env.SUPABASE_URL?.trim() || !process.env.SUPABASE_SECRET_KEY?.trim()) {
      console.log('  Set SUPABASE_URL and SUPABASE_SECRET_KEY to manage projects.\n')
    }
    let db
    while (true) {
      try {
        const cmd = await menu()
        if (cmd.cmd === 'quit') return
        if (!('name' in cmd)) {
          help(cmd.cmd === 'about')
          continue
        }
        db ??= connect()
        console.log(`  ${db.origin}`)
        if (cmd.cmd === 'pick') {
          const log = await db.read(cmd.name, true)
          if (!log) throw failure('missing', cmd.name)
          const edit = await pickPost(log, cmd.action)
          if (edit.cmd === 'post') await execute(edit, db, log)
        } else await execute(cmd, db)
      } catch (error) {
        if (
          !(error instanceof Error) ||
          ['ExitPromptError', 'AbortPromptError'].includes(error.name)
        )
          throw error
        if (error instanceof ConnectionError) db = undefined
        console.error(`bonsai  ${reason(error)}`)
      }
      console.log()
    }
  }
  if (!('name' in parsed)) return help(parsed.cmd === 'about')
  if ('yes' in parsed && !parsed.yes && !interactive)
    throw new Error('Deletion needs interactive confirmation or --yes.')
  await execute(parsed, connect())
}
