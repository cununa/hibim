import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ErrorBox, Loading, Page } from '@/ui'
import type { Company } from '@/types'
import { useCompany } from '../useCompany'

/** 내 회사를 읽어 화면에 넘긴다. 회사가 없으면 등록 화면으로 보낸다. */
export function CompanyGate({ children }: { children: (company: Company, reload: () => void) => ReactNode }) {
  const { company, loading, error, reload } = useCompany()
  if (loading) return <Page><Loading /></Page>
  if (error && !company) return <Page><ErrorBox message={error} onRetry={reload} /></Page>
  if (!company) return <Navigate to="/biz/company" replace />
  return <>{children(company, reload)}</>
}

/** 회사 심사 상태 배너. 승인된 회사에는 아무것도 보여주지 않는다. */
export function VerifyBanner({ company }: { company: Company }) {
  if (company.verified === 'approved') return null
  if (company.verified === 'rejected') {
    return (
      <div className="errorbox b-banner" role="status">
        <span><b>회사 심사가 반려되었습니다.</b> {company.reject_reason ? `사유: ${company.reject_reason}` : ''} 정보를 고친 뒤 다시 심사를 요청해 주세요.</span>
        <Link className="link" to="/biz/company">회사 정보 수정</Link>
      </div>
    )
  }
  return (
    <div className="box box-beam b-banner" role="status">
      <span><b>회사 심사 중입니다.</b> 승인되면 공고를 게시할 수 있습니다. 그동안 공고를 임시 저장해 둘 수 있습니다.</span>
      <Link className="link" to="/biz/company">회사 정보 보기</Link>
    </div>
  )
}
