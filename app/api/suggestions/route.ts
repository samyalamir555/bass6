import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { suggestions } from '@/lib/db/schema'

const ALLOWED_CATEGORIES = new Set([
  'اقتراح محتوى', 'تصحيح خطأ', 'سؤال ديني', 'اقتراح كتاب', 'شكر وتقدير', 'مشكلة تقنية', 'اقتراح عام',
])

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'بيانات الطلب غير صحيحة.' }, { status: 400 })
    const { category, message, website } = body as Record<string, unknown>
    if (typeof website === 'string' && website.length > 0) return NextResponse.json({ ok: true })
    if (typeof category !== 'string' || !ALLOWED_CATEGORIES.has(category)) {
      return NextResponse.json({ error: 'اختر نوع الرسالة من القائمة.' }, { status: 400 })
    }
    if (typeof message !== 'string' || message.trim().length < 5 || message.length > 2000) {
      return NextResponse.json({ error: 'اكتب رسالة بين 5 و2000 حرف.' }, { status: 400 })
    }

    await db.insert(suggestions).values({ id: randomUUID(), category, message: message.trim() })
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'تعذر حفظ الرسالة الآن. حاول مرة أخرى.' }, { status: 503 })
  }
}
