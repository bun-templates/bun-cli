# bun-cli

A small command line tool called `repo` that helps with git repositories: it summarizes a working tree, checks that `bun.lock` matches `package.json`, keeps a TOML config file, and stores tokens in the system keychain. It exists to show how a CLI uses Bun's native APIs (the shell, colors, string width, JSONC, TOML, semver, secrets) with no npm dependencies. It is a CLI, not a web app, so there is no server and no `PORT`; `railway.json` is only there to match the other templates.

## Run

```
bun install
bun src/cli.ts --help
bun src/cli.ts status            # or: bun src/cli.ts status ../other-repo
bun src/cli.ts deps --json
bun src/cli.ts config set default_remote upstream
bun src/cli.ts token set github  # reads the token from stdin, or pass --value
bun run dev                      # re-runs on file changes
bun test
```

Build a single binary and run it:

```
bun run build
./dist/repo status
./dist/repo deps ~/code/some-project
```

On the macOS 27 beta, Bun 1.4.0 writes an invalid code signature into compiled binaries and the system kills them on launch (oven-sh/bun#32159). Until that fix ships, run the CLI with `bun src/cli.ts` there.

Exit codes are 0 for success, 1 for errors and 2 for usage mistakes. Errors go to stderr. Color is on by default and turned off by `--no-color`, the `NO_COLOR` environment variable, `color = false` in the config file, or when stdout is not a terminal.

## Commands

`repo status [path]` runs `git status --porcelain=v2`, `git log` and `git stash list` and prints branch, upstream, ahead/behind, staged, modified, untracked, conflicts, stashes and the last commit as an aligned table. Non repositories exit 1.

`repo deps [path] [--json]` reads `package.json` and `bun.lock` (JSONC with trailing commas) and checks every declared range against the locked version. Exits 1 when anything is missing or outside its range.

`repo config [get <key> | set <key> <value> | path]` reads and writes `~/.config/repo/config.toml`. `XDG_CONFIG_HOME` is honored and `REPO_CONFIG` points at a different file (the tests use it so they never touch your home directory). The file is created with defaults on first use.

`repo token set|get|delete <name>` stores tokens in the operating system keychain under the service `repo-cli`. `set` takes `--value` or reads stdin so the token stays out of shell history.

## Bun APIs used

| Bun API | Where |
| --- | --- |
| `Bun.$` (shell) | src/commands/status.ts:36 |
| `Bun.color` | src/table.ts:27 |
| `Bun.stringWidth` | src/table.ts:37 |
| `Bun.JSONC.parse` | src/commands/deps.ts:40 |
| `Bun.semver.satisfies` | src/commands/deps.ts:54 |
| `Bun.semver.order` | src/commands/deps.ts:57 |
| `Bun.TOML.parse` | src/commands/config.ts:29 |
| `Bun.TOML.stringify` | src/commands/config.ts:40 |
| `Bun.secrets.set` / `.get` / `.delete` | src/commands/token.ts:36 |
| `Bun.file` | src/commands/deps.ts:38 |
| `Bun.write` | src/commands/config.ts:40 |
| `Bun.stdin` | src/commands/token.ts:66 |
| `Bun.argv` | src/cli.ts:55 |
| `util.parseArgs` (node:util) | src/args.ts:20 |
| `bun build --compile` | package.json:12 |

`Bun.TOML.stringify` shipped in Bun 1.3 but is not yet declared in `bun-types` 1.3.14, so `src/bun-toml.d.ts` adds the missing declaration.

## Layout

```
src/cli.ts              entry point and command dispatch
src/args.ts             parseArgs wrapper shared by every command
src/table.ts            aligned table renderer and color helpers
src/paths.ts            config file location
src/commands/status.ts
src/commands/deps.ts
src/commands/config.ts
src/commands/token.ts
test/                   bun:test suites and a fixture project for deps
```
