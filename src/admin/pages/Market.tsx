// /admin/market 시세·통계 (게시 중 현장 기준)
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { Grade, Sector } from '@/types'
import { GRADES, SECTORS } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { profileGrade } from '@/lib/grade'
import { Card, Empty, Page, Pill, Section, Stat, Table } from '@/ui'
import { HBars, Meter, QueryState, median, pct } from '../parts/common'

/** 요구 현장 비율 − 보유 인력 비율이 이만큼(%p) 넘으면 부족 */
const GAP = 10

async function load() {
  const [sites, profiles, courses] = await Promise.all([api.db.list('sites', { eq: { status: 'open' } }), api.db.list('worker_profiles'), api.db.list('courses', { eq: { status: 'open' } })])
  return { sites, profiles, courses }
}

export default function Market() {
  const q = useQuery(load)
  const d = q.data
  let body = null
  if (d) {
    const { sites, profiles, courses } = d
    const cell = (sector: Sector, grade: Grade) => {
      const ps = sites.filter((s) => s.sector === sector).flatMap((s) => s.positions.filter((p) => p.grade === grade))
      const pays = ps.map((p) => p.pay).filter((x) => x > 0)
      return pays.length ? { med: median(pays)!, min: Math.min(...pays), max: Math.max(...pays), n: ps.reduce((s, p) => s + p.headcount, 0) } : null
    }
    const sectors = SECTORS.filter((s) => sites.some((x) => x.sector === s))
    const allPays = sites.flatMap((s) => s.positions.map((p) => p.pay)).filter((x) => x > 0)

    const count = <T extends string>(list: T[]) => { const m = new Map<T, number>(); for (const x of list) m.set(x, (m.get(x) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]) }
    const regions = count(sites.map((s) => (s.overseas ? s.country : s.region.split(' ')[0] || '미입력')))
    const housing = sites.filter((s) => s.benefits.housing !== 'none').length
    const grades = [...GRADES, null].map((g) => ({ g, n: profiles.filter((p) => profileGrade(p) === g).length }))

    // 툴 수요(현장) 대 보유(인력)
    const toolNames = [...new Set([...sites.flatMap((s) => s.tools), ...profiles.flatMap((p) => p.tools.map((t) => t.name))])]
    const tools = toolNames.map((t) => {
      const demand = sites.filter((s) => s.tools.includes(t)).length
      const supply = profiles.filter((p) => p.tools.some((x) => x.name === t)).length
      const dp = pct(demand, sites.length), sp = pct(supply, profiles.length)
      return { t, demand, supply, dp, sp, gap: dp - sp, course: courses.find((c) => c.skills.includes(t)) ?? null }
    }).sort((a, b) => b.gap - a.gap || b.demand - a.demand)
    const short = tools.filter((x) => x.demand > 0 && x.gap >= GAP)

    body = sites.length === 0 && profiles.length === 0 ? <Empty title="집계할 현장과 인력이 아직 없습니다" /> : (
      <>
        <div className="grid4">
          <Stat label="게시 중 현장" value={sites.length + '곳'} hint={`모집 ${sites.reduce((s, x) => s + x.positions.reduce((a, p) => a + p.headcount, 0), 0)}명`} />
          <Stat label="급여 중앙값" value={allPays.length ? `월 ${median(allPays)}만` : '-'} hint="전체 포지션, 숙소 제공 기준" />
          <Stat label="숙소 제공 비율" value={pct(housing, sites.length) + '%'} hint={`${sites.length}곳 중 ${housing}곳`} />
          <Stat label="부족한 기술" value={short.length + '개'} hint={short.slice(0, 3).map((x) => x.t).join(', ') || '없음'} />
        </div>

        <Section title="분야 × 등급 급여 시세" right={<span className="small muted">만원/월 · 중앙값 (최저–최고) · 모집 인원</span>}>
          {sectors.length === 0 ? <Empty title="게시 중인 현장이 없습니다" /> : (
            <div className="a-heat">
              <Table head={['분야', ...GRADES]}>
                {sectors.map((s) => (
                  <tr key={s}>
                    <td className="strong">{s}</td>
                    {GRADES.map((g) => { const c = cell(s, g); return <td key={g} className="a-cell">{c ? <><b>{c.med.toLocaleString('ko-KR')}</b><small>{c.min.toLocaleString('ko-KR')}–{c.max.toLocaleString('ko-KR')} · {c.n}명</small></> : <span className="muted">-</span>}</td> })}
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </Section>

        <div className="a-cols">
          <Section title="지역별 현장 수">
            <Card>{regions.length ? <HBars rows={regions.map(([r, n]) => ({ label: r, value: n }))} unit="곳" /> : <p className="muted small">현장이 없습니다.</p>}</Card>
          </Section>
          <Section title="인력 등급 분포">
            <Card>{profiles.length ? <HBars rows={grades.map((x) => ({ label: x.g ?? '등급 미정', value: x.n, tone: x.g ? 'blue' as const : 'beam' as const, right: `${x.n}명 · ${pct(x.n, profiles.length)}%` }))} /> : <p className="muted small">인력이 없습니다.</p>}</Card>
          </Section>
        </div>

        <Section title="툴 수요와 보유" right={<Link className="link small" to="/admin/courses?tab=courses">교육 과정 관리</Link>}>
          {tools.length === 0 ? <Empty title="집계할 툴이 없습니다" /> : (
            <Table head={['툴', '요구 현장', '보유 인력', '수요 – 보유', '판단', '교육']}>
              {tools.map((x) => (
                <tr key={x.t}>
                  <td className="strong">{x.t}</td>
                  <td><Meter value={x.dp} label={`${x.demand}곳`} /></td>
                  <td><Meter value={x.sp} label={`${x.supply}명`} tone="blue" /></td>
                  <td className={'num ' + (x.gap >= GAP && x.demand > 0 ? 'a-gap' : '')}>{x.gap > 0 ? '+' : ''}{x.gap}%p</td>
                  <td>{x.demand === 0 ? <Pill>수요 없음</Pill> : x.gap >= GAP ? <Pill tone="bad">부족</Pill> : x.gap <= -GAP ? <Pill tone="blue">여유</Pill> : <Pill tone="ok">균형</Pill>}</td>
                  <td className="small">{x.course ? x.course.title : x.demand > 0 && x.gap >= GAP ? <b style={{ color: 'var(--warn)' }}>과정 없음 — 기획 필요</b> : <span className="muted">-</span>}</td>
                </tr>
              ))}
            </Table>
          )}
          <p className="a-sub" style={{ marginTop: 8 }}>요구 현장 비율이 보유 인력 비율보다 {GAP}%p 이상 높으면 부족으로 봅니다.</p>
        </Section>
      </>
    )
  }
  return <Page title="시세·통계" sub="게시 중인 현장과 가입 인력 기준입니다."><QueryState q={q}>{body}</QueryState></Page>
}
