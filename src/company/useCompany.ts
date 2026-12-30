// 로그인한 기업 사용자의 "내 회사". 모든 기업 화면이 이 훅을 쓴다.
import { api } from '@/api'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import type { Company } from '@/types'

export function useCompany() {
  const { user } = useAuth()
  const q = useQuery<Company | null>(async () => {
    if (!user) return null
    const rows = await api.db.list('companies', { eq: { owner_id: user.id } })
    return rows[0] ?? null
  }, [user?.id])
  const company = q.data ?? null
  return {
    user,
    company,
    /** 첫 조회가 끝나기 전 */
    loading: q.loading && q.data === undefined,
    error: q.error,
    reload: q.reload,
    /** 심사 승인된 회사만 공고를 게시할 수 있다 */
    approved: company?.verified === 'approved',
  }
}
