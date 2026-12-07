const storageKey = 'academic-lifetime-cashflow-prompt:editor:shared';
const field = document.getElementById('txt-shared');
const sharedStatus = document.getElementById('st-shared');
const sharedNotice = document.getElementById('shared-in-copy');
const saveButton = document.getElementById('save-shared');
const clearButton = document.getElementById('clear-shared');
const templateButton = document.getElementById('insert-template');
const copyOptions = ['short', 'full'].map(name => ({
  source: 'prompt/' + name + '.md',
  button: document.querySelector('[data-copy="' + name + '"]'),
  status: document.getElementById('st-copy-' + name),
  output: document.getElementById('copy-output-' + name),
}));

function promptPart(markdown) {
  const sections = markdown.split(/\r?\n---\r?\n/);
  // The first section is usage guidance. Any appendix follows the prompt.
  return (sections[1] ?? sections[0]).trim();
}

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.toggleAttribute('data-error', isError);
}

function clearCopyFeedback({ status, output }) {
  output.hidden = true;
  output.textContent = '';
  showStatus(status, '');
}

function onEdit(message = 'มีการแก้ไขที่ยังไม่ได้บันทึก') {
  sharedNotice.hidden = !field.value.trim();
  copyOptions.forEach(clearCopyFeedback);
  showStatus(sharedStatus, message);
}

async function copyPrompt(option, body) {
  copyOptions.forEach(clearCopyFeedback);
  const { status, output } = option;
  const shared = field.value.trim();
  const text = shared
    ? body + '\n\n## ข้อมูลและเงื่อนไขที่ให้ไว้ล่วงหน้า\n\n' +
      'ใช้ข้อมูลด้านล่างในการวิเคราะห์ และถามเฉพาะส่วนที่ยังขาดหรือต้องยืนยัน\n\n' + shared
    : body;

  try {
    await navigator.clipboard.writeText(text);
    showStatus(status, 'คัดลอกแล้ว นำไปวางในแชต AI ได้เลย');
  } catch {
    output.textContent = text;
    output.hidden = false;
    output.focus();
    const range = document.createRange();
    range.selectNodeContents(output);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    showStatus(status, 'เลือกข้อความให้แล้ว กดคัดลอกจากเมนูของเครื่อง');
  }
}

async function initializeCopy(option) {
  try {
    const response = await fetch(option.source);
    if (!response.ok) throw new Error('Unable to load ' + option.source);
    const body = promptPart(await response.text());
    if (!body) throw new Error('Empty prompt in ' + option.source);
    option.button.addEventListener('click', () => copyPrompt(option, body));
    option.button.disabled = false;
  } catch {
    showStatus(option.status, 'โหลดพรอมป์ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง', true);
  }
}

try {
  field.value = localStorage.getItem(storageKey) ?? '';
} catch {
  showStatus(sharedStatus, 'เบราว์เซอร์ปิดการเข้าถึงพื้นที่บันทึก', true);
}
sharedNotice.hidden = !field.value.trim();
field.disabled = false;
saveButton.disabled = false;
clearButton.disabled = false;
templateButton.disabled = false;
copyOptions.forEach(initializeCopy);

field.addEventListener('input', () => onEdit());
saveButton.addEventListener('click', () => {
  try {
    if (field.value) {
      localStorage.setItem(storageKey, field.value);
    } else {
      localStorage.removeItem(storageKey);
    }
    showStatus(sharedStatus, 'บันทึกในเบราว์เซอร์นี้แล้ว');
  } catch {
    showStatus(sharedStatus, 'บันทึกในเบราว์เซอร์ไม่สำเร็จ ยังสามารถคัดลอกข้อความได้', true);
  }
});
clearButton.addEventListener('click', () => {
  if (!window.confirm('ล้างข้อมูลเชิงลึกและลบข้อมูลที่บันทึกไว้หรือไม่')) return;
  try {
    localStorage.removeItem(storageKey);
  } catch {
    showStatus(sharedStatus, 'ลบข้อมูลที่บันทึกในเบราว์เซอร์ไม่สำเร็จ', true);
    return;
  }
  field.value = '';
  onEdit('ล้างข้อมูลแล้ว');
});

templateButton.addEventListener('click', () => {
  const template = document.getElementById('template-shared').textContent;
  const prefix = field.value ? field.value + '\n\n' : '';
  field.value = prefix + template;
  field.focus();
  field.setSelectionRange(prefix.length, prefix.length);
  onEdit();
});
