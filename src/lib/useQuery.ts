import { useCallback, useEffect, useRef, useState } from 'react'

/** 비동기 데이터를 불러오는 작은 훅. reload() 로 다시 읽는다. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  const run = useCallback(() => {
    const my = ++seq.current
    setLoading(true)
    fn().then(
      (d) => { if (my === seq.current) { setData(d); setError(null); setLoading(false) } },
      (e) => { if (my === seq.current) { setError(e?.message ?? '불러오지 못했습니다.'); setLoading(false) } },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return { data, error, loading, reload: run }
}
