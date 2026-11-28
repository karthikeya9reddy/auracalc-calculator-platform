const modes = ['Inputs', 'Method', 'Example'];

function part(tag, style, text) {
  const element = document.createElement(tag);
  element.className = style;
  if (text) element.textContent = text;
  return element;
}

// The same instrument serves the sticky desktop stage and touch disclosures.
// Changing the selected tool preserves the mode and the focused control.
export function makeToolSpecimen() {
  const stage = part('section', 'tool-specimen');
  const category = part('p', 'specimen-category');
  const title = part('h3', 'specimen-title');
  const stack = part('div', 'specimen-stack');
  stack.setAttribute('aria-hidden', 'true');
  const faces = ['Inputs','Method','Outputs'].map(label => {
    const leaf = part('span', 'specimen-leaf');
    const number = part('b', 'leaf-value');
    leaf.append(part('small', 'leaf-label', label), number);
    stack.append(leaf);
    return number;
  });
  const controls = part('div', 'specimen-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Calculator preview details');
  const content = part('div', 'specimen-detail');
  const link = part('a', 'specimen-open', 'Open calculator ↗');
  let mode = 'Inputs';
  let tool;
  function paint() {
    stage.dataset.mode = mode;
    for (const button of controls.children) button.setAttribute('aria-pressed', String(button.textContent === mode));
    content.replaceChildren();
    if (mode === 'Inputs') {
      const list = part('dl', 'specimen-units');
      for (const input of tool.inputs) {
        list.append(part('dt', '', input.label), part('dd', '', input.acceptedUnits?.join(' · ') || (input.required ? 'Required' : 'Optional')));
      }
      content.append(list);
    } else {
      content.append(part('p', '', mode === 'Method' ? tool.method.description : tool.verificationCases?.[0] || tool.method.description));
    }
  }
  for (const name of modes) {
    const button = part('button', '', name);
    button.type = 'button';
    button.addEventListener('click', () => { mode = name; paint(); });
    controls.append(button);
  }
  stage.append(category, title, stack, controls, content, link);
  return { stage, select(definition, href) {
    if (tool === definition) return;
    tool = definition;
    category.textContent = definition.category;
    title.textContent = definition.title;
    faces[0].textContent = String(tool.inputs.length).padStart(2,'0');
    faces[1].textContent = 'ƒ';
    faces[2].textContent = String(tool.outputs.length).padStart(2,'0');
    link.href = href;
    paint();
    if (typeof title.animate === 'function' && typeof title.getAnimations === 'function' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const element of [title, content]) {
        element.getAnimations().forEach(animation => animation.cancel());
        element.animate([{opacity:.68,transform:'translateY(9px)'},{opacity:1,transform:'none'}],
          {duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
      }
    }
  }};
}
