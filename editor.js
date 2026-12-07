const storagePrefix = 'academic-lifetime-cashflow-prompt:editor:';
const sources = { shared: null, short: 'prompt/short.md', full: 'prompt/full.md' };

function promptPart(markdown) {
  const sections = markdown.split(/\r?\n---\r?\n/);
  // The first section is usage guidance. Any appendix follows the prompt.
  return (sections[1] ?? sections[0]).trim();
}

function showStatus(message, isError = false) {
  this.status.textContent = message;
  this.status.toggleAttribute('data-error', isError);
}

const editors = Object.fromEntries(Object.keys(sources).map(name => [name, {
  field: document.getElementById('txt-' + name),
  status: document.getElementById('st-' + name),
  save: document.querySelector('[data-save="' + name + '"]'),
  reset: document.querySelector('[data-reset="' + name + '"]'),
  copy: document.querySelector('[data-copy="' + name + '"]'),
  output: document.getElementById('copy-' + name),
  storageKey: storagePrefix + name,
  original: null,
  showStatus,
}]));

function clearCopyOutput(editor) {
  if (editor.output) {
    editor.output.hidden = true;
    editor.output.value = '';
  }
}

function onEdit(editor) {
  editor.showStatus('มีการแก้ไขที่ยังไม่ได้บันทึก');
  if (editor === editors.shared) {
    clearCopyOutput(editors.short);
    clearCopyOutput(editors.full);
  } else {
    clearCopyOutput(editor);
  }
}

async function copyPrompt(editor) {
  const body = editor.field.value;
  if (!body.trim()) {
    editor.showStatus('กรุณาใส่ข้อความพรอมป์ก่อนคัดลอก', true);
    return;
  }
  const shared = editors.shared.field.value.trim();
  const text = shared
    ? body.trimEnd() + '\n\n## ข้อมูลและเงื่อนไขที่ให้ไว้ล่วงหน้า\n\n' +
      'ใช้ข้อมูลด้านล่างในการวิเคราะห์ และถามเฉพาะส่วนที่ยังขาดหรือต้องยืนยัน\n\n' + shared
    : body;
  clearCopyOutput(editor);
  try {
    await navigator.clipboard.writeText(text);
    editor.showStatus('คัดลอกแล้ว นำไปวางในแชต AI ได้เลย');
  } catch {
    editor.output.value = text;
    editor.output.hidden = false;
    editor.output.focus();
    editor.output.select();
    editor.showStatus('เลือกข้อความให้แล้ว กดคัดลอกจากเมนูของเครื่อง');
  }
}

async function initializeEditor(name, source) {
  const editor = editors[name];
  let saved = null;
  try {
    saved = localStorage.getItem(editor.storageKey);
  } catch {
    editor.showStatus('เบราว์เซอร์ปิดการเข้าถึงพื้นที่บันทึก', true);
  }

  try {
    if (source) {
      const response = await fetch(source);
      if (!response.ok) throw new Error('Unable to load ' + source);
      editor.original = promptPart(await response.text());
    } else {
      editor.original = '';
    }
  } catch {
    editor.showStatus('โหลดต้นฉบับไม่สำเร็จ ลองรีเฟรชหน้าเพื่อโหลดอีกครั้ง', true);
  }

  editor.field.value = saved ?? editor.original ?? '';
  editor.field.disabled = false;
  editor.save.disabled = false;
  editor.reset.disabled = editor.original === null;
  if (editor.copy) {
    editor.copy.disabled = false;
    editor.copy.addEventListener('click', () => copyPrompt(editor));
  }

  editor.field.addEventListener('input', () => onEdit(editor));
  editor.save.addEventListener('click', () => {
    try {
      if (editor.field.value === editor.original) {
        localStorage.removeItem(editor.storageKey);
      } else {
        localStorage.setItem(editor.storageKey, editor.field.value);
      }
      editor.showStatus('บันทึกในเบราว์เซอร์นี้แล้ว');
    } catch {
      editor.showStatus('บันทึกในเบราว์เซอร์ไม่สำเร็จ ยังสามารถคัดลอกข้อความได้', true);
    }
  });
  editor.reset.addEventListener('click', () => {
    const question = source
      ? 'คืนพรอมป์ฉบับนี้เป็นต้นฉบับและลบข้อความที่บันทึกไว้หรือไม่'
      : 'ล้างข้อมูลร่วมและลบข้อมูลที่บันทึกไว้หรือไม่';
    if (!window.confirm(question)) return;
    try {
      localStorage.removeItem(editor.storageKey);
    } catch {
      editor.showStatus('ลบข้อความที่บันทึกในเบราว์เซอร์ไม่สำเร็จ', true);
      return;
    }
    editor.field.value = editor.original;
    onEdit(editor);
    editor.showStatus(source ? 'คืนเป็นต้นฉบับแล้ว' : 'ล้างข้อมูลร่วมแล้ว');
  });
}

Object.entries(sources).forEach(([name, source]) => initializeEditor(name, source));

const templateButton = document.getElementById('insert-template');
templateButton.disabled = false;
templateButton.addEventListener('click', () => {
  const editor = editors.shared;
  const template = document.getElementById('template-shared').textContent;
  const prefix = editor.field.value ? editor.field.value + '\n\n' : '';
  editor.field.value = prefix + template;
  editor.field.focus();
  editor.field.setSelectionRange(prefix.length, prefix.length);
  onEdit(editor);
});
