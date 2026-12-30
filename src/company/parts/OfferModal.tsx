// 제안 보내기 모달: 현장 선택(고정도 가능) + 메시지
import { useEffect, useState } from 'react'
import { payRange } from '@/lib/format'
import { Button, Field, Modal, Select, TextArea } from '@/ui'
import type { Site } from '@/types'

export function OfferModal({ open, who, sites, fixedSite, onSend, onClose }: {
  open: boolean
  who: string
  /** 고를 수 있는 내 게시 중 현장 */
  sites: Site[]
  fixedSite?: Site
  onSend: (site: Site, message: string) => Promise<void>
  onClose: () => void
}) {
  const [siteId, setSiteId] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const site = fixedSite ?? sites.find((s) => s.id === siteId) ?? sites[0]
  useEffect(() => {
    if (!open) return
    setBusy(false)
    setMsg('프로필을 보고 연락드립니다. 조건을 확인하시고 관심 있으시면 수락해 주세요.')
  }, [open, who])
  return (
    <Modal open={open} title={`${who} 님에게 제안 보내기`} onClose={onClose}
      footer={<>
        <Button variant="ghost" onClick={onClose}>닫기</Button>
        <Button id="offer-send" disabled={busy || !site || !msg.trim()} onClick={async () => { if (!site) return; setBusy(true); try { await onSend(site, msg.trim()) } finally { setBusy(false) } }}>{busy ? '보내는 중' : '제안 보내기'}</Button>
      </>}>
      <div className="form">
        {fixedSite ? <div className="box small"><b>{fixedSite.title}</b><br />{fixedSite.region} · {payRange(fixedSite)}</div>
          : sites.length === 0 ? <div className="errorbox">게시 중인 현장이 없습니다. 공고가 승인된 뒤에 제안을 보낼 수 있습니다.</div>
          : <Field label="제안할 현장"><Select id="offer-site" value={site?.id ?? ''} onChange={(e) => setSiteId(e.target.value)} options={sites.map((s) => ({ value: s.id, label: `${s.title} · ${payRange(s)}` }))} /></Field>}
        <Field label="메시지" hint="인력에게 그대로 전달됩니다. 연락처는 지원 후 픽하면 열립니다.">
          <TextArea id="offer-msg" value={msg} maxLength={300} onChange={(e) => setMsg(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
