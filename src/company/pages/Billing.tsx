// /biz/billing 광고·결제: 상품 선택 → 주문(pending). 입금 확인 후 운영자가 적용한다.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { adActive, PRODUCTS, productPrice, won, ymd } from '@/lib/format'
import { Button, Card, Check, Chip, Empty, ErrorBox, Field, KV, Loading, Page, Pill, Section, Select, Table, useToast } from '@/ui'
import type { Company, Order, ProductKind } from '@/types'
import type { Tone } from '@/ui'
import { byId, hasPass, notifyAdmins } from '../lib'
import { CompanyGate } from '../parts/CompanyGate'

const KINDS: ProductKind[] = ['ad_badge', 'ad_top', 'ad_banner', 'talent_pass']
const DAYS = [7, 14, 30]
const ST: Record<Order['status'], [string, Tone]> = { pending: ['입금 확인 중', 'warn'], paid: ['적용 완료', 'ok'], cancelled: ['취소', 'mute'] }
const TIER_LABEL = { badge: '추천 배지', top: '상단 고정', banner: '메인 배너', none: '' } as const

export function Billing() {
  return <CompanyGate>{(c) => <BillingIn company={c} />}</CompanyGate>
}

function BillingIn({ company }: { company: Company }) {
  const toast = useToast()
  const [sp] = useSearchParams()
  const init = sp.get('product') as ProductKind | null
  const [kind, setKind] = useState<ProductKind>(init && KINDS.includes(init) ? init : 'ad_badge')
  const [siteId, setSiteId] = useState(sp.get('site') ?? '')
  const [days, setDays] = useState(14)
  const [tax, setTax] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const q = useQuery(async () => {
    const [sites, orders] = await Promise.all([
      api.db.list('sites', { eq: { company_id: company.id } }),
      api.db.list('orders', { eq: { company_id: company.id }, order: { col: 'created_at', asc: false } }),
    ])
    return { sites, orders }
  }, [company.id])

  const adSites = (q.data?.sites ?? []).filter((s) => s.status === 'open' || s.status === 'review')
  useEffect(() => { if (!siteId && adSites.length) setSiteId(adSites[0].id) }, [adSites.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (q.loading && !q.data) return <Page title="광고·결제"><Loading /></Page>
  if (q.error || !q.data) return <Page title="광고·결제"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const { sites, orders } = q.data
  const siteMap = byId(sites)
  const isPass = kind === 'talent_pass'
  const useDays = isPass ? 30 : days
  const amount = productPrice(kind, useDays)
  const vat = Math.round(amount * 0.1)
  const site = siteMap.get(siteId)
  const blocked = !isPass && !site ? '광고할 현장을 골라 주세요. 게시 중이거나 심사 중인 현장만 고를 수 있습니다.' : null
  const running = sites.filter(adActive)

  async function order() {
    if (blocked) { setErr(blocked); return }
    setBusy(true); setErr(null)
    try {
      await api.db.insert('orders', { company_id: company.id, site_id: isPass ? null : siteId, product: kind, days: useDays, amount, status: 'pending', tax_invoice: tax, memo: '', paid_at: null })
      await notifyAdmins('새 주문', `${company.name} · ${PRODUCTS[kind].label} ${useDays}일 · ${won(amount)}${tax ? ' · 세금계산서 요청' : ''}`, '/admin/orders')
      toast('주문했습니다. 입금 안내를 알림으로 보내 드립니다.')
      q.reload()
    } catch (e) {
      setErr((e as Error).message || '주문하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally { setBusy(false) }
  }

  return (
    <Page title="광고·결제" sub="공고를 더 많이 보이게 하거나, 인재풀에서 먼저 제안합니다.">
      <Section title="적용 중">
        {running.length === 0 && !hasPass(company) ? <Empty title="적용 중인 상품이 없습니다" /> : (
          <Card pad={false}>
            {running.map((s) => (
              <div key={s.id} className="b-list-row"><span className="grow"><Pill tone="beam">{TIER_LABEL[s.ad_tier]}</Pill> {s.title}</span><span className="small muted num">{ymd(s.ad_until)} 까지</span></div>
            ))}
            {hasPass(company) && <div className="b-list-row"><span className="grow"><Pill tone="blue">인재풀 열람권</Pill> 인재 검색과 먼저 제안하기</span><span className="small muted num">{ymd(company.talent_pass_until)} 까지</span></div>}
          </Card>
        )}
      </Section>

      <Section title="상품 고르기">
        <div className="grid4">
          {KINDS.map((k) => (
            <button key={k} type="button" className={'b-product' + (kind === k ? ' on' : '')} aria-pressed={kind === k} data-product={k} onClick={() => setKind(k)}>
              <b>{PRODUCTS[k].label}</b>
              <span className="small sub">{PRODUCTS[k].desc}</span>
              <span className="strong num">{PRODUCTS[k].perDay ? `하루 ${won(PRODUCTS[k].perDay!)}` : `30일 ${won(PRODUCTS[k].flat ?? 0)}`}</span>
            </button>
          ))}
        </div>

        <div style={{ height: 12 }} />
        <Card className="form">
          {!isPass && (
            <div className="form-row">
              {adSites.length === 0 ? <div className="errorbox">광고할 수 있는 현장이 없습니다. 공고를 만들어 심사를 요청한 뒤에 주문해 주세요.</div> : (
                <Field label="광고할 현장">
                  <Select id="bill-site" value={siteId} onChange={(e) => setSiteId(e.target.value)} options={adSites.map((s) => ({ value: s.id, label: s.title + (s.status === 'review' ? ' (심사 중)' : '') }))} />
                </Field>
              )}
              <div className="field"><span className="field-label">기간</span>
                <div className="chips" role="radiogroup" aria-label="기간">{DAYS.map((n) => <Chip key={n} on={days === n} onClick={() => setDays(n)}>{n}일</Chip>)}</div>
              </div>
            </div>
          )}
          {isPass && <p className="small sub">열람권은 30일 단위입니다. 이미 열람권이 있으면 만료일 뒤로 이어서 적용됩니다.</p>}
          <KV items={[
            ['상품', `${PRODUCTS[kind].label} · ${useDays}일`],
            ['금액 (VAT 별도)', <span className="num">{won(amount)}</span>],
            ['부가세 10%', <span className="num">{won(vat)}</span>],
            ['입금할 금액 (VAT 포함)', <span className="b-total" id="bill-total">{won(amount + vat)}</span>],
          ]} />
          <Check label="세금계산서 요청 (회사 정보의 사업자등록번호로 발행)" checked={tax} onChange={setTax} />
          <div className="box small">입금 확인 후 운영자가 적용합니다. 입금 계좌와 방법은 주문 후 알림으로 안내해 드립니다. 광고 기간은 적용한 날부터 셉니다.</div>
          {err && <ErrorBox message={err} />}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button id="bill-order" disabled={busy || (!isPass && adSites.length === 0)} onClick={order}>{busy ? '주문 중' : `${won(amount + vat)} 주문하기`}</Button>
          </div>
        </Card>
      </Section>

      <Section title="주문 내역" right={<span className="muted small">{orders.length}건</span>}>
        {orders.length === 0 ? <Empty title="주문 내역이 없습니다" /> : (
          <Table head={['주문일', '상품', '현장', '기간', '금액(VAT 별도)', '세금계산서', '상태']}>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="num">{ymd(o.created_at)}</td>
                <td className="strong">{PRODUCTS[o.product].label}</td>
                <td>{o.site_id ? siteMap.get(o.site_id)?.title ?? '-' : '-'}</td>
                <td className="num">{o.days}일</td>
                <td className="num">{won(o.amount)}</td>
                <td>{o.tax_invoice ? '요청' : '-'}</td>
                <td><Pill tone={ST[o.status][1]}>{ST[o.status][0]}</Pill></td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </Page>
  )
}
