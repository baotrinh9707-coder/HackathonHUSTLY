import { read, save, escape as esc, draw } from './ui.js';
import { sitePath } from './data.js';

const params = new URLSearchParams(location.search);
export const member = params.get('member') === '1';
export const admin = member && params.get('admin') === '1';
export const role = admin ? 'admin' : 'member';
export const scoped = key => admin ? key + '-admin' : key;
export const href = (route, options = {}) => sitePath(route, {member, ...options});
export const profilePath = '/user/' + role;
export const localProfile = (id = role) => read(id === 'admin' ? 'portfolio-admin' : 'portfolio', {
  name: id === 'admin' ? 'Minh Anh' : 'Trình Bảo',
  province: id === 'admin' ? '' : 'Hồ Chí Minh',
  tribe: id === 'admin' ? '' : 'Ocea',
  skills: [], competitions: [], projects: [],
});
export const prefs = { language: member ? 'en' : 'vi', ...read(scoped('site-preferences'), {}) };
export const lang = (vi, en) => prefs.language === 'en' ? en : vi;
export const myProjects = () => read(scoped('site-projects'), []);
function events(key) {
  const today = new Date().toLocaleDateString('sv-SE');
  return read(key, []).map(item => ({...item, status: today < item.opens ? 'Upcoming' : today <= item.closes ? 'Open' : today <= item.end ? 'Ongoing' : 'Completed'}));
}
export const ownedEvents = () => events(scoped('hosted-events'));
export const storedEvents = () => [...events('hosted-events-admin'), ...events('hosted-events')];

export function storeChecked(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export async function picture(file) {
  if (!file?.type.startsWith('image/') || file.size > 5 * 1024 * 1024) throw new Error('Chọn ảnh tối đa 5 MB.');
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1200 / image.width, 900 / image.height);
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}

export function avatar(profile) {
  return profile.avatar ? `<img src="${esc(profile.avatar)}" alt="">` : esc(profile.name.charAt(0).toUpperCase());
}

export function showPreferences(dialog, initial = 'Appearance') {
  const draft = { ...prefs };
  const sections = ['Appearance', 'Home feed', 'Notifications', 'Language & region'];
  const labels = ['Giao diện', 'Trang chủ', 'Thông báo', 'Ngôn ngữ và khu vực'];
  const option = (name, label, values) => `<label>${label}<select name="${name}">${Object.entries(values).map(([value, title]) =>
    `<option value="${value}" ${draft[name] === value ? 'selected' : ''}>${title}</option>`).join('')}</select></label>`;
  const check = (key, label) => `<label class="inline-check"><input name="${key}" type="checkbox" ${draft[key] ? 'checked' : ''}>${label}</label>`;
  const panels = [
    () => option('accent', 'Màu nhấn', { white:'White', mint:'Mint', blue:'Blue', pink:'Pink', violet:'Violet', orange:'Orange' }) +
      option('background', 'Nền đầu trang', { default:'Ocean', violet:'Violet', plain:'Đơn sắc' }) +
      option('size', 'Cỡ chữ', { normal:'100%', large:'115%', small:'90%' }) +
      check('compact','Thẻ thu gọn') + check('hideTags','Ẩn thẻ lĩnh vực') + check('reduceMotion','Giảm chuyển động'),
    () => option('sort', 'Sắp xếp mặc định', { default:'Đề xuất', deadline:'Sắp hết hạn', recent:'Mới nhất' }) +
      option('type', 'Loại cuộc thi', {'':'Tất cả', Hackathon:'Hackathon','Case Competition':'Case Competition','Pitch / Startup':'Pitch / Startup','Research / Paper':'Research / Paper'}) +
      check('openOnly','Chỉ hiển thị cuộc thi đang nhận đăng ký'),
    () => check('mute','Tắt thông báo hoạt động') + check('quiet','Tạm ẩn từ 22:00 đến 07:00') +
      option('reminder','Nhắc trước hạn đăng ký', { '3':'3 ngày', '1':'1 ngày', '7':'7 ngày' }),
    () => option('language', 'Ngôn ngữ điều hướng', {vi:'Tiếng Việt', en:'English'}) +
      option('date', 'Ngày trên thẻ cuộc thi', { day:'DD/MM/YYYY', month:'MM/DD/YYYY' }),
  ];
  dialog.innerHTML = `<form class="site-dialog-form" data-form="settings"><header><h2 id="site-dialog-title">${lang('Cài đặt','Settings')}</h2>
    <button type="button" class="site-btn" data-action="close-dialog" aria-label="Đóng">${draw('x')}</button></header>
    <div class="site-actions">${sections.map((name, i) => `<button type="button" class="site-btn" data-panel="${i}">${lang(labels[i],name)}</button>`).join('')}</div>
    <div class="form-stack"></div><button class="site-btn primary">Lưu cài đặt</button></form>`;
  const form = dialog.querySelector('form');
  function panel(index) {
    form.querySelector('.form-stack').innerHTML = panels[index]();
    for (const tab of form.querySelectorAll('[data-panel]')) tab.classList.toggle('primary', Number(tab.dataset.panel) === index);
  }
  form.onclick = event => {
    const tab = event.target.closest('[data-panel]');
    if (tab) panel(Number(tab.dataset.panel));
  };
  form.onchange = ({target}) => { draft[target.name] = target.type === 'checkbox' ? target.checked : target.value; };
  form.onsubmit = event => {
    event.preventDefault();
    save(scoped('site-preferences'), draft);
    location.assign(location.pathname === '/settings/notifications' ? href('/') : location.href);
  };
  panel(sections.indexOf(initial));
  dialog.showModal();
}
