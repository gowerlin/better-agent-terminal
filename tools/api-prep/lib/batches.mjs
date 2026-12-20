// T1159: Message Batches API client for use case D (half price, asynchronous).
// T1162: the flow itself lives in scripts/_bat-batches.mjs (one implementation, shared with the
// installer helper scripts/bat-batch.mjs); this file only turns its BatchError into PrepError and
// names this tool's resume command. The key is read from ANTHROPIC_API_KEY and only ever put in
// the request header: never printed, logged, written, or put in an error message.

import * as shared from '../../../scripts/_bat-batches.mjs'
import { PrepError } from './common.mjs'

export {
  ANTHROPIC_VERSION,
  BATCHES_URL,
  BATCH_KEY_SOURCE,
  DEFAULT_POLL_INTERVAL_S,
  MIN_POLL_INTERVAL_S,
  abortableSleep,
  indexResults,
  isBatchId,
  removeState,
  saveState,
  stateDir,
  tallyResults,
} from '../../../scripts/_bat-batches.mjs'

/** The shared module's BatchError as this tool's PrepError (same exit code numbers). */
function asPrepError(e) {
  return e instanceof shared.BatchError ? new PrepError(e.code, e.message) : e
}

function wrap(fn) {
  return async (...args) => {
    try {
      return await fn(...args)
    } catch (e) {
      throw asPrepError(e)
    }
  }
}

export const resumeCommand = (id) => `node tools/api-prep/run.mjs summarize --resume-batch ${id}`

export const createBatch = wrap(shared.createBatch)
export const getBatch = wrap(shared.getBatch)
export const getResults = wrap(shared.getResults)
export const pollBatch = wrap((opts) => shared.pollBatch({ resumeCommand, ...opts }))

export function loadState(outDir, id) {
  try {
    return shared.loadState(outDir, id)
  } catch (e) {
    throw asPrepError(e)
  }
}
