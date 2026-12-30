// /biz/company 회사 정보 등록·수정
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api'
import { ymd } from '@/lib/format'
import { Button, Card, ErrorBox, Field, Input, KV, Loading, Page, Pill, Select, TextArea, useToast } from '@/ui'
import type { Company } from '@/types'
import { hasPass, notifyAdmins } from '../lib'
import { useCompany } from '../useCompany'

const KINDS: Company['kind'][] = ['시공사', '설계사', '협력사', '엔지니어링', '기타']
const BIZ_NO = /^\d{3}-\d{2}-\d{5}$/
/** 숫자만 받아 000-00-00000 모양으로 */
const formatBizNo = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 10)
  return [d.slice(0, 3), d.slice(3, 5), d.slice(5)].filter(Boolean).join('-')
}

export function CompanyInfo() {
  const { user, company, loading, error, reload } = useCompany()
  const nav = useNavigate()
  const toast = useToast()
  const [f, setF] = useState({ name: '', biz_no: '', kind: '협력사' as Company['kind'], manager_name: '', intro: '' })
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (company) setF({ name: company.name, biz_no: company.biz_no, kind: company.kind, manager_name: company.manager_name, intro: company.intro })
    else if (user) setF((x) => ({ ...x, manager_name: x.manager_name || user.name }))
  }, [company?.id, user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Page title="회사 정보" narrow><Loading /></Page>
  if (error && !company) return <Page title="회사 정보" narrow><ErrorBox message={error} onRetry={reload} /></Page>

  const errs = {
    name: f.name.trim().length < 2 ? '회사명을 2자 이상 입력해 주세요.' : null,
    biz_no: BIZ_NO.test(f.biz_no) ? null : '사업자등록번호 10자리를 000-00-00000 형식으로 입력해 주세요.',
    manager_name: f.manager_name.trim() ? null : '담당자 이름을 입력해 주세요.',
  }
  const invalid = !!(errs.name || errs.biz_no || errs.manager_name)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  async function save() {
    setTouched(true)
    if (invalid || !user) return
    setBusy(true); setErr(null)
    try {
      const body = { name: f.name.trim(), biz_no: f.biz_no, kind: f.kind, manager_name: f.manager_name.trim(), intro: f.intro.trim() }
      if (!company) {
        await api.db.insert('companies', { ...body, owner_id: user.id, verified: 'pending', reject_reason: null, talent_pass_until: null })
        await notifyAdmins('새 회사 심사 요청', `${body.name} (${body.biz_no})`, '/admin/companies')
        toast('회사를 등록했습니다. 심사 결과를 알림으로 알려 드립니다.')
        reload(); nav('/biz')
      } else if (company.verified === 'rejected') {
        await api.db.update('companies', company.id, { ...body, verified: 'pending', reject_reason: null })
        await notifyAdmins('회사 재심사 요청', `${body.name} (${body.biz_no})`, '/admin/companies')
        toast('다시 심사를 요청했습니다.')
        reload()
      } else {
        // 승인된 회사가 회사명·사업자번호를 바꾸면 다시 확인이 필요하다
        const core = body.name !== company.name || body.biz_no !== company.biz_no
        const recheck = core && company.verified === 'approved'
        await api.db.update('companies', company.id, recheck ? { ...body, verified: 'pending' } : body)
        if (recheck) await notifyAdmins('회사 정보 변경 재심사', `${body.name} (${body.biz_no})`, '/admin/companies')
        toast(recheck ? '저장했습니다. 회사명·사업자번호가 바뀌어 다시 심사합니다.' : '저장했습니다.')
        reload()
      }
    } catch (e) {
      setErr((e as Error).message || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally { setBusy(false) }
  }

  const coreChanged = !!company && company.verified === 'approved' && (f.name.trim() !== company.name || f.biz_no !== company.biz_no)

  return (
    <Page title="회사 정보" sub={company ? '공고에 표시되는 회사 정보입니다.' : '회사를 등록하면 운영자가 확인한 뒤 공고를 게시할 수 있습니다.'} narrow>
      <div className="stack">
      {company && (
        <Card className="stack">
          <KV items={[
            ['심사 상태', company.verified === 'approved' ? <Pill tone="ok">승인</Pill> : company.verified === 'pending' ? <Pill tone="warn">심사 중</Pill> : <Pill tone="bad">반려</Pill>],
            ['인재풀 열람권', hasPass(company) ? `${ymd(company.talent_pass_until)} 까지` : '없음'],
          ]} />
          {company.verified === 'rejected' && (
            <div className="errorbox" role="alert"><span><b>반려 사유</b> · {company.reject_reason || '사유가 적혀 있지 않습니다.'} 아래 내용을 고친 뒤 재심사를 요청해 주세요.</span></div>
          )}
          {company.verified === 'pending' && <div className="box box-beam small">심사 중입니다. 보통 영업일 1일 안에 결과를 알려 드립니다.</div>}
        </Card>
      )}

      <Card className="form">
        <Field label="회사명" error={touched ? errs.name : null}>
          <Input id="co-name" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="예: 예시건설 BIM센터" />
        </Field>
        <div className="form-row">
          <Field label="사업자등록번호" hint="숫자 10자리. 자동으로 000-00-00000 형식이 됩니다." error={touched || f.biz_no.length >= 12 ? errs.biz_no : null}>
            <Input id="co-bizno" inputMode="numeric" value={f.biz_no} onChange={(e) => set('biz_no', formatBizNo(e.target.value))} placeholder="000-00-00000" />
          </Field>
          <Field label="유형">
            <Select id="co-kind" options={KINDS} value={f.kind} onChange={(e) => set('kind', e.target.value as Company['kind'])} />
          </Field>
        </div>
        <Field label="담당자명" error={touched ? errs.manager_name : null}>
          <Input id="co-manager" value={f.manager_name} onChange={(e) => set('manager_name', e.target.value)} />
        </Field>
        <Field label="회사 소개" hint="인력이 공고에서 보는 한두 문장.">
          <TextArea id="co-intro" value={f.intro} onChange={(e) => set('intro', e.target.value)} placeholder="예: 반도체·하이테크 현장 BIM 수행사" />
        </Field>
        {coreChanged && <div className="box small">회사명이나 사업자등록번호를 바꾸면 다시 심사합니다. 심사 중에는 새 공고 심사 요청이 막힙니다.</div>}
        {err && <ErrorBox message={err} />}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button id="co-save" onClick={save} disabled={busy}>
            {busy ? '저장 중' : !company ? '등록하고 심사 요청' : company.verified === 'rejected' ? '수정하고 재심사 요청' : '저장'}
          </Button>
        </div>
      </Card>
      </div>
    </Page>
  )
}
