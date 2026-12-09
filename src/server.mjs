import { parseServerArgs, SERVER_USAGE } from './args.mjs'

let args
try {
    args = parseServerArgs(process.argv.slice(2))
} catch (err) {
    console.error(err.message)
    console.error(SERVER_USAGE)
    process.exit(2)
}

if (args.help) {
    console.log(SERVER_USAGE)
    process.exit(0)
}

// CLI имеет приоритет над env; фикстуры читаются уже после этого.
if (args.fixtures.length)
    process.env.DEMO_FIXTURES = args.fixtures.join(',')

const { buildApp } = await import('./app.mjs')
const app = await buildApp()

const port = Number(process.env.PORT || 8080)
const host = process.env.HOST || '0.0.0.0'

try {
    await app.listen({ port, host })
    app.log.warn(`aurora demo backend: http://${host}:${port}/`)
} catch (err) {
    app.log.error(err)
    process.exit(1)
}

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
        await app.close()
        process.exit(0)
    })
}
