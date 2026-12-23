const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function ripple(button: HTMLButtonElement, event: MouseEvent) {
  if (reducedMotion.matches) return;
  const rect = button.getBoundingClientRect();
  const x = event.detail ? event.clientX - rect.left : rect.width / 2;
  const y = event.detail ? event.clientY - rect.top : rect.height / 2;
  const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
  const ring = document.createElement('span');
  ring.className = 'copy-ripple';
  ring.setAttribute('aria-hidden','true');
  Object.assign(ring.style, {left:x+'px',top:y+'px',width:2*radius+'px',height:2*radius+'px'});
  button.append(ring);
  const motion = ring.animate([
    { transform:'translate(-50%,-50%) scale(.02)', opacity:.85 },
    { transform:'translate(-50%,-50%) scale(1)', opacity:0 },
  ], {duration:520,easing:'cubic-bezier(.12,.64,.28,1)'});
  void motion.finished.then(() => ring.remove(), () => ring.remove());
}

async function writeClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  Object.assign(field.style,{position:'fixed',inset:'0 auto auto 0',opacity:'0'});
  const active = document.activeElement;
  document.body.append(field);
  field.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
  } finally {
    field.remove();
    if (active instanceof HTMLElement) active.focus({preventScroll:true});
  }
}

export function createCopyControl(source: () => string) {
  const template = document.querySelector<HTMLTemplateElement>('#copy-code-control')!;
  const content = document.importNode(template.content,true);
  const button = content.querySelector<HTMLButtonElement>('[data-copy-code]')!;
  const label = content.querySelector<HTMLElement>('[data-copy-label]')!;
  const status = content.querySelector<HTMLElement>('[data-copy-status]')!;
  let timer = 0;
  let sequence = 0;
  button.addEventListener('click', async event => {
    ripple(button,event);
    const attempt = ++sequence;
    window.clearTimeout(timer);
    button.removeAttribute('data-copy-state');
    label.textContent = '复制代码';
    status.textContent = '';
    try {
      await writeClipboard(source());
      if (attempt !== sequence) return;
      button.dataset.copyState = 'success';
      label.textContent = '已复制';
      status.textContent = '代码已复制到剪贴板';
    } catch {
      if (attempt !== sequence) return;
      button.dataset.copyState = 'error';
      label.textContent = '复制失败';
      status.textContent = '无法访问剪贴板，请选中代码手动复制';
    }
    timer = window.setTimeout(() => {
      button.removeAttribute('data-copy-state');
      label.textContent = '复制代码';
      status.textContent = '';
    }, 2400);
  });
  return content;
}
