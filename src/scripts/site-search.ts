const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

export function setupSiteSearch(bar: HTMLElement, closeMenu: () => void) {
  const navigation = bar.querySelector<HTMLElement>('.bar-navigation')!;
  const toggle = bar.querySelector<HTMLButtonElement>('#search-toggle')!;
  const search = bar.querySelector<HTMLElement>('#site-search')!;
  const field = search.querySelector<HTMLFormElement>('form')!;
  const query = search.querySelector<HTMLInputElement>('input')!;
  const close = search.querySelector<HTMLButtonElement>('#search-close')!;
  const caption = search.querySelector<HTMLElement>('.site-search-caption')!;
  const panel = search.querySelector<HTMLElement>('.site-search-panel')!;
  const entries = [...search.querySelectorAll<HTMLElement>('[data-search-terms]')].map(row => ({
    row,
    link: row.querySelector<HTMLAnchorElement>('a')!,
    text: normalize(row.dataset.searchTerms ?? ''),
    shortcut: row.hasAttribute('data-shortcut'),
  }));
  let visible: HTMLAnchorElement[] = [];

  function filter() {
    const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
    visible = [];
    for (const {row,link,text,shortcut} of entries) {
      row.hidden = !(terms.length ? terms.every(term => text.includes(term)) : shortcut);
      if (!row.hidden) visible.push(link);
    }
    caption.textContent = !terms.length ? '快速访问' : visible.length ? `${visible.length} 项结果` : '没有匹配的结果，试试其他关键词';
    panel.scrollTop = 0;
  }

  function setOpen(open: boolean, restoreFocus = false) {
    if (open === bar.hasAttribute('data-search-open')) return;
    if (open) {
      const barBounds = bar.getBoundingClientRect(), iconBounds = toggle.getBoundingClientRect();
      const center = iconBounds.left + iconBounds.width / 2 - barBounds.left;
      bar.style.setProperty('--search-origin', center / barBounds.width * 100 + '%');
      closeMenu();
      query.value = '';
      filter();
    }
    bar.toggleAttribute('data-search-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    search.inert = !open;
    navigation.inert = open;
    if (open) query.focus({preventScroll:true});
    else if (restoreFocus) toggle.focus({preventScroll:true});
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false,true));
  query.addEventListener('input', filter);
  field.addEventListener('submit', event => {
    event.preventDefault();
    if (visible.length) visible[0].click();
  });
  search.addEventListener('keydown', event => {
    if (event.isComposing || !['ArrowDown','ArrowUp'].includes(event.key)) return;
    const index = visible.findIndex(link => link === event.target);
    if (event.target !== query && index === -1) return;
    if (!visible.length) return;
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? visible[Math.min(index + 1,visible.length - 1)] : visible[index - 1];
    (next ?? query).focus();
  });
  search.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('.site-search-results a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.pathname === location.pathname && link.hash) {
      setOpen(false);
      const destination = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (destination) {
        destination.setAttribute('tabindex','-1');
        destination.focus({preventScroll:true});
      }
    } else setOpen(false,true);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || !bar.hasAttribute('data-search-open')) return;
    event.preventDefault();
    setOpen(false,true);
  });
  document.addEventListener('click', event => {
    if (!bar.contains(event.target as Node)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!bar.contains(event.target as Node)) setOpen(false);
  });
}
