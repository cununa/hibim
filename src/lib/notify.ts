import { api } from '@/api'

/** 다른 사용자에게 앱 내 알림을 남긴다. (실서버에서는 같은 지점에 카카오 알림톡 발송을 붙인다) */
export async function notify(userId: string, title: string, body: string, link: string) {
  try {
    await api.db.insert('notifications', { user_id: userId, title, body, link, read: false })
  } catch { /* 알림 실패가 본 동작을 막지 않게 */ }
}
