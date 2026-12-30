// /admin/orders 결제·광고: 입금 확인 → 상품 반영, 매출 집계, 광고 중 현장
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { AdTier, Order, ProductKind } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { PRODUCTS, adActive, dday, nowIso, today, won, ymd } from '@/lib/format'
import { Button, Card, Empty, Page, Pill, Section, Stat, Table, Tabs } from '@/ui'
import { HBars, QueryState, addDays, byId, useAct, useTabParam } from '../parts/common'
import { AD_LABEL } from './Sites'

const TABS = ['pending', 'paid', 'cancelled', 'sales', 'ads'] as const
const AD_OF: Partial<Record<ProductKind, AdTier>> = { ad_badge: 'badge', ad_top: 'top', ad_banner: 'banner' }
const INVOICE_DONE = '세금계산서 발행 완료'
const later = (a: string | null | undefined, b: string) => (a && a > b ? a : b)

async function load() {
  const [orders, companies, sites] = await Promise.all([api.db.list('orders', { order: { col: 'created_at', asc: false } }), api.db.list('companies'), api.db.list('sites')])
  return { orders, companies, sites }
}

export default function Orders() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'pending')
  const { busy, act } = useAct()
  const d = q.data

  /** 입금 확인: 주문을 결제 완료로 바꾸고 상품을 실제로 반영한다 */
  const confirmPaid = (o: Order) => act(async () => {
    const company = await api.db.get('companies', o.company_id)
    const tier = AD_OF[o.product]
    let result = ''
    let link = '/biz/billing'
    if (tier) {
      if (!o.site_id) throw new Error('광고할 현장이 지정되지 않은 주문입니다.')
      const site = await api.db.get('sites', o.site_id)
      if (!site) throw new Error('광고할 현장을 찾을 수 없습니다.')
      const until = addDays(later(site.ad_until, today()), o.days)
      await api.db.update('sites', site.id, { ad_tier: tier, ad_until: until })
      result = `"${site.title}" ${AD_LABEL[tier]} 광고가 ${ymd(until)}까지 노출됩니다.`
      link = `/biz/sites/${site.id}`
    } else if (o.product === 'talent_pass') {
      if (!company) throw new Error('기업을 찾을 수 없습니다.')
      const until = addDays(later(company.talent_pass_until, today()), 30)
      await api.db.update('companies', company.id, { talent_pass_until: until })
      result = `인재풀 열람권을 ${ymd(until)}까지 쓸 수 있습니다.`
      link = '/biz/company'
    } else result = `${PRODUCTS[o.product].label} 결제가 처리되었습니다.`
    await api.db.update('orders', o.id, { status: 'paid', paid_at: nowIso() })
    if (company) await notify(company.owner_id, '입금이 확인되었습니다', `${won(o.amount)} · ${result}`, link)
    q.reload()
  }, '입금을 확인하고 상품을 반영했습니다')
  const cancel = (o: Order) => act(async () => {
    await api.db.update('orders', o.id, { status: 'cancelled' })
    const company = await api.db.get('companies', o.company_id)
    if (company) await notify(company.owner_id, '주문이 취소되었습니다', `${PRODUCTS[o.product].label} ${won(o.amount)} 주문이 취소되었습니다.`, '/biz/billing')
    q.reload()
  }, '주문을 취소했습니다')
  const invoiceDone = (o: Order) => act(async () => {
    await api.db.update('orders', o.id, { memo: [o.memo, `${INVOICE_DONE} ${ymd(today())}`].filter(Boolean).join(' / ') }); q.reload()
  }, '세금계산서 발행 완료로 적었습니다')

  let body = null
  if (d) {
    const coMap = byId(d.companies), siteMap = byId(d.sites)
    const count = (s: Order['status']) => d.orders.filter((o) => o.status === s).length
    const rows = d.orders.filter((o) => o.status === tab)
    const paid = d.orders.filter((o) => o.status === 'paid')
    const ads = d.sites.filter(adActive).sort((a, b) => (a.ad_until! < b.ad_until! ? -1 : 1))
    const invoiceTodo = paid.filter((o) => o.tax_invoice && !o.memo.includes(INVOICE_DONE)).length

    const orderTable = (
      rows.length === 0 ? <Empty title={tab === 'pending' ? '입금 확인을 기다리는 주문이 없습니다' : tab === 'paid' ? '결제 완료된 주문이 없습니다' : '취소된 주문이 없습니다'} /> : (
        <Table head={['주문일', '기업', '상품', '대상 현장', '기간', <span>금액</span>, '세금계산서', tab === 'paid' ? '입금 확인일' : '메모', '']}>
          {rows.map((o) => {
            const done = o.memo.includes(INVOICE_DONE)
            return (
              <tr key={o.id}>
                <td className="num a-nowrap">{ymd(o.created_at)}</td>
                <td className="strong">{coMap.get(o.company_id)?.name ?? '-'}</td>
                <td className="a-nowrap">{PRODUCTS[o.product].label}</td>
                <td className="small">{o.site_id ? <Link className="link" to={`/admin/sites?tab=open&id=${o.site_id}`}>{siteMap.get(o.site_id)?.title ?? o.site_id}</Link> : <span className="muted">-</span>}</td>
                <td className="num a-nowrap">{o.product === 'talent_pass' ? '30일' : o.days ? o.days + '일' : '-'}</td>
                <td className="num strong a-nowrap">{won(o.amount)}</td>
                <td className="a-nowrap">{!o.tax_invoice ? <span className="muted">요청 없음</span> : done ? <Pill tone="ok">발행 완료</Pill> : <Pill tone="warn">발행 요청</Pill>}</td>
                <td className="small">{tab === 'paid' ? <span className="num">{ymd(o.paid_at)}</span> : null}{o.memo && <div className="a-sub">{o.memo}</div>}</td>
                <td><div className="a-acts">
                  {o.status === 'pending' && <Button size="sm" disabled={busy} onClick={() => confirmPaid(o)}>입금 확인</Button>}
                  {o.status === 'pending' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm('이 주문을 취소할까요?')) void cancel(o) }}>취소</Button>}
                  {o.status === 'paid' && o.tax_invoice && !done && <Button size="sm" variant="dark" disabled={busy} onClick={() => invoiceDone(o)}>발행 완료</Button>}
                </div></td>
              </tr>
            )
          })}
        </Table>
      )
    )

    let sales = null
    if (tab === 'sales') {
      const months = [...new Set(paid.map((o) => (o.paid_at ?? o.created_at).slice(0, 7)))].sort().reverse()
      const kinds = (Object.keys(PRODUCTS) as ProductKind[]).filter((k) => paid.some((o) => o.product === k))
      const sum = (list: Order[]) => list.reduce((s, o) => s + o.amount, 0)
      sales = paid.length === 0 ? <Empty title="입금 확인된 주문이 아직 없습니다" /> : (
        <>
          <div className="grid3">
            <Stat label="누적 매출" value={won(sum(paid))} hint="VAT 별도" />
            <Stat label="결제 건수" value={paid.length + '건'} />
            <Stat label="세금계산서 발행 대기" value={invoiceTodo + '건'} />
          </div>
          <Section title="월별 매출">
            <Table head={['월', '건수', ...kinds.map((k) => PRODUCTS[k].label), '합계']}>
              {months.map((m) => {
                const list = paid.filter((o) => (o.paid_at ?? o.created_at).slice(0, 7) === m)
                return <tr key={m}><td className="num strong">{m.replace('-', '.')}</td><td className="num">{list.length}</td>{kinds.map((k) => <td key={k} className="num">{won(sum(list.filter((o) => o.product === k)))}</td>)}<td className="num strong">{won(sum(list))}</td></tr>
              })}
            </Table>
          </Section>
          <Section title="상품별 합계">
            <Card><HBars rows={kinds.map((k) => ({ label: PRODUCTS[k].label, value: sum(paid.filter((o) => o.product === k)), right: `${won(sum(paid.filter((o) => o.product === k)))} · ${paid.filter((o) => o.product === k).length}건` }))} /></Card>
          </Section>
        </>
      )
    }
    const adTable = ads.length === 0 ? <Empty title="지금 광고 중인 현장이 없습니다" /> : (
      <Table head={['현장', '기업', '광고', '만료일', '남은 기간', '상태']}>
        {ads.map((s) => (
          <tr key={s.id}>
            <td><Link className="a-title" to={`/admin/sites?tab=${s.status}&id=${s.id}`}>{s.title}</Link></td>
            <td>{coMap.get(s.company_id)?.name ?? '-'}</td>
            <td><Pill tone="beam">{AD_LABEL[s.ad_tier]}</Pill></td>
            <td className="num">{ymd(s.ad_until)}</td>
            <td className="num">{dday(s.ad_until!)}</td>
            <td>{s.status === 'open' ? <Pill tone="ok">게시 중</Pill> : <Pill tone="warn">게시 중 아님</Pill>}</td>
          </tr>
        ))}
      </Table>
    )
    body = (
      <>
        <Tabs tabs={[
          { key: 'pending', label: '입금 대기', count: count('pending') }, { key: 'paid', label: '결제 완료', count: count('paid') }, { key: 'cancelled', label: '취소', count: count('cancelled') },
          { key: 'sales', label: '매출' }, { key: 'ads', label: '광고 중인 현장', count: ads.length },
        ]} value={tab} onChange={setTab} />
        {tab === 'pending' && <p className="small sub" style={{ marginBottom: 10 }}>입금 확인을 누르면 광고는 해당 현장에 바로 노출되고, 열람권은 만료일이 30일 늘어납니다.</p>}
        {tab === 'paid' && invoiceTodo > 0 && <p className="small" style={{ marginBottom: 10, color: 'var(--warn)', fontWeight: 600 }}>세금계산서 발행 요청 {invoiceTodo}건이 남아 있습니다.</p>}
        {tab === 'sales' ? sales : tab === 'ads' ? adTable : orderTable}
      </>
    )
  }
  return <Page title="결제·광고" sub="무통장 입금을 확인하고 상품을 반영합니다."><QueryState q={q}>{body}</QueryState></Page>
}
