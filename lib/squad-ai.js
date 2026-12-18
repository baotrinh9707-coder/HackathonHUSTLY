import { geminiModels } from './cv-reader.js';
import { PeopleError } from './people-store.js';

const squadSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'roleFit', 'strengths', 'gapWarning'],
  properties: {
    summary: { type: 'string' },
    roleFit: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'role', 'contribution'],
        properties: {
          name: { type: 'string' },
          role: { type: 'string' },
          contribution: { type: 'string' },
        },
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    gapWarning: { type: 'string' },
  },
};

const instructions = [
  'Bạn là cố vấn ghép đội thi trên hustlyspace. Dữ liệu đầu vào là thông tin cuộc thi, vai trò người dùng và các thành viên gợi ý.',
  'Không bịa thêm kỹ năng hay kinh nghiệm ngoài dữ liệu đã cho.',
  'Hãy phân tích ngắn gọn bằng tiếng Việt vì sao tổ hợp đội hình bổ trợ này phù hợp với thể lệ và chủ đề cuộc thi.',
  'Trả về JSON đúng schema: summary (2-3 câu tổng quan), roleFit (mỗi người 1 câu về đóng góp cụ thể), strengths (2-3 điểm mạnh nổi bật), gapWarning (1 lưu ý ngắn về kỹ năng/khâu cần bổ sung nếu có).',
].join(' ');

export async function analyzeSquadWithGemini(payload, { key, fetchImpl = fetch, clientSignal } = {}) {
  if (!key) throw new PeopleError(503, 'Chưa cấu hình GEMINI_API_KEY trên server.');
  if (!payload?.contest?.title || !Array.isArray(payload?.members) || !payload.members.length) {
    throw new PeopleError(400, 'Thiếu thông tin cuộc thi hoặc danh sách thành viên gợi ý.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timeout')), 20_000);
  const onAbort = () => controller.abort(clientSignal.reason);
  clientSignal?.addEventListener('abort', onAbort, { once: true });

  const inputPayload = {
    contest: {
      title: String(payload.contest.title).slice(0, 160),
      type: String(payload.contest.type ?? '').slice(0, 80),
      category: String(payload.contest.category ?? '').slice(0, 80),
      team: String(payload.contest.team ?? '').slice(0, 40),
      summary: String(payload.contest.summary ?? '').slice(0, 500),
    },
    myRole: String(payload.myRole ?? 'tech').slice(0, 40),
    mySkills: Array.isArray(payload.mySkills) ? payload.mySkills.slice(0, 12) : [],
    members: payload.members.slice(0, 5).map(m => ({
      name: String(m.name ?? '').slice(0, 80),
      role: String(m.role ?? '').slice(0, 40),
      headline: String(m.headline ?? '').slice(0, 120),
      skills: Array.isArray(m.skills) ? m.skills.slice(0, 8) : [],
      interests: Array.isArray(m.interests) ? m.interests.slice(0, 6) : [],
    })),
  };

  try {
    let response;
    for (const model of geminiModels) {
      response = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: instructions,
          input: [{ type: 'text', text: JSON.stringify(inputPayload) }],
          response_format: { type: 'text', mime_type: 'application/json', schema: squadSchema },
        }),
      });
      if (![429, 500, 502, 503, 504].includes(response.status)) break;
    }

    if (!response?.ok) {
      throw new PeopleError(502, 'Gemini tạm thời không phản hồi phân tích đội hình.');
    }
    const envelope = await response.json();
    let raw = '';
    if (Array.isArray(envelope?.steps)) {
      raw = envelope.steps
        .filter(step => step.type === 'model_output')
        .flatMap(step => step.content ?? [])
        .filter(part => part.type === 'text')
        .map(part => part.text)
        .join('');
    } else if (Array.isArray(envelope?.outputs)) {
      raw = envelope.outputs.findLast(item => item.type === 'text')?.text ?? '';
    }
    const jsonText = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    if (!jsonText) throw new PeopleError(502, 'Gemini không trả về dữ liệu phân tích hợp lệ.');
    const parsed = JSON.parse(jsonText);
    if (typeof parsed.summary !== 'string' || !Array.isArray(parsed.roleFit)) {
      throw new PeopleError(502, 'Định dạng phân tích từ Gemini không hợp lệ.');
    }
    return parsed;
  } catch (error) {
    if (error instanceof PeopleError) throw error;
    if (clientSignal?.aborted) throw new PeopleError(499, 'Đã hủy phân tích đội hình.');
    if (controller.signal.aborted) throw new PeopleError(504, 'Gemini phản hồi quá lâu.');
    throw new PeopleError(502, 'Không thể kết nối Gemini để phân tích đội hình.');
  } finally {
    clearTimeout(timer);
    clientSignal?.removeEventListener('abort', onAbort);
  }
}
