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
}

