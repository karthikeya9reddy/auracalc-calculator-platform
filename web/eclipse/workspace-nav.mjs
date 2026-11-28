// Make long instruments navigable without duplicating their form controls.
export function installWorkspaceNavigation() {
  const heading = document.querySelector('.tool-page-heading');
  if (!heading) return;
  const sections = [
    ['.calculator-runtime, #unitConverterRuntime', 'Workspace'],
    ['.tool-method-info', 'Method and sources'],
    ['.converter-directory', 'Browse conversions'],
    ['.tool-field-links', 'Related fields'],
  ].map(([selector, label]) => [document.querySelector(selector), label]).filter(([section]) => section);
  if (sections.length < 2) return;
  const nav = document.createElement('nav');
  nav.className = 'workspace-sections';
  nav.setAttribute('aria-label', 'On this page');
  for (const [section, label] of sections) {
    if (!section.id) section.id = label.toLowerCase().replaceAll(' ', '-');
    const link = document.createElement('a');
    link.href = '#' + section.id;
    link.textContent = label;
    nav.append(link);
  }
  heading.after(nav);
  if (!('IntersectionObserver' in window)) return;
  const links = [...nav.children];
  const refresh = () => {
    const readingLine = innerHeight * .38;
    let current = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i][0].getBoundingClientRect().top <= readingLine) current = i;
    }
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver(refresh, { rootMargin:'-37% 0px -62% 0px' });
  for (const [section] of sections) observer.observe(section);
  refresh();
}

