import type { Command, RunCommand } from '../mergePullRequest/types.ts'

type Step = { run: RunCommand; command: Command }

// Returns what the command printed, and throws with it when the command fails.
export async function runStep({ run, command }: Step): Promise<string> {
  const result = await run(command)
  const output = [result.stdout.trim(), result.stderr.trim()]
    .filter(text => text.length > 0)
    .join('\n')
  if (result.exitCode !== 0) {
    const place = command.cwd === undefined ? '' : ` in ${command.cwd}`
    throw new Error(
      `${[command.file, ...command.args].join(' ')} exited with code ${result.exitCode}${place}:\n${output || 'no output'}`
    )
  }
  return output
}
