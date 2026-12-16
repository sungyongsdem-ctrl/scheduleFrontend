const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const nextCli = require.resolve('next/dist/bin/next')
const lockPath = path.join(__dirname, '..', '.next-dev.lock')

function isProcessRunning(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error.code === 'ESRCH') return false
    throw error
  }
}

try {
  fs.writeFileSync(lockPath, `${process.pid}\n`, { flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error

  const existingPid = Number(fs.readFileSync(lockPath, 'utf8').trim())
  if (Number.isInteger(existingPid) && existingPid > 0 && isProcessRunning(existingPid)) {
    console.log(`Frontend dev server is already running (PID ${existingPid}); reuse the existing server.`)
    process.exit(0)
  }

  fs.unlinkSync(lockPath)
  fs.writeFileSync(lockPath, `${process.pid}\n`, { flag: 'wx' })
}

function releaseLock() {
  try {
    const lockPid = Number(fs.readFileSync(lockPath, 'utf8').trim())
    if (lockPid === process.pid) fs.unlinkSync(lockPath)
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Failed to release the frontend dev server lock:', error)
    }
  }
}

process.on('exit', releaseLock)

const server = spawn(
  process.execPath,
  [nextCli, 'dev', ...process.argv.slice(2)],
  {
    stdio: 'inherit',
  }
)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal))
}

server.on('error', (error) => {
  console.error('Failed to start the Next.js development server:', error)
  process.exitCode = 1
})

server.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0)
})
