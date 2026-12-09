/** Разбирает аргументы сервера. */
export function parseServerArgs(argv) {
    const result = { fixtures: [], help: false }

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (arg === '--fixtures' || arg === '-f') {
            const value = argv[++i]
            if (!value)
                throw new Error(`${arg} requires a path`)
            result.fixtures.push(...String(value).split(',').map((x) => x.trim()).filter(Boolean))
        } else if (arg.startsWith('--fixtures=')) {
            result.fixtures.push(...arg.slice('--fixtures='.length).split(',').map((x) => x.trim()).filter(Boolean))
        } else if (arg === '--help' || arg === '-h') {
            result.help = true
        } else {
            throw new Error(`unknown argument: ${arg}`)
        }
    }

    return result
}

export const SERVER_USAGE = `Usage: node src/server.mjs [options]

  -f, --fixtures <path[,path]>  JSON fixture files to overlay on the profile
                                (also DEMO_FIXTURES)
  -h, --help                    show this help
`
