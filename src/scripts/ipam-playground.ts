import type { SandboxSetup } from '@codesandbox/sandpack-client';
import type { SandpackRuntime } from '@codesandbox/sandpack-client/clients/runtime';
import previewHTML from '../demos/ipam-preview.html?raw';
import previewCSS from '../demos/ipam-preview.css?raw';
import { createCopyControl } from './copy-code';

export function setupPlayground(card: HTMLElement) {
  const controls = card.querySelector<HTMLElement>('[data-playground-controls]')!;
  const tabs = [...controls.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const [codePanel, previewPanel] = card.querySelectorAll<HTMLElement>('[role=tabpanel]');
  const source = codePanel.querySelector('textarea')!;
  const [remote, local] = previewPanel.querySelectorAll('iframe');
  const wait = previewPanel.querySelector<HTMLElement>('[data-preview-wait]')!;
  const mode = card.querySelector<HTMLElement>('[data-preview-mode]')!;
  let readCode = () => source.value;
  let measureEditor = () => {};
  let selected = 0;
  let engine: 'sandpack' | 'local' = 'sandpack';
  let client: SandpackRuntime | undefined;
  let starting = false;
  let deadline = 0;
  let run = 0;
  let rendered = '';

  async function enhanceEditor() {
    try {
      const [{ basicSetup, EditorView }, { javascript }, { oneDark }] = await Promise.all([
        import('codemirror'), import('@codemirror/lang-javascript'), import('@codemirror/theme-one-dark'),
      ]);
      if (document.activeElement === source) {
        source.addEventListener('blur', () => { void enhanceEditor(); }, {once:true});
        return;
      }
      const editor = new EditorView({
        doc:source.value,
        parent:codePanel,
        extensions:[basicSetup, javascript(), oneDark, EditorView.contentAttributes.of({
          'aria-label':'编辑子网规划代码', 'aria-multiline':'true', 'inputmode':'text',
        })],
      });
      readCode = () => editor.state.doc.toString();
      measureEditor = () => editor.requestMeasure();
      source.hidden = true;
    } catch {
      // The plain editor uses the same source and remains fully usable.
    }
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    void enhanceEditor();
  }, {rootMargin:'240px'});
  observer.observe(card);

  const theme = matchMedia('(prefers-color-scheme: dark)');
  const colorScheme = () => getComputedStyle(document.documentElement).colorScheme === 'light' ? 'light' : 'dark';
  const signature = () => colorScheme() + '\n' + readCode();
  const style = () => ':root { color-scheme:' + colorScheme() + ' }\n' + previewCSS;
  const html = (entry: string, inlineStyle = '') => previewHTML.replace('__ENTRY__', () => entry)
    .replace('__RUN__',String(run)).replace('__STYLES__',() => inlineStyle);
  const setup = (): SandboxSetup => ({
    template:'parcel', entry:'/index.html', files:{
      '/index.html':{code:html('./index.js')},
      '/index.js':{code:'import "./preview.css";\n'+readCode()},
      '/preview.css':{code:style()},
      '/package.json':{code:'{"name":"s017-subnet-planner","version":"1.0.0","main":"index.html","dependencies":{}}'},
    },
  });

  function useLocal() {
    engine = 'local';
    client?.destroy();
    client = undefined;
    remote.hidden = true;
    remote.removeAttribute('src');
    run++;
    local.srcdoc = html('data:text/javascript;charset=utf-8,' + encodeURIComponent(readCode()).replaceAll("'",'%27'),
      '<style>' + style() + '</style>');
  }

  window.addEventListener('message', event => {
    if (engine !== 'local' || event.source !== local.contentWindow || event.origin !== 'null'
      || event.data?.type !== 'ipam-preview-ready'
      || event.data.run !== String(run)) return;
    local.hidden = false;
    wait.hidden = true;
    mode.textContent = '浏览器本地预览';
  });

  async function render() {
    if (signature() === rendered) return;
    if (engine === 'sandpack' && starting) return;
    rendered = signature();
    wait.hidden = !(remote.hidden && local.hidden);
    run++;
    if (engine === 'local') {
      useLocal();
      return;
    }
    window.clearTimeout(deadline);
    deadline = window.setTimeout(useLocal,5500);
    if (client) {
      client.updateSandbox(setup());
      return;
    }
    try {
      starting = true;
      const { SandpackRuntime } = await import('@codesandbox/sandpack-client/clients/runtime');
      if (engine !== 'sandpack') return;
      rendered = signature();
      client = new SandpackRuntime(remote,setup(),{showLoadingScreen:false,showErrorScreen:true,showOpenInCodeSandbox:false});
      client.listen(message => {
        if (engine !== 'sandpack' || message.type !== 'done') return;
        window.clearTimeout(deadline);
        remote.hidden = false;
        wait.hidden = true;
        mode.textContent = 'Sandpack 实时预览';
      });
    } catch {
      window.clearTimeout(deadline);
      useLocal();
    } finally {
      starting = false;
      if (selected === 1 && rendered !== signature()) void render();
    }
  }

  function show(index: number, focus = false) {
    selected = index;
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    codePanel.hidden = index !== 0;
    previewPanel.hidden = index !== 1;
    if (focus) tabs[index].focus({preventScroll:true});
    if (index === 1) void render();
    else measureEditor();
  }
  for (const [index,tab] of tabs.entries()) {
    tab.addEventListener('click', () => show(index));
    tab.addEventListener('keydown', event => {
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1
        : ['ArrowLeft','ArrowRight'].includes(event.key) ? 1-index : -1;
      if (next < 0) return;
      event.preventDefault();
      show(next,true);
    });
  }
  codePanel.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    show(1,true);
  });
  const refresh = () => { if (selected === 1) void render(); };
  new MutationObserver(refresh).observe(document.documentElement,{attributeFilter:['data-theme']});
  theme.addEventListener('change',refresh);
  card.querySelector('[data-playground-copy]')!.append(createCopyControl(() => readCode()));
  controls.hidden = false;
}
