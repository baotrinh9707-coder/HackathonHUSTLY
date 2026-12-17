// The same CV contract is used by Gemini, the editor, JSON imports and matching.
const string = { type: 'string' };
const stringList = { type: 'array', items: string };
export const cvLimits = {
  name: 100, headline: 160, summary: 1200, tags: 32, tag: 64,
  experience: 24, title: 160, detail: 600,
};
const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const dateSchema = {
  ...object({
    year: { type: 'integer', minimum: 1000, maximum: 9999 },
    month: { type: ['integer', 'null'], minimum: 1, maximum: 12 },
    day: { type: ['integer', 'null'], minimum: 1, maximum: 31 },
  }),
  type: ['object', 'null'],
};
export const cvSchema = object({
  name: string, headline: string, summary: string, skills: stringList, interests: stringList,
  experience: { type: 'array', items: object({
    title: string, detail: string, start: dateSchema, end: dateSchema, ongoing: { type: 'boolean' },
  }) },
});

export const uploadLimit = 5 * 1024 * 1024;
export const geminiReadTimeout = 30_000;
export const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const acceptedFiles = ['application/pdf', docxType, 'image/jpeg', 'image/png'];

export function fold(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim();
}

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function checkedDate(value) {
  if (value == null) return null;
  const { year, month = null, day = null } = value;
  const integerIn = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (!integerIn(year, 1000, 9999) || (month !== null && !integerIn(month, 1, 12))
      || (day !== null && (month === null || !integerIn(day, 1, daysInMonth(year, month))))) {
    throw new Error('Mốc thời gian không hợp lệ. Hãy kiểm tra ngày, tháng và năm.');
  }
  return { year, month, day };
}

export function formatDate(date) {
  if (!date) return '';
  return [date.day, date.month, date.year].filter(n => n != null).map(n => String(n).padStart(2, '0')).join('/');
}

export function parseDate(text) {
  const parts = /^(?:(?:(\d{1,2})\/)?(\d{1,2})\/)?(\d{4})$/.exec(text.trim());
  if (!text.trim()) return null;
  if (!parts) throw new Error('Nhập năm, tháng/năm hoặc ngày/tháng/năm.');
  return checkedDate({ year: Number(parts[3]), month: parts[2] ? Number(parts[2]) : null, day: parts[1] ? Number(parts[1]) : null });
}

function shortText(value, max) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Một trường văn bản sai định dạng hoặc quá dài.');
  return value.trim();
}

function tags(values) {
  if (!Array.isArray(values) || values.length > cvLimits.tags) throw new Error('Mỗi danh sách được chứa tối đa 32 kỹ năng hoặc lĩnh vực.');
  const distinct = new Map();
  for (const item of values) {
    const label = shortText(item, cvLimits.tag);
    if (label) distinct.set(tagKey(label), label);
  }
  return [...distinct.values()];
}

export function normalizeCv(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('CV cần là một đối tượng JSON.');
  if (!Array.isArray(raw.experience) || raw.experience.length > cvLimits.experience) throw new Error('CV cần danh sách experience với tối đa 24 mục.');
  return {
    name: shortText(raw.name, cvLimits.name), headline: shortText(raw.headline, cvLimits.headline), summary: shortText(raw.summary, cvLimits.summary),
    skills: tags(raw.skills), interests: tags(raw.interests),
    experience: raw.experience.map(item => {
      if (!item || typeof item.ongoing !== 'boolean') throw new Error('Kiểm tra trạng thái đang thực hiện của từng kinh nghiệm.');
      const start = checkedDate(item.start);
      const end = checkedDate(item.end);
      if (item.ongoing && end) throw new Error('Mục đang thực hiện cần để trống ngày kết thúc.');
      if (start && end) {
        const firstStart = Date.UTC(start.year, (start.month ?? 1) - 1, start.day ?? 1);
        const endMonth = end.month ?? 12;
        const lastEnd = Date.UTC(end.year, endMonth - 1, end.day ?? daysInMonth(end.year, endMonth));
        if (firstStart > lastEnd) throw new Error('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
      }
      const title = shortText(item.title, cvLimits.title);
      if (!title) throw new Error('Hãy điền tên cho từng mục kinh nghiệm.');
      return { title, detail: shortText(item.detail, cvLimits.detail), start, end, ongoing: item.ongoing };
    }),
  };
}

const aliases = new Map(Object.entries({
  'react.js': 'react', reactjs: 'react', 'vue.js': 'vue', vuejs: 'vue', 'node.js': 'nodejs',
  js: 'javascript', ts: 'typescript', 'may hoc': 'machine learning', ml: 'machine learning',
  'phan tich du lieu': 'data analytics', 'ux research': 'user research', 'nghien cuu nguoi dung': 'user research',
  'giao duc': 'edtech', 'cong nghe giao duc': 'edtech', 'tri tue nhan tao': 'ai',
}));
function tagKey(label) {
  const key = fold(label).replace(/\s+/g, ' ');
  return aliases.get(key) ?? key;
}

export function compareCvs(left, right) {
  let total = 0;
  let weights = 0;
  const shared = {};
  for (const [field, weight] of [['skills', 70], ['interests', 30]]) {
    const mine = new Set(left[field].map(tagKey));
    const theirs = new Map(right[field].map(label => [tagKey(label), label]));
    shared[field] = [...theirs].filter(([key]) => mine.has(key)).map(([, label]) => label);
    if (mine.size + theirs.size > 0) {
      total += weight * 2 * shared[field].length / (mine.size + theirs.size);
      weights += weight;
    }
  }
  return { score: weights ? Math.round(100 * total / weights) : 0, ...shared };
}
