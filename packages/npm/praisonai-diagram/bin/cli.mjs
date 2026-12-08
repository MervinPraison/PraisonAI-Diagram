#!/usr/bin/env node
import { runCli } from 'aidiagram-js/cli'

try {
  const code = runCli(process.argv.slice(2))
  if (code) process.exit(code)
} catch (err) {
  console.error(`praisonai-diagram: ${err.message}`)
  process.exit(1)
}
