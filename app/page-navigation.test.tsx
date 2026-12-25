import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { PageNavigation } from './page-navigation';

const items = [
  { id: 'about', title: 'about' },
  { id: 'connect', title: 'connect' },
] as const;
let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
const flush = () =>
  act(() => {
    const pending = [...frames.keys()];
    for (const id of pending) {
      const frame = frames.get(id);
      frames.delete(id);
      frame?.(0);
    }
  });
const scroll = (y: number) => {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  fireEvent.scroll(window);
  flush();
};
const mount = (
  sections: readonly {
    id: string;
    sidebarTitle?: string;
    title: string;
  }[] = items
) => {
  render(
    <main>
      <PageNavigation items={sections} />
      {sections.map(s => (
        <section id={s.id} key={s.id} />
      ))}
    </main>
  );
  flush();
};

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
  });

const getNavigationControls = () => {
  const toggle = screen.getByRole('button', { name: /on this page/u });
  const navigations = screen.getAllByRole('navigation', {
    name: 'page sections',
  });
  const mobileNav = navigations.find(nav => nav.contains(toggle));
  const desktopNav = navigations.find(nav => nav !== mobileNav);
  if (!mobileNav || !desktopNav) {
    throw new Error('Expected desktop and mobile navigation landmarks');
  }
  const setMode = (mode: 'desktop' | 'mobile') => {
    mobileNav.style.display = mode === 'mobile' ? 'block' : 'none';
    desktopNav.style.display = mode === 'desktop' ? 'block' : 'none';
  };
  return { desktopNav, mobileNav, setMode, toggle };
};

const createObserverStub = <T,>(listeners: Map<T, Set<Element>>) =>
  class {
    notify: T;
    constructor(notify: T) {
      this.notify = notify;
    }
    observe(target: Element) {
      const targets = listeners.get(this.notify) ?? new Set<Element>();
      targets.add(target);
      listeners.set(this.notify, targets);
    }
    disconnect() {
      listeners.delete(this.notify);
    }
  };

const notifyResize = (
  listeners: ReadonlyMap<ResizeObserverCallback, ReadonlySet<Element>>,
  target: Element
) =>
  act(() => {
    const pending = [...listeners.entries()];
    for (const [notify, targets] of pending) {
      if (targets.has(target)) {
        notify([{ target } as ResizeObserverEntry], {} as ResizeObserver);
      }
    }
  });

const notifyIntersection = (
  listeners: ReadonlyMap<IntersectionObserverCallback, ReadonlySet<Element>>,
  target: Element,
  states: readonly boolean[]
) =>
  act(() => {
    const pending = [...listeners.entries()];
    for (const [notify, targets] of pending) {
      if (targets.has(target)) {
        notify(
          states.map(isIntersecting => ({ isIntersecting, target }) as IntersectionObserverEntry),
          {} as IntersectionObserver
        );
      }
    }
  });

describe(PageNavigation, () => {
  beforeEach(() => {
    sessionStorage.removeItem('page-navigation-reload');
    frames = new Map();
    nextFrame = 0;
    window.history.replaceState(null, '', '/?demo=1');
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 3000,
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      nextFrame += 1;
      const id = nextFrame;
      frames.set(id, callback);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      frames.delete(id);
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBounds(
      this: HTMLElement
    ) {
      return new DOMRect(0, (this.id === 'connect' ? 2400 : 600) - window.scrollY, 500, 200);
    });
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
    } as MediaQueryList);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('activates the first section and back to top together, in both directions', () => {
    mount();
    expect(document.querySelector('[aria-current]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'back to top' })).toBeNull();
    scroll(349);
    expect(document.querySelector('[aria-current]')).toBeNull();
    scroll(350);
    expect(document.querySelector('[aria-current]')?.textContent).toContain('about');
    expect(screen.getByRole('button', { name: 'back to top' })).toBeTruthy();
    scroll(349);
    expect(document.querySelector('[aria-current]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'back to top' })).toBeNull();
  });

  it('keeps URL changes explicit and preserves search parameters', () => {
    mount();
    scroll(1800);
    expect(window.location.hash).toBe('');
    fireEvent.click(screen.getByRole('link', { name: 'connect' }));
    expect(window.location.hash).toBe('#connect');
    expect(window.scrollTo).toHaveBeenCalledWith({
      behavior: 'smooth',
      top: expect.any(Number),
    });
    fireEvent.click(screen.getByRole('button', { name: 'back to top' }));
    expect(window.location.href).toContain('/?demo=1');
    expect(window.location.hash).toBe('');
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'smooth',
      top: 0,
    });
  });

  it('dismisses the disclosure on an outside press', () => {
    mount();
    const toggle = screen.getByRole('button', { name: /on this page/u });
    fireEvent.click(toggle);
    expect(screen.getByRole('dialog', { name: 'page sections' })).toBeDefined();
    fireEvent.pointerDown(document.body);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('returns to the top without animation when reduced motion is enabled', () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
    } as MediaQueryList);
    mount();
    scroll(500);
    fireEvent.click(screen.getByRole('button', { name: 'back to top' }));
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: 0,
    });
  });

  it('aligns an initial fragment and does not override history scroll restoration', () => {
    window.history.replaceState(null, '', '/?demo=1#connect');
    mount();
    expect(window.scrollTo).toHaveBeenCalledWith({
      behavior: 'instant',
      top: 2000,
    });
    vi.mocked(window.scrollTo).mockClear();
    scroll(500);
    window.history.replaceState({ pageNavigationScrollY: 500 }, '', '/?demo=1#connect');
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'instant',
      top: 500,
    });
    expect(document.querySelector('[aria-current]')?.textContent).toContain('about');
  });

  it.each([null, { pageNavigationScrollY: '500' }, { pageNavigationScrollY: Number.NaN }])(
    'aligns a new native fragment after popstate with state %j',
    state => {
      mount();
      window.history.replaceState(state, '', '/?demo=1#connect');
      fireEvent.popState(window);
      fireEvent(window, new HashChangeEvent('hashchange'));
      flush();
      expect(window.scrollTo).toHaveBeenLastCalledWith({
        behavior: 'instant',
        top: 2000,
      });
    }
  );

  it('preserves native traversal without saved state and aligns the next fresh fragment', () => {
    const navigation = new EventTarget();
    const remove = vi.spyOn(navigation, 'removeEventListener');
    vi.stubGlobal('navigation', navigation);
    mount();
    scroll(500);
    window.history.replaceState(null, '', '/?demo=1#connect');
    const traverse = new Event('navigate');
    Object.assign(traverse, {
      destination: { url: window.location.href },
      navigationType: 'traverse',
    });
    act(() => {
      navigation.dispatchEvent(traverse);
    });
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    expect(window.scrollTo).not.toHaveBeenCalled();
    window.history.replaceState(null, '', '/?demo=1#about');
    const push = new Event('navigate');
    Object.assign(push, {
      destination: { url: window.location.href },
      navigationType: 'push',
    });
    act(() => {
      navigation.dispatchEvent(push);
    });
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'instant',
      top: 600,
    });
    cleanup();
    expect(remove).toHaveBeenCalledWith('navigate', expect.any(Function));
  });

  it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
    'late load preserves reading after %s',
    event => {
      window.history.replaceState({ pageNavigationScrollY: 500 }, '', '/#connect');
      mount();
      fireEvent(window, new Event(event));
      scroll(800);
      vi.mocked(window.scrollTo).mockClear();
      fireEvent.load(window);
      flush();
      expect(window.scrollTo).not.toHaveBeenCalled();
    }
  );

  it('late load does not repeat explicit navigation', () => {
    mount();
    fireEvent.click(screen.getByRole('link', { name: 'connect' }));
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.load(window);
    flush();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('unmount cancels pending initialization and geometry frames', () => {
    window.history.replaceState({ pageNavigationScrollY: 500 }, '', '/');
    const view = render(<PageNavigation items={items} />);
    fireEvent.scroll(window);
    view.unmount();
    flush();
    fireEvent.load(window);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });

  it('reveals the active link on list resize', () => {
    const callbacks = new Map<ResizeObserverCallback, Set<Element>>();
    vi.stubGlobal('ResizeObserver', createObserverStub(callbacks));
    mount();
    scroll(1800);
    const link = screen.getByRole('link', { name: 'connect' });
    const list = link.closest('ul') as HTMLElement;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds(
      this: HTMLElement
    ) {
      if (this === list) {
        return new DOMRect(0, 0, 200, 50);
      }
      if (this === link) {
        return new DOMRect(0, 80, 200, 40);
      }
      return new DOMRect(0, (this.id === 'connect' ? 2400 : 600) - window.scrollY, 500, 200);
    });
    expect(link.getAttribute('aria-current')).toBe('location');
    notifyResize(callbacks, list);
    expect(list.scrollTop).toBe(70);
    cleanup();
    expect(callbacks.size).toBe(0);
  });

  it('restores reading position on reload ahead of an older URL anchor', () => {
    window.history.replaceState({ pageNavigationScrollY: 800 }, '', '/#connect');
    mount();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: 800,
    });
  });

  it('does not save transient native scroll while restoring a history entry', () => {
    mount();
    window.history.replaceState({ pageNavigationScrollY: 800 }, '', '/#connect');
    fireEvent.popState(window);
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 2000,
    });
    fireEvent(window, new Event('scrollend'));
    // oxlint-disable-next-line typescript/no-unsafe-member-access -- Testing untyped browser history.state shape.
    expect(window.history.state.pageNavigationScrollY).toBe(800);
    fireEvent(window, new Event('pagehide'));
    // oxlint-disable-next-line typescript/no-unsafe-member-access -- Testing untyped JSON.parse sessionStorage payload.
    expect(JSON.parse(sessionStorage.getItem('page-navigation-reload') ?? 'null').position).toBe(
      800
    );
    flush();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: 800,
    });
  });

  it('explicit navigation cancels a pending history restoration', () => {
    mount();
    window.history.replaceState({ pageNavigationScrollY: 800 }, '', '/#connect');
    fireEvent.popState(window);
    fireEvent.click(screen.getByRole('link', { name: 'about' }));
    vi.mocked(window.scrollTo).mockClear();
    flush();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('preserves router state and restores saved reading after an entry update', () => {
    window.history.replaceState(
      { framework: 'kept', pageNavigationScrollY: 800 },
      '',
      '/?demo=1#connect'
    );
    const navigation = new EventTarget();
    vi.stubGlobal('navigation', navigation);
    mount();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: 800,
    });
    scroll(1200);
    fireEvent(window, new Event('scrollend'));
    expect(window.history.state).toStrictEqual({
      framework: 'kept',
      pageNavigationScrollY: 1200,
    });
    const traverse = Object.assign(new Event('navigate'), {
      destination: { url: window.location.href },
      navigationType: 'traverse',
    });
    act(() => {
      navigation.dispatchEvent(traverse);
    });
    const replace = Object.assign(new Event('navigate'), {
      destination: { url: window.location.href },
      navigationType: 'replace',
    });
    act(() => {
      navigation.dispatchEvent(replace);
    });
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'instant',
      top: 1200,
    });
  });

  it('restores native fragment reading positions without Navigation API while preserving router state', () => {
    const routerState = { framework: { page: 'home' } };
    window.history.replaceState(routerState, '', '/?demo=1');
    mount();
    window.history.replaceState(null, '', '/?demo=1#connect');
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    scroll(800);
    fireEvent(window, new Event('scrollend'));
    const readingState = window.history.state;
    expect(readingState).toStrictEqual({
      ...routerState,
      pageNavigationScrollY: 800,
    });
    fireEvent.click(screen.getByRole('link', { name: 'about' }));
    window.history.replaceState(readingState, '', '/?demo=1#connect');
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.popState(window);
    fireEvent(window, new HashChangeEvent('hashchange'));
    flush();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'instant',
      top: 800,
    });
    fireEvent(window, new Event('pagehide'));
    expect(JSON.parse(sessionStorage.getItem('page-navigation-reload') ?? 'null')).toStrictEqual({
      position: 800,
      url: window.location.href,
    });
  });

  it.each(['reload', 'navigate'])('uses the tab snapshot only on %s', type => {
    window.history.replaceState(null, '', '/#connect');
    sessionStorage.setItem(
      'page-navigation-reload',
      JSON.stringify({ position: 800, url: window.location.href })
    );
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
      { type },
    ] as PerformanceNavigationTiming[]);
    mount();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: type === 'reload' ? 800 : 2000,
    });
  });

  it('keeps navigation working when session storage is unavailable', () => {
    vi.spyOn(sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    mount();
    scroll(800);
    expect(() => fireEvent(window, new Event('pagehide'))).not.toThrow();
    expect(document.querySelector('[aria-current]')?.textContent).toContain('about');
  });

  it('restores the saved reading position without losing framework history state', () => {
    mount();
    window.history.replaceState(
      { framework: 'kept', pageNavigationScrollY: 500 },
      '',
      '/?demo=1#connect'
    );
    fireEvent.popState(window);
    flush();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      behavior: 'instant',
      top: 500,
    });
    scroll(800);
    fireEvent(window, new Event('scrollend'));
    expect(window.history.state).toStrictEqual({
      framework: 'kept',
      pageNavigationScrollY: 800,
    });
  });

  it('does not intercept modified links or create duplicate history entries', () => {
    mount();
    const push = vi.spyOn(window.history, 'pushState');
    const link = screen.getByRole('link', { name: 'connect' });
    fireEvent.click(link, { ctrlKey: true });
    expect(push).not.toHaveBeenCalled();
    window.history.replaceState(null, '', '/?demo=1');
    fireEvent.click(link);
    fireEvent.click(link);
    expect(push).toHaveBeenCalledOnce();
  });

  it('recomputes restored positions and resize without interaction flags', () => {
    mount();
    scroll(1800);
    expect(document.querySelector('[aria-current]')?.textContent).toContain('connect');
    scroll(500);
    fireEvent.popState(window);
    flush();
    expect(document.querySelector('[aria-current]')?.textContent).toContain('about');
    scroll(200);
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 1600,
    });
    fireEvent.resize(window);
    flush();
    expect(document.querySelector('[aria-current]')?.textContent).toContain('about');
  });

  it('renders nothing when given no navigation items', () => {
    const view = render(<PageNavigation items={[]} />);
    expect(view.container.firstChild).toBeNull();
  });

  it('clears temporary tabindex on pointerdown and blur after navigation', async () => {
    render(
      <main>
        <PageNavigation items={items} />
        {items.map(section => (
          <section id={section.id} key={section.id}>
            <h2>{section.title}</h2>
          </section>
        ))}
      </main>
    );
    flush();
    scroll(500);

    const main = screen.getByRole('main');
    const mainFocus = vi.spyOn(main, 'focus');
    fireEvent.click(screen.getByRole('button', { name: 'back to top' }));
    expect(document.activeElement).toBe(main);
    expect(mainFocus).toHaveBeenCalledWith({ preventScroll: true });
    expect(main.getAttribute('tabindex')).toBe('-1');
    fireEvent.pointerDown(screen.getByRole('heading', { level: 2, name: 'about' }));
    expect(main.getAttribute('tabindex')).toBeNull();

    const toggle = screen.getByRole('button', { name: /on this page/u });
    const triggerScrollIntoView = vi.spyOn(toggle, 'scrollIntoView');
    const heading = screen.getByRole('heading', { level: 2, name: 'connect' });
    const headingFocus = vi.spyOn(heading, 'focus');
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.click(toggle);
    expect(triggerScrollIntoView).toHaveBeenCalledWith({
      behavior: 'instant',
      block: 'nearest',
    });
    const dialog = screen.getByRole('dialog', { name: 'page sections' });
    fireEvent.click(within(dialog).getByRole('link', { name: 'connect' }));
    await flushMicrotasks();
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(window.location.hash).toBe('#connect');
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      top: 2000,
    });
    expect(document.activeElement).toBe(heading);
    expect(headingFocus).toHaveBeenCalledWith({ preventScroll: true });
    expect(heading.getAttribute('tabindex')).toBe('-1');
    act(() => heading.blur());
    expect(heading.getAttribute('tabindex')).toBeNull();
  });

  it('focuses main on back to top except when the open mobile bar fits at the top', async () => {
    render(
      <main>
        <header />
        <PageNavigation items={items} />
        {items.map(section => (
          <section id={section.id} key={section.id} />
        ))}
      </main>
    );
    flush();
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 558,
    });
    scroll(600);

    const main = screen.getByRole('main');
    const header = main.querySelector('header');
    const { desktopNav, mobileNav, toggle } = getNavigationControls();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds(
      this: HTMLElement
    ) {
      if (this === header) {
        return new DOMRect(0, 96 - window.scrollY, 390, 404);
      }
      if (this === mobileNav) {
        return new DOMRect(0, 0, 390, 58);
      }
      return new DOMRect(0, (this.id === 'connect' ? 2400 : 600) - window.scrollY, 500, 200);
    });

    vi.mocked(window.scrollTo).mockClear();
    fireEvent.click(within(desktopNav).getByRole('button', { name: 'back to top' }));
    expect(document.activeElement).toBe(main);
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      top: 0,
    });

    vi.mocked(window.scrollTo).mockClear();
    toggle.focus();
    fireEvent.click(toggle);
    const dialog = screen.getByRole('dialog', { name: 'page sections' });
    const fittingBackToTop = within(dialog).getByRole('button', {
      name: 'back to top',
    });
    fittingBackToTop.focus();
    fireEvent.click(fittingBackToTop);
    await flushMicrotasks();
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(document.activeElement).toBe(toggle);
    expect(main.getAttribute('tabindex')).toBeNull();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      top: 0,
    });

    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 557,
    });
    fireEvent.resize(window);
    flush();
    vi.mocked(window.scrollTo).mockClear();
    fireEvent.click(toggle);
    const shortDialog = screen.getByRole('dialog', { name: 'page sections' });
    const shortBackToTop = within(shortDialog).getByRole('button', {
      name: 'back to top',
    });
    shortBackToTop.focus();
    fireEvent.click(shortBackToTop);
    await flushMicrotasks();
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(document.activeElement).toBe(main);
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      behavior: 'smooth',
      top: 0,
    });
  });

  it('transfers navigation focus across responsive breakpoint changes', async () => {
    const resizeListeners = new Map<ResizeObserverCallback, Set<Element>>();
    const intersectionListeners = new Map<IntersectionObserverCallback, Set<Element>>();
    vi.stubGlobal('ResizeObserver', createObserverStub(resizeListeners));
    vi.stubGlobal('IntersectionObserver', createObserverStub(intersectionListeners));

    mount();
    scroll(500);

    const { desktopNav, mobileNav, setMode, toggle } = getNavigationControls();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds(
      this: HTMLElement
    ) {
      if (this === mobileNav) {
        return new DOMRect(0, 0, 390, 58);
      }
      return new DOMRect(0, (this.id === 'connect' ? 2400 : 600) - window.scrollY, 500, 200);
    });
    const desktopConnect = within(desktopNav).getByRole('link', {
      name: 'connect',
    });
    const desktopConnectFocus = vi.spyOn(desktopConnect, 'focus');
    setMode('desktop');
    notifyResize(resizeListeners, mobileNav);
    expect(document.activeElement).toBe(document.body);

    setMode('mobile');
    notifyResize(resizeListeners, mobileNav);
    expect(document.activeElement).toBe(document.body);
    expect(document.documentElement.style.getPropertyValue('--page-scroll-padding-top')).toBe(
      '58px'
    );

    fireEvent.click(toggle);
    const dialog = screen.getByRole('dialog', { name: 'page sections' });
    within(dialog).getByRole('link', { name: 'connect' }).focus();
    setMode('desktop');
    notifyResize(resizeListeners, mobileNav);
    await flushMicrotasks();
    expect(document.activeElement).toBe(desktopConnect);
    expect(desktopConnectFocus).toHaveBeenCalledWith({ preventScroll: true });
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--page-scroll-padding-top')).toBe(
      '0px'
    );

    setMode('mobile');
    notifyResize(resizeListeners, mobileNav);
    expect(document.activeElement).toBe(toggle);
    expect(document.documentElement.style.getPropertyValue('--page-scroll-padding-top')).toBe(
      '58px'
    );

    scroll(1800);
    desktopConnectFocus.mockClear();
    setMode('desktop');
    notifyResize(resizeListeners, mobileNav);
    expect(document.activeElement).toBe(desktopConnect);
    expect(desktopConnectFocus).toHaveBeenCalledWith({ preventScroll: true });

    setMode('mobile');
    notifyResize(resizeListeners, mobileNav);
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(toggle);
    const openDialog = screen.getByRole('dialog', { name: 'page sections' });
    within(openDialog).getByRole('button', { name: 'back to top' }).focus();
    setMode('desktop');
    notifyIntersection(intersectionListeners, mobileNav, [false]);
    await flushMicrotasks();
    expect(document.activeElement).toBe(
      within(desktopNav).getByRole('button', { name: 'back to top' })
    );
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(intersectionListeners.size).toBe(0);

    cleanup();
    expect(resizeListeners.size).toBe(0);
    expect(document.documentElement.style.getPropertyValue('--page-scroll-padding-top')).toBe('');
  });

  it('closes an offscreen mobile panel without returning focus to the trigger', async () => {
    const intersectionListeners = new Map<IntersectionObserverCallback, Set<Element>>();
    vi.stubGlobal('IntersectionObserver', createObserverStub(intersectionListeners));

    mount();
    const { mobileNav, setMode, toggle } = getNavigationControls();
    setMode('mobile');

    fireEvent.click(toggle);
    const dialog = screen.getByRole('dialog', { name: 'page sections' });
    within(dialog).getByRole('link', { name: 'about' }).focus();

    notifyIntersection(intersectionListeners, mobileNav, [false, true]);
    expect(screen.getByRole('dialog', { name: 'page sections' })).toBeDefined();

    notifyIntersection(intersectionListeners, mobileNav, [true, false]);
    await flushMicrotasks();
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(intersectionListeners.size).toBe(0);
  });

  it('restores navigation focus on focusout when the active nav hides before resize', async () => {
    mount();
    scroll(1800);

    const { desktopNav, setMode, toggle } = getNavigationControls();
    const desktopAbout = within(desktopNav).getByRole('link', {
      name: 'about',
    });
    const desktopConnect = within(desktopNav).getByRole('link', {
      name: 'connect',
    });
    const desktopConnectFocus = vi.spyOn(desktopConnect, 'focus');

    setMode('desktop');
    desktopAbout.focus();
    act(() => desktopAbout.blur());
    expect(document.activeElement).toBe(document.body);

    desktopAbout.focus();
    setMode('mobile');
    act(() => desktopAbout.blur());
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(toggle);
    expect(screen.getByRole('dialog', { name: 'page sections' })).toBeDefined();
    act(() => toggle.blur());
    await flushMicrotasks();
    expect(screen.getByRole('dialog', { name: 'page sections' })).toBeDefined();
    expect(document.activeElement).toBe(document.body);

    toggle.focus();
    setMode('desktop');
    act(() => toggle.blur());
    await flushMicrotasks();
    expect(screen.queryByRole('dialog', { name: 'page sections' })).toBeNull();
    expect(document.activeElement).toBe(desktopConnect);
    expect(desktopConnectFocus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('uses sidebarTitle only in the desktop sidebar while preserving the full accessible name and mobile title', () => {
    mount([
      { id: 'about', title: 'about' },
      {
        id: 'connect',
        sidebarTitle: 'Character limit',
        title: 'Character limit indicator',
      },
    ]);
    scroll(1800);

    const { desktopNav, toggle } = getNavigationControls();
    const desktopLink = within(desktopNav).getByRole('link', {
      name: 'Character limit indicator',
    });

    expect(desktopLink.textContent).toContain('Character limit');
    expect(desktopLink.textContent).not.toContain('indicator');
    expect(desktopLink.getAttribute('aria-label')).toBe('Character limit indicator');
    expect(toggle.textContent).toContain('Character limit indicator');

    fireEvent.click(toggle);
    const mobileDialog = screen.getByRole('dialog', { name: 'page sections' });
    const mobileLink = within(mobileDialog).getByRole('link', {
      name: 'Character limit indicator',
    });

    expect(mobileLink.textContent).toContain('Character limit indicator');
    expect(mobileLink.getAttribute('aria-label')).toBeNull();
  });

  it('tracks sticky state on mobile navigation without leaking it into desktop mode', () => {
    const resizeListeners = new Map<ResizeObserverCallback, Set<Element>>();
    vi.stubGlobal('ResizeObserver', createObserverStub(resizeListeners));

    mount();
    const { mobileNav, setMode } = getNavigationControls();
    const sentinel = mobileNav.previousElementSibling;
    if (!(sentinel instanceof HTMLElement)) {
      throw new TypeError('Expected sentinel element before #mobile-navigation');
    }

    let sentinelTop = 240;
    vi.spyOn(sentinel, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, sentinelTop, 320, 0)
    );

    setMode('mobile');
    notifyResize(resizeListeners, mobileNav);
    expect(mobileNav.dataset['stuck']).toBeUndefined();

    sentinelTop = -12;
    scroll(300);
    expect(mobileNav.dataset['stuck']).toBe('');

    setMode('desktop');
    notifyResize(resizeListeners, mobileNav);
    expect(mobileNav.dataset['stuck']).toBeUndefined();
  });
});
