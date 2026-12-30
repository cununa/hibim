// Scan to BIM 서비스 소개 (공개). 기업이 스캔을 맡기고, 인력은 스캔 현장을 찾는 입구.
import { Link } from 'react-router-dom'
import { Card, Pill, Section } from '@/ui'

interface Use { title: string; who: string; body: string; out: string }
const USES: Use[] = [
  { title: '오래된 공장 개선 공사', who: '구공장 · 증설 · 리모델링',
    body: '도면이 없거나 도면과 달라진 공장을 스캔해 지금 상태 그대로 BIM을 만듭니다. 개선 설계와 물량 산출을 이 모델 위에서 시작합니다.',
    out: '현황 BIM · 평면·단면도' },
  { title: '기존 공장 디지털 전환', who: '공장 자동화 · 디지털트윈',
    body: '설비, 배관, 통로를 3D로 옮겨 자동화 라인 배치와 물류 동선을 미리 맞춰 봅니다. 디지털트윈의 바탕 데이터가 됩니다.',
    out: '설비 배치 모델 · 점군 뷰어' },
  { title: '주기 스캔 공정 기록', who: '시공 중 현장',
    body: '주 단위, 월 단위로 같은 경로를 스캔해 공정을 날짜별로 남깁니다. 기성 확인과 분쟁 때 증빙으로 씁니다.',
    out: '날짜별 점군 · 진행 비교 보고서' },
  { title: '시공 오차 검토', who: '골조 · 설비 시공 직후',
    body: '설계 모델과 스캔을 겹쳐 어긋난 곳을 색으로 표시합니다. 다음 공종이 들어가기 전에 고칠 곳을 찾습니다.',
    out: '오차 색상도 · 위치별 수치' },
  { title: '장비 반입 · 간섭 사전 검토', who: '장비 교체 · 배관 추가',
    body: '새 장비가 들어갈 길과 새 배관이 지나갈 자리를 스캔 위에서 먼저 확인합니다. 현장에서 자르고 다시 붙이는 일을 줄입니다.',
    out: '반입 경로 검토 · 간섭 목록' },
  { title: '배관 · 덕트 사전 제작 맞춤', who: 'MEP 협력사',
    body: '실제 슬리브, 행거, 기존 배관 위치를 재서 공장 제작 치수에 반영합니다.',
    out: '제작용 치수 · Shop Drawing 바탕' },
  { title: '준공 · 인수인계 기록', who: '마감 전 · 준공 시점',
    body: '천장과 벽이 닫히기 전 매립 배관과 설비 위치를 남깁니다. 준공 도면과 실제가 다른 곳을 줄입니다.',
    out: '준공 점군 · 준공 BIM' },
  { title: '유지관리용 현황 모델', who: '시설 운영팀',
    body: '운영 중인 건물과 공장의 설비 위치를 모델로 정리해 점검, 교체, 공간 관리에 씁니다.',
    out: '시설 관리용 BIM' },
]

const STEPS: [string, string][] = [
  ['준비', '스캔 범위와 필요한 정밀도를 정하고 동선과 기준점 위치를 계획합니다.'],
  ['현장 스캔', '핸드 라이다로 전체를 걸으며 담고, 기준이 되는 구간은 고정형 스캐너로 잡습니다.'],
  ['정합 · 정제', '여러 번 찍은 점군을 하나로 맞추고 사람, 차량, 반사 노이즈를 지웁니다.'],
  ['BIM 변환', '점군에서 구조, 배관, 설비를 Revit 부재로 옮깁니다. 반복 작업은 자동 추출 도구를 씁니다.'],
  ['검증 · 납품', '스캔과 모델의 차이를 다시 재고, 목적에 맞는 형식으로 넘깁니다.'],
]

export function Scan() {
  return (
    <div className="page">
      <div className="w-scan-hero">
        <Pill tone="beam">Scan to BIM</Pill>
        <h1>지어진 그대로 스캔해서, <em>BIM</em>으로.</h1>
        <p className="sub">오래된 공장도, 공사 중인 현장도 됩니다. 핸드 라이다로 빠르게 담고, 고정형 스캐너로 기준을 잡아 오차를 맞춥니다.</p>
        <div className="row wrap" style={{ marginTop: 14 }}>
          <Link to="/biz/start" className="btn btn-md btn-primary">기업으로 시작하고 스캔 문의</Link>
          <Link to="/courses" className="btn btn-md btn-ghost">Scan to BIM 교육 보기</Link>
        </div>
      </div>

      <Section title="이런 일에 씁니다">
        <div className="w-scan-grid">
          {USES.map((u) => (
            <Card key={u.title} className="w-scan-use">
              <div className="small muted">{u.who}</div>
              <h3>{u.title}</h3>
              <p className="small sub">{u.body}</p>
              <div className="tags"><span className="tag tag-blue">{u.out}</span></div>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="장비는 이렇게 나눠 씁니다">
        <div className="grid2">
          <Card>
            <div className="row-between"><h3>핸드 라이다 스캐너</h3><Pill tone="beam">주력</Pill></div>
            <p className="small sub" style={{ marginTop: 6 }}>들고 걸으면서 연속으로 담습니다. 좁은 설비 공간, 배관 사이, 넓은 공장 바닥을 짧은 시간에 끝냅니다. 가동 중인 공장에서 멈추는 시간을 줄입니다.</p>
          </Card>
          <Card>
            <div className="row-between"><h3>고정형 스캐너 (Trimble 등)</h3><Pill tone="blue">기준</Pill></div>
            <p className="small sub" style={{ marginTop: 6 }}>삼각대에 세워 한 자리씩 찍습니다. 시간이 더 걸리지만 mm 단위로 정밀합니다. 기준점과 정밀도가 필요한 구간을 맡습니다.</p>
          </Card>
        </div>
        <div className="box" style={{ marginTop: 12 }}>
          <b className="small">왜 둘을 같이 쓰나</b>
          <p className="small sub" style={{ marginTop: 4 }}>핸드 스캐너만 쓰면 빠르지만 먼 거리에서 오차가 쌓입니다. 고정형으로 잡은 기준에 핸드 스캔을 맞추면 속도는 유지하면서 오차를 관리할 수 있습니다. 필요한 정밀도에 따라 두 장비의 비율을 정하고, 그만큼만 비용을 받습니다.</p>
        </div>
      </Section>

      <Section title="진행 순서">
        <ol className="w-scan-steps">
          {STEPS.map(([t, b], i) => (
            <li key={t}><span className="w-scan-n num">{i + 1}</span><div><b>{t}</b><p className="small sub">{b}</p></div></li>
          ))}
        </ol>
      </Section>

      <Section title="받는 것">
        <div className="tags">
          {['정합된 점군 (E57 · RCP)', 'Revit 모델', '2D 평면 · 단면도', '오차 검토 보고서', '주기 스캔 비교 자료'].map((t) => <span key={t} className="tag tag-mute">{t}</span>)}
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>비용은 면적, 필요한 정밀도, 납품 범위로 정합니다. 스캔 방식과 변환 과정은 더널리의 Scan to BIM 기술 자료를 따릅니다.</p>
      </Section>

      <div className="box box-beam row-between" style={{ marginTop: 24 }}>
        <span className="small">Scan to BIM 경력이 있나요? 스캔 현장은 공종 필터에서 따로 볼 수 있습니다.</span>
        <Link to="/" className="link small" style={{ flexShrink: 0 }}>현장 찾기</Link>
      </div>
    </div>
  )
}
