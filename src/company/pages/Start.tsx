// /biz/start 기업 서비스 소개 (공개)
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { PRODUCTS, productPrice, won } from '@/lib/format'
import { Card, Page, Section, Table } from '@/ui'
import type { ProductKind } from '@/types'

const POINTS: [string, string][] = [
  ['3분 공고 등록', '급여·인원·숙소·식사를 고르기만 하면 현장 카드가 완성됩니다. 쓰는 동안 미리보기로 확인합니다.'],
  ['지원자 보드에서 바로 픽', '등급·경력·적합도를 한눈에 보고 카드를 옮겨 픽합니다. 픽하면 연락처가 열립니다.'],
  ['검증된 BIM 인력에게 먼저 제안', '경력 증빙과 교육 수료가 확인된 인력을 검색해 현장을 먼저 제안합니다.'],
]
const PRICE_ROWS: ProductKind[] = ['ad_badge', 'ad_top', 'ad_banner', 'talent_pass']

export function Start() {
  const { user, loading } = useAuth()
  if (!loading && user?.role === 'company') return <Navigate to="/biz" replace />
  return (
    <Page>
      <div className="b-hero">
        <h1>BIM 인력, <em>보드에서 바로 픽</em>하세요</h1>
        <p>반도체·건설 현장에 맞는 BIM 인력을 공고 하나로 모으고, 지원자를 비교해 그 자리에서 정합니다.</p>
        <div className="row wrap">
          <Link to="/signup" className="btn btn-primary btn-lg">기업 회원으로 시작</Link>
          <Link to="/login" className="btn btn-ghost btn-lg">이미 회원이면 로그인</Link>
        </div>
      </div>

      <Section title="할 수 있는 일">
        <div className="grid3">
          {POINTS.map(([t, d], i) => (
            <Card key={t}>
              <div className="stack-sm"><span className="b-step num">{i + 1}</span><h3>{t}</h3><p className="sub small">{d}</p></div>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="요금">
        <p className="sub small" style={{ marginBottom: 10 }}>공고 등록과 지원자 보드는 무료입니다. 더 많이 노출하거나 먼저 제안할 때만 비용이 듭니다. 모든 금액은 VAT 별도입니다.</p>
        <Table head={['상품', '내용', '7일', '30일']}>
          {PRICE_ROWS.map((k) => (
            <tr key={k}>
              <td className="strong">{PRODUCTS[k].label}</td>
              <td>{PRODUCTS[k].desc}</td>
              <td className="num">{PRODUCTS[k].perDay ? won(productPrice(k, 7)) : '-'}</td>
              <td className="num">{won(productPrice(k, 30))}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="시작하는 순서">
        <Card>
          <ol className="stack-sm" style={{ paddingLeft: 18 }}>
            <li>기업 회원으로 가입하고 회사 정보를 등록합니다.</li>
            <li>운영자가 회사를 확인하면 공고를 게시할 수 있습니다.</li>
            <li>지원이 들어오면 알림을 받고, 보드에서 픽합니다.</li>
          </ol>
          <div className="divider" />
          <Link to="/signup" className="btn btn-primary btn-md">기업 회원으로 시작</Link>
        </Card>
      </Section>
    </Page>
  )
}
