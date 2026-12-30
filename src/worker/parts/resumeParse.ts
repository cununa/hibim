// 붙여넣은 이력서 글에서 경력 기간·툴·공종 후보를 정규식으로 찾는다. 서버 없이 브라우저에서만 동작.
import type { Career, Sector, Trade } from '@/types'
import { CLIENT_TAGS } from '@/types'

export interface ParsedResume { careers: Career[]; tools: string[]; trades: Trade[] }

const PERIOD = /((?:19|20)\d{2})\s*[.\-/년]\s*(\d{1,2})\s*월?\.?\s*(?:~|∼|–|—|-|부터)\s*(?:((?:19|20)\d{2})\s*[.\-/년]\s*(\d{1,2})\s*월?\.?|현재|재직\s*중|진행\s*중|present|now)/gi

const TOOL_WORDS: [RegExp, string][] = [
  [/revit|레빗/i, 'Revit'], [/navis\s*works?|나비스/i, 'Navisworks'], [/auto\s*cad|오토캐드|\bCAD\b|캐드/i, 'AutoCAD'], [/tekla|테클라/i, 'Tekla'],
  [/dynamo|다이나모/i, 'Dynamo'], [/bim\s*360|\bACC\b|autodesk construction cloud/i, 'BIM 360/ACC'], [/infipoints|인피포인트/i, 'InfiPoints'], [/recap|리캡/i, 'ReCap'],
  [/3ds\s*max|맥스/i, '3ds Max'], [/rhino|라이노/i, 'Rhino'], [/unity|유니티/i, 'Unity'], [/smart\s*plant|SP3D/i, 'Smart Plant 3D'],
]
const TRADE_WORDS: [RegExp, Trade][] = [
  [/배관|piping/i, 'MEP 배관'], [/기계|덕트|공조|HVAC/i, 'MEP 기계'], [/전기|electrical|케이블\s*트레이/i, 'MEP 전기'], [/구조|철골|structur/i, '구조'],
  [/간섭|clash/i, '간섭검토'], [/shop\s*drawing|샵\s*드로잉|시공\s*상세/i, 'Shop Drawing'], [/scan\s*to\s*bim|스캔|점군|point\s*cloud/i, 'Scan to BIM'],
  [/코디네이터|coordinator/i, 'BIM 코디네이터'], [/bim\s*매니저|bim\s*manager|BIM\s*총괄/i, 'BIM 매니저'], [/건축\s*(?:bim|모델|설계)|의장|마감/i, '건축'],
]
const SECTOR_WORDS: [RegExp, Sector][] = [
  [/반도체|FAB|팹|클린룸|하이테크/i, '반도체'], [/데이터\s*센터|IDC/i, '데이터센터'], [/플랜트|plant|발전소|정유|화공/i, '플랜트'],
  [/디지털\s*트윈|digital\s*twin/i, '디지털트윈'], [/아파트|오피스|병원|건축|주상복합|물류/i, '건축'],
]
const CLIENT_WORDS: [RegExp, string][] = [[/삼성|samsung/i, '삼성'], [/SK|하이닉스/i, 'SK'], [/LG|엘지/i, 'LG'], [/현대|hyundai/i, '현대'], [/한화|hanwha/i, '한화'], [/해외|베트남|미국|헝가리|말레이시아|인도네시아|폴란드/i, '해외 현장']]

const pad = (n: string) => n.padStart(2, '0')
const firstHit = <T,>(text: string, words: [RegExp, T][]): T | null => words.find(([re]) => re.test(text))?.[1] ?? null

export function parseResume(text: string): ParsedResume {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const careers: Career[] = []
  lines.forEach((line, i) => {
    PERIOD.lastIndex = 0
    const m = PERIOD.exec(line)
    if (!m) return
    const mm = Number(m[2]), tm = m[4] ? Number(m[4]) : 1
    if (mm < 1 || mm > 12 || tm < 1 || tm > 12) return
    const from = `${m[1]}-${pad(m[2])}`
    const to = m[3] ? `${m[3]}-${pad(m[4])}` : null
    if (to && to < from) return
    // 기간을 뺀 같은 줄, 없으면 다음 줄을 설명으로 본다
    let rest = line.replace(m[0], ' ').replace(/^[\s\-·|,:()[\]]+|[\s\-·|,:()[\]]+$/g, '').trim()
    if (!rest && lines[i + 1] && !PERIOD.test(lines[i + 1])) rest = lines[i + 1]
    PERIOD.lastIndex = 0
    const ctx = rest
    const parts = rest.split(/\s*[|/·,]\s*|\s{2,}|\s+-\s+/).map((s) => s.trim()).filter(Boolean)
    const client = firstHit(ctx, CLIENT_WORDS) ?? ''
    careers.push({
      id: 'c' + Date.now().toString(36) + i,
      company: parts[0] ?? '', project: parts[1] ?? '', client: (CLIENT_TAGS as readonly string[]).includes(client) ? client : '',
      sector: firstHit(ctx, SECTOR_WORDS) ?? '기타', role: parts.slice(2).join(' · '),
      from, to, counts_construction: true, counts_bim: /bim|revit|레빗|모델|navis|tekla|간섭|3d/i.test(ctx),
    })
  })
  const tools = TOOL_WORDS.filter(([re]) => re.test(text)).map(([, n]) => n)
  const trades = TRADE_WORDS.filter(([re]) => re.test(text)).map(([, n]) => n)
  return { careers, tools: [...new Set(tools)], trades: [...new Set(trades)] }
}
