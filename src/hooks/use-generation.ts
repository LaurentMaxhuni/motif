import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import type { GenerationJob, GenerationRequest } from '@/lib/generation'

type JobTiming = { id: string; since: number; observed: boolean }

export function useGeneration(brandId: string | undefined, refresh: () => Promise<void>) {
  const [snapshot, setSnapshot] = useState<{ brandId: string; job: GenerationJob | null; timing?: JobTiming }>()
  const [issue, setIssue] = useState<{ brandId: string; message: string }>()
  const [pollVersion, setPollVersion] = useState(0)
  const mutation = useRef(0)
  const activeBrand = useRef(brandId)
  activeBrand.current = brandId
  const lastRefreshed = useRef('')
  const latestTiming = useRef<JobTiming | undefined>(undefined)
  const path = 'generation-jobs/' + encodeURIComponent(brandId ?? '')

  const trackRunningJob = useCallback((scope: string, job: GenerationJob | null, sentAt?: number) => {
    const key = 'motif-generation:' + scope
    if (job?.status !== 'running') {
      try { sessionStorage.removeItem(key) } catch { /* Storage is optional. */ }
      return
    }
    if (latestTiming.current?.id === job.id) return latestTiming.current
    let timing = { id: job.id, since: sentAt ?? Date.now(), observed: sentAt === undefined }
    try {
      const [id, time, basis] = (sessionStorage.getItem(key) ?? '').split(':')
      const storedTime = Number(time)
      if (id === job.id && Number.isFinite(storedTime) && storedTime > 0) {
        timing = { id, since: storedTime, observed: basis === 'observed' }
      }
      sessionStorage.setItem(key, `${timing.id}:${timing.since}:${timing.observed ? 'observed' : 'started'}`)
    } catch { /* Keep timing in memory when storage is unavailable. */ }
    latestTiming.current = timing
    return timing
  }, [])

  useEffect(() => {
    if (!brandId) return
    const scope = brandId
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      const version = mutation.current
      const current = () => !stopped && activeBrand.current === scope && mutation.current === version
      try {
        const { job } = await api<{ job: GenerationJob | null }>(path)
        if (!current()) return
        if (job?.status === 'completed' && lastRefreshed.current !== job.id) {
          await refresh()
          if (!current()) return
          lastRefreshed.current = job.id
        }
        setIssue(undefined)
        setSnapshot({ brandId: scope, job, timing: trackRunningJob(scope, job) })
        if (job?.status === 'running') timer = setTimeout(poll, 700)
      } catch {
        if (!current()) return
        setIssue({ brandId: scope, message: 'Couldn’t check generation progress. Reconnecting…' })
        timer = setTimeout(poll, 1500)
      }
    }
    void poll()
    return () => { stopped = true; clearTimeout(timer) }
  }, [brandId, path, pollVersion, refresh, trackRunningJob])

  async function change(suffix: string, method: 'POST' | 'DELETE', body: object) {
    if (!brandId) return
    const version = ++mutation.current
    const sentAt = Date.now()
    try {
      const { job } = await api<{ job: GenerationJob }>(path + suffix, method, body)
      if (activeBrand.current === brandId && mutation.current === version) {
        setSnapshot({ brandId, job, timing: trackRunningJob(brandId, job, method === 'POST' ? sentAt : undefined) })
      }
      return job
    } finally {
      if (activeBrand.current === brandId && mutation.current === version) {
        mutation.current++
        setPollVersion(value => value + 1)
      }
    }
  }

  return {
    job: snapshot?.brandId === brandId ? snapshot?.job : undefined,
    timing: snapshot?.brandId === brandId ? snapshot?.timing : undefined,
    loaded: snapshot?.brandId === brandId,
    error: issue?.brandId === brandId ? issue?.message : undefined,
    start: (input: GenerationRequest) => change('', 'POST', input),
    cancel: (id: string) => change('/' + id, 'DELETE', {}),
    retry: (id: string) => change('/' + id + '/retry', 'POST', {}),
  }
}
