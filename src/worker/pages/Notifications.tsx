// 알림 (전 역할 공용)
import { useNavigate } from 'react-router-dom'
import { api } from '@/api'
import type { Notification } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { timeAgo } from '@/lib/format'
import { Button, Card, Empty, ErrorBox, Loading, Page, useToast } from '@/ui'
import { errMsg } from '../parts/data'

export function Notifications() {
  const { user } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const q = useQuery(() => api.db.list('notifications', { eq: { user_id: user!.id }, order: { col: 'created_at', asc: false }, limit: 100 }), [user?.id])
  const items = q.data ?? []
  const unread = items.filter((n) => !n.read)

  async function open(n: Notification) {
    if (!n.read) await api.db.update('notifications', n.id, { read: true }).catch(() => {})
    if (n.link && n.link.startsWith('/')) nav(n.link)
    else q.reload()
  }
  async function readAll() {
    try { await Promise.all(unread.map((n) => api.db.update('notifications', n.id, { read: true }))); toast('모두 읽음으로 바꿨습니다.'); q.reload() }
    catch (e) { toast(errMsg(e, '처리하지 못했습니다. 다시 시도해 주세요.'), 'bad') }
  }

  return (
    <Page narrow title="알림" sub={unread.length ? `안 읽은 알림 ${unread.length}건` : undefined}
      actions={unread.length > 0 ? <Button variant="ghost" size="sm" onClick={readAll}>모두 읽음</Button> : undefined}>
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : items.length === 0 ? (
        <Empty title="알림이 없습니다">지원 결과, 제안, 계약 소식이 여기에 옵니다.</Empty>
      ) : (
        <Card pad={false}>
          {items.map((n) => (
            <button key={n.id} type="button" className={'w-noti' + (n.read ? '' : ' unread')} onClick={() => open(n)}>
              <div className="w-noti-title">{n.title}<span>{timeAgo(n.created_at)}</span></div>
              {n.body && <div className="small sub">{n.body}</div>}
            </button>
          ))}
        </Card>
      )}
    </Page>
  )
}
