import { draw, escape } from './ui.js';
import { acceptedFiles, docxType, formatDate, geminiReadTimeout, normalizeCv, parseDate, uploadLimit } from './cv.js';

const blankCv = { name: '', headline: '', summary: '', skills: [], interests: [], experience: [] };
const blankEntry = { title: '', detail: '', start: null, end: null, ongoing: false };

function experienceRow(item) {
  return `<fieldset class="experience-row">
    <legend>Kinh nghiệm hoặc dự án</legend>
    <button type="button" class="delete-row quiet" aria-label="Xóa mục kinh nghiệm">${draw('trash-2')}</button>
    <label>Tên dự án hoặc vị trí<input name="title" maxlength="160" required value="${escape(item.title)}"></label>
    <div class="date-pair">
      <label>Bắt đầu<input name="start" placeholder="Tháng/năm" value="${formatDate(item.start)}"></label>
      <label>Kết thúc<input name="end" placeholder="Tháng/năm" value="${formatDate(item.end)}" ${item.ongoing ? 'disabled' : ''}></label>
    </div>
    <label class="check-line"><input type="checkbox" name="ongoing" ${item.ongoing ? 'checked' : ''}> Đang thực hiện</label>
    <label>Mô tả<textarea name="detail" rows="2" maxlength="600">${escape(item.detail)}</textarea></label>
  </fieldset>`;
}

export function mountCvEditor(root, { me, geminiEnabled, saveProfile }) {
  root.innerHTML = `<div class="section-title"><div><h2>CV của tôi</h2><p>Đọc CV, kiểm tra thông tin rồi chọn phần muốn chia sẻ.</p></div></div>
    <div class="editor-layout">
      <section class="pane import-pane"><h3>Nhập CV</h3>
        <p class="hint">Chọn CV để Gemini đọc và tự tạo bản nháp JSON.</p>
        <label class="dropzone">
          <span class="drop-icon">${draw('file-up')}</span><strong>Chọn hoặc kéo CV vào đây</strong>
          <span>PDF, DOCX, PNG, JPEG · tối đa 5 MB</span><small>Có thể nhập lại tệp JSON đã xuất</small>
          <input type="file" id="cv-file" aria-label="Chọn tệp CV" accept=".pdf,.docx,.png,.jpg,.jpeg,.json">
        </label>
        <p id="selected-file" class="file-name"></p>
        <button type="button" class="button primary" id="parse-file" disabled>Đọc bằng Gemini</button>
        <button type="button" class="button" id="cancel-read" hidden>Hủy đọc CV</button>
        <p class="hint">${geminiEnabled ? 'Khi chọn Đọc bằng Gemini, ứng dụng gửi tệp đến Google.' : 'Đặt GEMINI_API_KEY trong tệp .env trên máy chạy server rồi tải lại trang để bật Gemini.'}</p>
        <p class="inline-feedback" id="read-feedback" role="status"></p>
        <details class="sample-options">
          <summary>Dữ liệu mẫu (tùy chọn)</summary>
          <div class="sample-line"><button type="button" class="button" id="sample-cv">Dùng CV mẫu</button><a href="/sample-cv.json" download="cv-mau.json">Tải JSON mẫu</a></div>
        </details>
      </section>
      <form class="pane cv-form">
        <fieldset class="form-fields">
          <h3>Hồ sơ để ghép đội</h3>
          <p id="draft-source" class="draft-source"></p>
          <div class="field-pair">
            <label>Tên hiển thị<input name="name" maxlength="100" required autocomplete="off"></label>
            <label>Vai trò<input name="headline" maxlength="160" placeholder="Ví dụ: Frontend developer"></label>
          </div>
          <label>Giới thiệu<textarea name="summary" rows="3" maxlength="1200"></textarea></label>
          <label>Kỹ năng<input name="skills" required placeholder="Figma, React, Python"></label>
          <label>Lĩnh vực quan tâm<input name="interests" placeholder="EdTech, AI, Product design"></label>
          <p class="hint">Ngăn cách các kỹ năng và lĩnh vực bằng dấu phẩy.</p>
          <h4>Kinh nghiệm và dự án</h4>
          <p class="hint">Mốc thời gian có thể là năm, tháng/năm hoặc ngày/tháng/năm. Phần thiếu được lưu là null trong JSON.</p>
          <div id="experiences"></div>
          <button type="button" class="button compact" id="add-entry">${draw('plus')} Thêm kinh nghiệm</button>
          <details id="json-preview"><summary>Xem dữ liệu JSON</summary><pre></pre><button type="button" class="button compact" id="download-cv">${draw('download')} Tải CV dạng JSON</button></details>
          <h4>Hiển thị và liên hệ</h4>
          <label class="check-line"><input type="checkbox" name="registered"> Tôi đã đăng ký HACK@HUSTLY</label>
          <label class="check-line"><input type="checkbox" name="listed"> Hiển thị hồ sơ để người khác tìm và mời tôi thi cùng</label>
          <label>Email liên hệ<input type="email" maxlength="254" name="email" autocomplete="off" placeholder="ban@example.com"></label>
          <p class="hint">Hai bên cùng chọn Quan tâm mới xem được email của nhau. Khi ẩn hồ sơ, các lời mời và kết nối cũ sẽ được gỡ.</p>
          <p class="inline-feedback" id="save-feedback" role="alert"></p>
          <button class="button primary" type="submit">${draw('check')} Lưu hồ sơ</button>
        </fieldset>
      </form>
    </div>`;

  const find = selector => root.querySelector(selector);
  const form = find('form');
  const fields = form.elements;
  const entries = find('#experiences');
  const readNote = find('#read-feedback');
  const saveNote = find('#save-feedback');
  const fileInput = find('#cv-file');
  const readButton = find('#parse-file');
  const cancelButton = find('#cancel-read');
  const draftSource = find('#draft-source');
  const sampleButton = find('#sample-cv');
  const preview = find('#json-preview');
  let file = null;
  let busy = false;
  let pendingRead = null;
  let retryAt = 0;
  let retryTimer = null;
  let source = me ? 'Hồ sơ đã lưu' : 'Bản nháp nhập tay';

  function showDraft(note = '', warning = false) {
    draftSource.textContent = note ? source + ' · ' + note : source;
    draftSource.classList.toggle('warning', warning);
  }

  function populate(cv) {
    for (const name of ['name', 'headline', 'summary']) fields[name].value = cv[name];
    for (const name of ['skills', 'interests']) fields[name].value = cv[name].join(', ');
    entries.innerHTML = cv.experience.map(experienceRow).join('');
    updatePreview();
  }

  function readForm() {
    const split = name => fields[name].value.split(',').map(tag => tag.trim()).filter(Boolean);
    return normalizeCv({
      name: fields.name.value, headline: fields.headline.value, summary: fields.summary.value,
      skills: split('skills'), interests: split('interests'),
      experience: [...entries.children].map(row => {
        const entry = row.elements;
        return { title: entry.title.value, detail: entry.detail.value, start: parseDate(entry.start.value),
          end: entry.ongoing.checked ? null : parseDate(entry.end.value), ongoing: entry.ongoing.checked };
      }),
    });
  }

  function updatePreview() {
    if (!preview.open) return;
    try { preview.querySelector('pre').textContent = JSON.stringify(readForm(), null, 2); }
    catch (error) { preview.querySelector('pre').textContent = error.message; }
  }

  function fileType() {
    if (!file) return '';
    const ext = file.name.split('.').pop().toLowerCase();
    const inferred = { pdf: 'application/pdf', docx: docxType, png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', json: 'application/json' };
    return acceptedFiles.includes(file.type) ? file.type : (inferred[ext] || file.type);
  }
  function jsonFile() {
    return file && (fileType() === 'application/json' || /\.json$/i.test(file.name));
  }
  function syncControls() {
    fileInput.disabled = sampleButton.disabled = busy;
    find('.form-fields').disabled = busy || retryTimer !== null;
    readButton.disabled = busy || retryTimer !== null || !file || (!jsonFile() && !geminiEnabled);
    readButton.textContent = jsonFile() ? 'Nhập tệp JSON' : 'Đọc bằng Gemini';
    if (!jsonFile() && retryAt) readButton.textContent = 'Thử lại bằng Gemini';
    if (retryTimer !== null) readButton.textContent = 'Đang chờ thử lại…';
    cancelButton.hidden = !pendingRead && retryTimer === null;
    fields.email.required = fields.listed.checked;
    find('#add-entry').disabled = entries.children.length >= 24;
  }
  function clearRetry() {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  function selectFile(selected) {
    if (!selected || busy) return;
    clearRetry();
    file = selected;
    readNote.textContent = '';
    if (file.size === 0 || file.size > uploadLimit || (!jsonFile() && !acceptedFiles.includes(fileType()))) {
      readNote.textContent = 'Chọn tệp PDF, DOCX, PNG, JPEG hoặc JSON có nội dung, tối đa 5 MB.';
      file = null;
    }
    find('#selected-file').textContent = file ? file.name : '';
    showDraft(file ? 'Đã chọn ' + file.name + '. Hãy bấm đọc để cập nhật bản nháp.' : '');
    syncControls();
  }

  async function importCv(mode) {
    const sample = mode === 'sample';
    if (busy || (!sample && !file)) return;
    clearRetry();
    const usesGemini = !sample && !jsonFile();
    const wait = retryAt - Date.now();
    if (usesGemini && wait > 0) {
      retryTimer = setTimeout(() => importCv(mode), wait);
      readNote.textContent = 'Đã hẹn đọc lại sau ' + Math.ceil(wait / 1000) + ' giây. Bạn có thể hủy hoặc chọn tệp khác.';
      showDraft('Chờ đọc lại ' + file.name + '…');
      syncControls();
      return;
    }
    if (usesGemini) retryAt = 0;
    const controller = new AbortController();
    const fileName = file?.name;
    const timer = setTimeout(() => controller.abort(new DOMException('Đã hết thời gian chờ.', 'TimeoutError')), geminiReadTimeout + 5000);
    pendingRead = controller;
    busy = true;
    syncControls();
    readNote.textContent = usesGemini ? 'Đang đọc bằng Gemini. Có thể mất tới 30 giây, gồm các lần thử lại.' : 'Đang đọc CV…';
    showDraft(sample ? 'Đang mở CV mẫu…' : 'Đang đọc ' + fileName + '…');
    try {
      let cv;
      let readSource;
      if (!sample && jsonFile()) {
        try { cv = JSON.parse(await file.text()); }
        catch { throw new Error('Tệp JSON không hợp lệ. Bạn có thể tải JSON mẫu để xem định dạng.'); }
      } else {
        const response = sample ? await fetch('/sample-cv.json', { signal: controller.signal }) : await fetch('/api/people/parse', {
          method: 'POST', headers: { 'Content-Type': fileType() }, body: file, signal: controller.signal,
        });
        const data = await response.json();
        controller.signal.throwIfAborted();
        if (usesGemini && [429, 503].includes(response.status)) {
          const delay = Number(response.headers.get('Retry-After')) * 1000;
          if (Number.isSafeInteger(delay) && delay > 0 && delay < 2 ** 31) retryAt = Date.now() + delay;
        }
        if (!response.ok) throw new Error(data.error || 'Chưa đọc được CV.');
        cv = sample ? data : data.cv;
        readSource = data.source;
      }
      controller.signal.throwIfAborted();
      populate(normalizeCv(cv));
      source = sample ? 'CV mẫu' : 'Đã nhập từ ' + fileName + (readSource === 'gemini' ? ' · Đọc bằng Gemini' : '');
      showDraft();
      saveNote.textContent = '';
      readNote.textContent = 'Đã điền bản nháp. Hãy đối chiếu các mục với CV trước khi lưu.';
    } catch (error) {
      if (pendingRead !== controller) return;
      readNote.textContent = controller.signal.reason?.name === 'TimeoutError'
        ? 'Đã hết thời gian chờ đọc CV. Bạn có thể thử lại hoặc chọn tệp khác.' : error.message;
      showDraft(sample ? 'Chưa mở được CV mẫu.' : 'Chưa nhập được ' + fileName + '. Nội dung hiện tại là bản nháp trước đó.', true);
    } finally {
      clearTimeout(timer);
      if (pendingRead === controller) {
        pendingRead = null;
        busy = false;
        syncControls();
      }
    }
  }

  populate(me?.cv ?? blankCv);
  showDraft();
  fields.listed.checked = me?.listed ?? false;
  fields.registered.checked = me?.registered ?? false;
  fields.email.value = me?.email ?? '';
  syncControls();
  fileInput.addEventListener('change', () => selectFile(fileInput.files[0]));
  const dropzone = find('.dropzone');
  dropzone.ondragover = event => { event.preventDefault(); dropzone.classList.add('dragging'); };
  dropzone.ondragleave = () => dropzone.classList.remove('dragging');
  dropzone.ondrop = event => {
    event.preventDefault();
    dropzone.classList.remove('dragging');
    selectFile(event.dataTransfer.files[0]);
  };
  readButton.onclick = () => importCv('gemini');
  cancelButton.onclick = () => {
    clearRetry();
    pendingRead?.abort();
    pendingRead = null;
    busy = false;
    readNote.textContent = 'Đã hủy đọc CV. Bạn có thể đọc lại hoặc chọn tệp khác.';
    showDraft();
    syncControls();
  };
  window.addEventListener('hashchange', () => {
    if (retryTimer !== null && location.hash !== '#cv') cancelButton.click();
  });
  sampleButton.onclick = () => importCv('sample');
  find('#add-entry').onclick = () => {
    entries.insertAdjacentHTML('beforeend', experienceRow(blankEntry));
    entries.lastElementChild.elements.title.focus();
    syncControls();
    updatePreview();
  };
  entries.onclick = event => {
    const button = event.target.closest('.delete-row');
    if (button) {
      button.closest('fieldset').remove();
      syncControls();
      updatePreview();
    }
  };
  form.oninput = event => {
    if (event.target.name === 'ongoing') {
      const end = event.target.closest('fieldset').elements.end;
      end.disabled = event.target.checked;
      if (end.disabled) end.value = '';
    }
    fields.email.required = fields.listed.checked;
    saveNote.textContent = '';
    updatePreview();
  };
  preview.ontoggle = updatePreview;
  find('#download-cv').onclick = () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(readForm(), null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'cv-dong-doi.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { saveNote.textContent = error.message; }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    try {
      const payload = { cv: readForm(), listed: fields.listed.checked, registered: fields.registered.checked, email: fields.email.value };
      busy = true;
      syncControls();
      saveNote.textContent = 'Đang lưu…';
      await saveProfile(payload);
      saveNote.textContent = 'Đã lưu hồ sơ.';
    } catch (error) { saveNote.textContent = error.message; }
    finally { busy = false; syncControls(); }
  };
}
