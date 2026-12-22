import {availableParallelism} from 'node:os'
import {Worker} from 'node:worker_threads'

const MAX_WORKERS = 8
const WORKER_URL = new URL('./native-babel-worker.mjs', import.meta.url)

/**
 * Runs the native app Babel pipelines in worker threads. Workers are spawned on
 * first use and unreferenced while idle so CLI commands that only inspect the
 * config do not start them and the process can exit after a build.
 */
export function createNativeBabelPool({mode, projectRoot}) {
  const workerCount = Math.max(
    1,
    Math.min(MAX_WORKERS, availableParallelism()),
  )
  const workers = []
  const idle = []
  const busy = new Map()
  const queue = []
  let nextId = 0
  let shuttingDown = false

  function spawnWorker() {
    const worker = new Worker(WORKER_URL, {
      execArgv: process.execArgv.filter(
        arg => arg !== '--input-type' && !arg.startsWith('--input-type='),
      ),
      workerData: {mode, projectRoot},
    })
    worker.unref()
    worker.on('message', message => {
      const task = busy.get(worker)
      if (!task) return
      busy.delete(worker)
      if (message.error) {
        const error = new Error(message.error.message)
        error.stack = message.error.stack
        task.reject(error)
      } else {
        task.resolve(message.result)
      }
      returnWorker(worker)
    })
    let failed = false
    const fail = error => {
      if (failed) return
      failed = true
      const index = workers.indexOf(worker)
      if (index >= 0) workers.splice(index, 1)
      const idleIndex = idle.indexOf(worker)
      if (idleIndex >= 0) idle.splice(idleIndex, 1)
      const task = busy.get(worker)
      busy.delete(worker)
      if (task) task.reject(error)
      if (!shuttingDown) {
        addWorker()
      }
      dispatch()
    }
    worker.on('error', fail)
    worker.on('exit', code => {
      if (!shuttingDown) {
        fail(new Error(`Native Babel worker exited with code ${code}`))
      }
    })
    return worker
  }

  function addWorker() {
    const worker = spawnWorker()
    workers.push(worker)
    idle.push(worker)
    return worker
  }

  function ensureWorkers() {
    while (workers.length < workerCount) {
      addWorker()
    }
  }

  function returnWorker(worker) {
    if (shuttingDown) return
    if (queue.length > 0) {
      dispatchTask(worker, queue.shift())
      return
    }
    idle.push(worker)
    worker.unref()
  }

  function dispatchTask(worker, task) {
    busy.set(worker, task)
    worker.ref()
    worker.postMessage({id: task.id, filePath: task.filePath})
  }

  function dispatch() {
    ensureWorkers()
    while (queue.length > 0 && idle.length > 0) {
      dispatchTask(idle.pop(), queue.shift())
    }
  }

  function transform(filePath) {
    return new Promise((resolve, reject) => {
      queue.push({
        id: nextId++,
        filePath,
        resolve,
        reject,
      })
      dispatch()
    })
  }

  function close() {
    shuttingDown = true
    for (const task of queue.splice(0)) {
      task.reject(new Error('Native Babel pool closed'))
    }
    for (const task of busy.values()) {
      task.reject(new Error('Native Babel pool closed'))
    }
    busy.clear()
    for (const worker of workers.splice(0)) {
      void worker.terminate()
    }
    idle.length = 0
  }

  return {transform, close}
}
