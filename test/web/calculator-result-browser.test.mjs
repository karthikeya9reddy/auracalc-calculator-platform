import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Opt in with AURACALC_CHROME_PATH and a Node runtime with WebSocket.
const chromePath = process.env.AURACALC_CHROME_PATH;
const skip = !chromePath || typeof WebSocket !== 'function'
  ? 'Set AURACALC_CHROME_PATH to Chrome and use Node with WebSocket support.'
  : false;

async function waitFor(check, description) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  assert.fail(`Timed out waiting for ${description}`);
}

async function availablePort() {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function connectToPage(profile) {
  const info = await waitFor(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chrome DevTools port');
  const port = Number.parseInt(info, 10);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const pending = new Map();
  let id = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const send = (method, params) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert.equal(exceptionDetails, undefined, exceptionDetails?.exception?.description);
    return result.value;
  };
  return { send, evaluate, close: () => socket.close() };
}

function browserCheck(name, run) {
  return test(name, { skip, timeout: 180_000 }, async () => {
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  const profile = await mkdtemp(join(tmpdir(), 'auracalc-result-test-'));
  const cwd = fileURLToPath(new URL('../../', import.meta.url));
  const server = spawn(process.execPath, ['scripts/dev-server.mjs'], {
    cwd, stdio: 'ignore', windowsHide: true,
    env: { ...process.env, AURACALC_PORT: String(port), AURACALC_HOST: '127.0.0.1', OPENAI_API_KEY: '' },
  });
  const chrome = spawn(chromePath, ['--headless=new', '--disable-breakpad', '--disable-crashpad-for-testing', '--disable-background-networking', '--no-first-run',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let browser;
  try {
    await waitFor(() => fetch(origin).then(response => response.ok, () => false), 'local site');
    browser = await connectToPage(profile);
    const { send, evaluate } = browser;
    await send('Network.enable');
    await send('Network.setBypassServiceWorker', { bypass: true });
    const visit = async (route, selector = '.calculator-form') => {
      await send('Page.navigate', { url: origin + route });
      await waitFor(() => evaluate(`location.pathname === ${JSON.stringify(route)} && !!document.querySelector(${JSON.stringify(selector)})`), route);
    };
    const enter = async () => {
      const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
      await send('Input.dispatchKeyEvent', { ...key, type: 'keyDown', text: '\r' });
      await send('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
    };
    const state = () => evaluate(`(() => {
      const card = document.querySelector('.result-card');
      return {
        output: card.querySelector('.result-main strong')?.textContent ?? null,
        actions: [...card.querySelectorAll('.result-actions button')].map(button => button.textContent),
        flow: !!card.querySelector('.smart-next-steps'),
        message: card.querySelector('.result-empty p')?.textContent ?? '',
        live: card.getAttribute('aria-live'),
        saved: JSON.parse(localStorage.getItem('nexora.history.v1') || '[]').length,
      };
    })()`);
    const stopServer = async () => {
      if (server.exitCode !== null || server.signalCode !== null) return;
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    };
    await run({send,evaluate,visit,enter,state,stopServer});
  } finally {
    if (browser && chrome.exitCode === null) {
      const exited = once(chrome, 'exit');
      // Graceful shutdown also releases the crash reporter's profile handles on Windows.
      await Promise.race([browser.send('Browser.close').catch(() => {}), delay(1500)]);
      if (chrome.exitCode === null) await Promise.race([exited, delay(2500)]);
    }
    browser?.close();
    server.kill();
    if (chrome.exitCode === null) {
      const exited = once(chrome, 'exit');
      chrome.kill();
      await Promise.race([exited, delay(2_000, null, { ref: false })]);
    }
    // Chrome's crash reporter can briefly hold profile files after the browser exits on Windows.
    await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
});
}

browserCheck('browser calculator exposes actions only for the current valid inputs', async ({send,evaluate,visit,enter,state})=>{
    const assertInactive = async message => {
      const result = await state();
      assert.equal(result.output, null);
      assert.deepEqual(result.actions, []);
      assert.equal(result.flow, false);
      assert.equal(result.live, 'polite');
      assert.match(result.message, message);
    };

    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: true });
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await visit('/', '#auraCalculatorGrid .calc-card');
    const tab = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 };
    await send('Input.dispatchKeyEvent', { ...tab, type: 'keyDown' });
    await send('Input.dispatchKeyEvent', { ...tab, type: 'keyUp' });
    assert.equal(await evaluate("document.activeElement.getAttribute('href')"), '#main');
    await enter();
    assert.equal(await evaluate('document.activeElement.id'), 'main');
    const accessibility = await evaluate(`(() => {
      const text = document.querySelector('.calc-card .card-footer');
      const luminance = css => css.match(/[0-9]+/g).slice(0, 3).map(Number)
        .map(channel => channel / 255)
        .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
        .reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
      const levels = [getComputedStyle(text).color, getComputedStyle(text.closest('.calc-card')).backgroundColor].map(luminance);
      const contrast = (Math.max(...levels) + .05) / (Math.min(...levels) + .05);
      const selector = document.querySelector('#feedbackType');
      const originalScroll = Element.prototype.scrollIntoView;
      let behavior;
      Element.prototype.scrollIntoView = options => { behavior = options.behavior; };
      try { document.querySelector('#focus-search').click(); }
      finally { Element.prototype.scrollIntoView = originalScroll; }
      return {
        contrast, behavior,
        searchFocus: document.activeElement.id,
        searchOutline: getComputedStyle(document.activeElement).outlineStyle,
        overflow: document.documentElement.scrollWidth - innerWidth,
        hasPlaceholder: selector.validity.valueMissing,
        openingControls: document.querySelectorAll(".opening form, .opening input").length,
        flowGroup: !!document.querySelector('#workflow [role=group][aria-label]'),
      };
    })()`);
    assert.ok(accessibility.contrast >= 4.5, JSON.stringify(accessibility));
    assert.equal(accessibility.behavior, 'instant');
    assert.equal(accessibility.searchFocus, 'catalog-search');
    assert.notEqual(accessibility.searchOutline, 'none');
    assert.ok(accessibility.overflow <= 0, JSON.stringify(accessibility));
    assert.equal(accessibility.hasPlaceholder, true);
    assert.equal(accessibility.openingControls, 0);
    assert.equal(await evaluate("document.querySelectorAll('#field-grid .field-scale').length"), 6);
    await evaluate("document.querySelector('#toggle-fields').click()");
    assert.equal(await evaluate("document.querySelectorAll('#field-grid .field-card').length"), 48);
    await evaluate("document.querySelector('#toggle-fields').click()");
    await evaluate("document.querySelectorAll('.cover-switch button')[1].click()");
    assert.equal(await evaluate("document.querySelector('.art-convert').hidden"), false);
    assert.equal(await evaluate("document.querySelector('.art-operators').hidden"), true);
    await evaluate("document.querySelector('.topic-summary').click()");
    assert.equal(await evaluate("document.querySelector('.topic-list').scrollWidth <= document.querySelector('.topic-list').clientWidth + 1"), true);
    await evaluate("document.querySelector('.topic-summary').click()");
    assert.equal(accessibility.flowGroup, true);
    assert.equal(await evaluate("document.querySelector('.opening-foot .browse-instruments').getAttribute('href')"), '#explore');
    assert.equal(await evaluate('Boolean(window.gsap)'), false);
    await evaluate("document.querySelector('.browse-instruments').click()");
    assert.equal(await evaluate("document.activeElement.id"), 'catalog-search');
    await evaluate("document.querySelector('#mobile-menu-button').click()");
    assert.equal(await evaluate("document.querySelector('#mobile-menu-button').getAttribute('aria-expanded')"), 'true');
    await evaluate("document.querySelector('#main-navigation a').focus()");
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    assert.equal(await evaluate("document.querySelector('#mobile-menu-button').getAttribute('aria-expanded')"), 'false');
    assert.equal(await evaluate("document.querySelector('.drawing-study') === null"), true);
    assert.equal(await evaluate("document.querySelector('.catalog-view') === null"), true);
    assert.equal(await evaluate("document.querySelector('.index-layout').dataset.layout"), 'cards');
    await evaluate("document.querySelectorAll('.tool-preview')[1].open = true");
    await waitFor(() => evaluate("Boolean(document.querySelector('.tool-preview[open] .specimen-controls'))"), 'inline calculator specimen');
    await evaluate("document.querySelectorAll('.tool-preview[open] .specimen-controls button')[2].click()");
    assert.equal(await evaluate("document.querySelector('.tool-preview[open] .specimen-title').textContent"), 'Rectangle area and perimeter');
    assert.match(await evaluate("document.querySelector('.tool-preview[open] .specimen-detail').textContent"), /6 m²/);
    const catalogState = await evaluate(`(() => {
      const grid = document.querySelector('#auraCalculatorGrid');
      const preview = grid.querySelector('.tool-preview[open]');
      const favorite = preview.parentElement.querySelector('.card-favorite');
      favorite.focus();
      favorite.click();
      const keptFocus = document.activeElement === favorite;
      const saved = favorite.getAttribute('aria-pressed');
      const before = grid.children.length;
      document.querySelector('#catalog-load-more').click();
      return {
        keptFocus, saved, previewOpen: preview.isConnected && preview.open,
        added: grid.children.length > before,
        focusedNewCard: document.activeElement === grid.children[before]?.querySelector('.calc-card')
      };
    })()`);
    assert.deepEqual(catalogState, { keptFocus: true, saved: 'true', previewOpen: true, added: true, focusedNewCard: true });
    const draft = await evaluate(`(() => {
      const form = document.querySelector('#feedbackForm');
      const email = form.querySelector('#emailFeedback');
      const click = () => {
        let blocked;
        email.addEventListener('click', event => {
          blocked = event.defaultPrevented;
          event.preventDefault(); // Inspect the draft without launching a mail client.
        }, { once: true });
        email.click();
        return blocked;
      };
      const emptyBlocked = click();
      form.elements.feedbackType.value = 'usability';
      form.elements.feedbackMessage.value = 'Units: m² & ft²?';
      const validBlocked = click();
      const address = new URL(email.href);
      return { emptyBlocked, validBlocked, recipient: address.pathname,
        subject: address.searchParams.get('subject'), body: address.searchParams.get('body') };
    })()`);
    assert.deepEqual(draft, { emptyBlocked: true, validBlocked: false, recipient: 'ammulukarthik9@gmail.com',
      subject: 'AuraCalc feedback — Something was confusing', body: 'Units: m² & ft²?' });
    await send('Emulation.clearDeviceMetricsOverride');

    await visit('/calculators/percentage-change/');
    await evaluate(`(() => {
      const [before, after] = document.querySelectorAll('.calculator-form input');
      before.value = '100';
      after.value = '125';
      after.focus();
    })()`);
    await enter();
    const valid = await state();
    assert.equal(valid.output, '25%');
    assert.ok(valid.flow);
    for (const action of ['Save to history', 'Copy answer', 'Download text', 'Print / PDF']) assert.ok(valid.actions.includes(action));
    await evaluate("document.querySelector('.result-actions button').click()");
    assert.equal((await state()).saved, 1);

    await evaluate(`(() => {
      const after = document.querySelectorAll('.calculator-form input')[1];
      after.value = '-';
      after.dispatchEvent(new Event('input', { bubbles: true }));
      after.focus();
    })()`);
    await assertInactive(/Inputs changed/);
    await enter();
    await assertInactive(/No result was produced/);
    assert.equal(await evaluate("document.activeElement.getAttribute('role')"), 'alert');

    await evaluate(`(() => {
      const after = document.querySelectorAll('.calculator-form input')[1];
      after.value = '150';
      after.dispatchEvent(new Event('input', { bubbles: true }));
      after.focus();
    })()`);
    await enter();
    assert.equal((await state()).output, '50%');

    await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      form.querySelectorAll('input')[1].value = '';
      form.requestSubmit();
    })()`);
    await assertInactive(/Check the highlighted inputs/);
    await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      form.querySelectorAll('input')[1].value = '150';
      form.requestSubmit();
    })()`);
    assert.equal((await state()).output, '50%');

    // Exercise native invalid without an edit event or a submit event.
    await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      form.noValidate = false;
      window.submissions = 0;
      form.addEventListener('submit', () => window.submissions++);
      const after = form.querySelectorAll('input')[1];
      after.value = '';
      after.focus();
    })()`);
    await enter();
    await assertInactive(/Check the highlighted inputs/);
    assert.equal(await evaluate('window.submissions'), 0);
    assert.equal((await state()).saved, 1);

    await visit('/calculators/ohms-law/');
    await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      form.elements.current.value = '32';
      form.elements.resistance.value = '12';
      form.requestSubmit();
    })()`);
    assert.equal((await state()).output, '384 V');
    await evaluate(`(() => {
      const select = document.querySelector('select[aria-label="Voltage display unit"]');
      select.value = 'mV';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    const formatted = await state();
    assert.match(formatted.output, /^384[\s,]?000 mV$/);
    assert.ok(formatted.actions.includes('Download text'));
    assert.ok(formatted.flow);

    await evaluate(`(() => {
      const select = document.querySelector('#unit-current');
      select.value = 'mA';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await assertInactive(/Inputs changed/);
    await evaluate("document.querySelector('.calculator-form').requestSubmit()");
    assert.equal((await state()).output, '0.384 V');

    await evaluate(`(() => {
      const voltage = document.querySelector('#input-voltage');
      voltage.value = '1';
      voltage.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await assertInactive(/Inputs changed/);
    await evaluate("document.querySelector('.calculator-form').requestSubmit()");
    await assertInactive(/No result was produced/);
    assert.equal((await state()).saved, 1);

    await visit('/calculators/rectangle-area/');
    await evaluate(`(() => {
      document.querySelector('.calculator-form .input-help-link').click();
      document.querySelectorAll('.input-assistant-tab')[1].click();
      document.querySelector('.input-assistant-tool').click();
      const form = document.querySelector('.input-assistant-form');
      form.querySelector('input').value = '10';
      form.requestSubmit();
    })()`);
    assert.equal(await evaluate("!!document.querySelector('.input-assistant-transfer')"), true);
    await evaluate(`(() => {
      const form = document.querySelector('.input-assistant-form');
      form.querySelector('input').value = '';
      form.requestSubmit();
    })()`);
    assert.equal(await evaluate("document.querySelector('.input-assistant-result').hidden"), true);
    assert.equal(await evaluate("!!document.querySelector('.input-assistant-transfer')"), false);

    await visit('/builder/', '#builder-template option[value="1"]');
    const blankWorkspace = await evaluate(`(() => {
      const template = document.querySelector('#builder-template');
      for (const value of ['1', '0']) {
        template.value = value;
        template.dispatchEvent(new Event('change'));
      }
      return [document.querySelectorAll('#builder-inputs input').length,
        document.querySelector('#builder-input-count').textContent,
        document.querySelector('#builder-sweep').disabled];
    })()`);
    assert.deepEqual(blankWorkspace, [0, '0 inputs', true]);

    await visit('/converters/', '#unitValue');
    const outputs = await evaluate(`(() => {
      const output = () => document.querySelector('.unit-result strong').textContent;
      const value = document.querySelector('#unitValue');
      value.value = '10';
      value.dispatchEvent(new Event('input', { bubbles: true }));
      const length = output();
      [...document.querySelectorAll('.converter-quick-category')].find(button => button.textContent === 'Mass').click();
      const mass = output();
      const category = document.querySelector('#unitCategory');
      category.selectedIndex = [...category.options].findIndex(option => option.textContent === 'Temperature');
      category.dispatchEvent(new Event('change', { bubbles: true }));
      return [length, mass, output()];
    })()`);
    assert.ok(outputs.every(output => output && output !== '—'));
    assert.equal(new Set(outputs).size, 3);
    const invalidActions = await evaluate(`(() => {
      const value = document.querySelector('#unitValue');
      value.value = 'bad'; value.dispatchEvent(new Event('input'));
      const actions = [...document.querySelectorAll('.unit-converter-form .form-actions button')].slice(1);
      const invalid = actions.map(button => button.disabled);
      value.value = '2'; value.dispatchEvent(new Event('input'));
      return [invalid, actions.map(button => button.disabled)];
    })()`);
    assert.deepEqual(invalidActions, [[true,true],[false,false]]);

    await visit('/converters/convert-kilometers-to-miles/');
    await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      form.elements.value.value = '1e308';
      form.requestSubmit();
    })()`);
    assert.match((await state()).output, /^6\.21.* mi$/);
});

browserCheck('directory shortcuts and currency labels match the selected calculator', async ({ visit, evaluate }) => {
  await visit('/', '.calc-card');
  assert.equal(await evaluate("document.querySelector('#focused-tool')"), null);
  await evaluate("document.querySelector('.finder-examples button:last-child').click()");
  await waitFor(() => evaluate("document.querySelector('.calc-card')?.pathname === '/calculators/discount-price/'"), 'discount shortcut');
  await visit('/calculators/discount-price/', '#calculatorCurrency');
  const discount = await evaluate(`(() => {
    const currency = document.querySelector('#calculatorCurrency');
    currency.value = 'USD';
    currency.dispatchEvent(new Event('change', { bubbles: true }));
    const inputs = document.querySelectorAll('.quantity-control input');
    inputs[0].value = '3456';
    inputs[1].value = '45';
    document.querySelector('.calculator-form').requestSubmit();
    return {
      unit: document.querySelector('.quantity-unit-label').textContent,
      result: document.querySelector('.result-main strong').textContent,
      diagram: !!document.querySelector('.calculation-visual')
    };
  })()`);
  assert.equal(discount.unit, 'USD');
  assert.match(discount.result, /1,555\.20/);
  assert.equal(discount.diagram, false);
  await visit('/calculators/percentage-change/', '.calculator-form');
  assert.equal(await evaluate("!!document.querySelector('#calculatorCurrency')"), false);
  await visit('/calculators/loan-monthly-payment-estimate/', '.calculator-form');
  assert.equal(await evaluate("!!document.querySelector('#calculatorCurrency')"), true);
});

browserCheck('converter Enter converts without saving and locale changes preserve the quantity', async ({visit, evaluate, enter}) => {
  await visit('/converters/', '#unitValue');
  await evaluate(`(() => {
    const value = document.querySelector('#unitValue');
    value.value = '1,234';
    value.dispatchEvent(new Event('input', {bubbles:true}));
    value.focus();
  })()`);
  await enter();
  const stored = () => evaluate("JSON.parse(localStorage.getItem('nexora.history.v1') || '[]')");
  assert.equal((await stored()).length, 0);
  const localized = await evaluate(`(() => {
    const locale = document.querySelector('#localeSelect');
    locale.value = 'de-DE';
    locale.dispatchEvent(new Event('change', {bubbles:true}));
    [...document.querySelectorAll('.unit-converter-form .form-actions button')]
      .find(button => button.textContent === 'Save to history').click();
    return document.querySelector('#unitValue').value;
  })()`);
  assert.equal(localized, '1234');
  const [record] = await stored();
  assert.deepEqual(record.rawInputs, {value:1234, from:'m', to:'ft'});
  assert.ok(Math.abs(record.result.outputs.converted.value - 1234/0.3048) < 1e-9);

  const temperatures = await evaluate(`(() => {
    const change = (control, value) => {
      control.value = value;
      control.dispatchEvent(new Event('change', {bubbles:true}));
    };
    const value = document.querySelector('#unitValue');
    const type = document.querySelector('#unitCategory');
    const output = () => document.querySelector('.unit-result strong').textContent;
    const error = () => document.querySelector('.unit-error').textContent;
    const setValue = next => {
      value.value = next;
      value.dispatchEvent(new Event('input', {bubbles:true}));
    };
    [...document.querySelectorAll('.converter-quick-category')].find(button => button.textContent === 'Temperature').click();
    change(document.querySelector('#unitFrom'), 'degC');
    setValue('-274');
    const absolute = [output(), error(), document.querySelector('.unit-copy-result').disabled];
    setValue('-273,15');
    const zero = [output(), error()];
    change(document.querySelector('#unitFrom'), 'degF');
    change(document.querySelector('#unitTo'), 'K');
    setValue('-459,67');
    const zeroF = [output(), error()];
    const difference = [...type.options].find(option => option.textContent === 'Temperature difference');
    change(type, difference.value);
    setValue('-274');
    return {absolute, zero, zeroF, difference:[output(), error()]};
  })()`);
  assert.equal(temperatures.absolute[0], '—');
  assert.match(temperatures.absolute[1], /absolute zero/);
  assert.equal(temperatures.absolute[2], true);
  assert.notEqual(temperatures.zero[0], '—');
  assert.equal(temperatures.zero[1], '');
  assert.deepEqual(temperatures.zeroF, ['0 K', '']);
  assert.notEqual(temperatures.difference[0], '—');
  assert.equal(temperatures.difference[1], '');
  assert.equal((await stored()).length, 1);
});

browserCheck('converter names every available quantity and rejects obsolete incompatible pairs', async ({send, visit, evaluate}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:360,height:740,deviceScaleFactor:1,mobile:true});
  await visit('/converters/', '#unitCategory');
  const directory = await evaluate(`(() => {
    const category = document.querySelector('#unitCategory');
    const selectQuantity = name => {
      category.value = [...category.options].find(option => option.textContent === name).value;
      category.dispatchEvent(new Event('change', {bubbles:true}));
    };
    const values = id => [...document.querySelector('#'+id).options].map(option => option.value);
    const names = [...category.options].map(option => option.textContent);
    const visible = document.documentElement.scrollWidth <= innerWidth;
    selectQuantity('Digital storage');
    const available = values('unitFrom');
    for (const [id, unit] of [['unitFrom','MiB'], ['unitTo','MB']]) {
      const control = document.querySelector('#'+id);
      control.value = unit;
      control.dispatchEvent(new Event('change', {bubbles:true}));
    }
    const converted = document.querySelector('.unit-result strong').textContent;
    selectQuantity('Electric current');
    const current = values('unitFrom');
    selectQuantity('Amount of substance');
    const substance = values('unitFrom');
    return {names, available, converted, visible, current, substance};
  })()`);
  assert.equal(new Set(directory.names).size, 38);
  assert.equal(directory.names.length, 38);
  assert.ok(directory.names.includes('Heat transfer coefficient'));
  assert.ok(directory.names.includes('Second moment of area'));
  assert.ok(!directory.names.includes('Other supported quantity'));
  assert.ok(!directory.names.includes('Frequency'));
  assert.ok(directory.available.includes('MiB'));
  assert.ok(directory.available.includes('bit'));
  assert.ok(!directory.available.includes('1'));
  assert.equal(directory.converted, '1.048576 MB');
  assert.deepEqual(directory.current, ['A','mA']);
  assert.deepEqual(directory.substance, ['mol','mmol']);
  assert.equal(directory.visible, true);

  await evaluate(`(() => {
    window.previousConverter = true;
    localStorage.setItem('nexora.history.v1', JSON.stringify([{
      id:'legacy-rate-pair', kind:'unit-conversion', calculatorTitle:'Unit converter', methodVersion:'si-core-7',
      rawInputs:{value:10, from:'Hz', to:'Bq'}, result:{outputs:{converted:{value:10, unit:'Bq'}}},
    }]));
    document.querySelector('#historyButton').click();
    [...document.querySelectorAll('.history-entry button')]
      .find(button => button.textContent === 'Restore inputs').click();
  })()`);
  await waitFor(() => evaluate("!window.previousConverter && !!document.querySelector('#unitValue')"), 'converter with obsolete saved pair');
  const rejected = await evaluate(`(() => {
    const output = document.querySelector('.unit-result strong').textContent;
    const message = document.querySelector('.unit-error').textContent;
    const copyDisabled = document.querySelector('.unit-copy-result').disabled;
    return [output, message, copyDisabled];
  })()`);
  assert.equal(rejected[0], '—');
  assert.match(rejected[1], /saved unit pair is unavailable/);
  assert.equal(rejected[2], true);
  const original = await evaluate("JSON.parse(localStorage.getItem('nexora.history.v1'))[0]");
  assert.deepEqual(original.rawInputs, {value:10, from:'Hz', to:'Bq'});
  assert.equal(original.result.outputs.converted.unit, 'Bq');
});

browserCheck('calculator drafts and saved inputs retain their quantities across number formats', async ({visit, evaluate}) => {
  await visit('/calculators/rectangle-area/');
  const run = await evaluate(`(() => {
    const form = document.querySelector('.calculator-form');
    const values = () => [form.elements.namedItem('length').value, form.elements.width.value];
    form.elements.namedItem('length').value = '1,234';
    form.elements.width.value = '1.5k';
    form.requestSubmit();
    document.querySelector('.result-actions button').click();
    const format = document.querySelector('#localeSelect');
    format.value = 'de-DE';
    format.dispatchEvent(new Event('change', {bubbles:true}));
    const current = values();
    const pending = !document.querySelector('.result-main strong');
    form.requestSubmit();
    const result = document.querySelector('.result-main strong').textContent;
    return {current, pending, result};
  })()`);
  assert.deepEqual(run, {current:['1234','1500'], pending:true, result:'1.851.000 m²'});
  await evaluate(`(() => {
    window.originalCalculatorPage = true;
    document.querySelector('#historyButton').click();
    [...document.querySelectorAll('.history-entry button')]
      .find(button => button.textContent === 'Restore inputs').click();
  })()`);
  await waitFor(() => evaluate("!window.originalCalculatorPage && !!document.querySelector('.calculator-form')"), 'restored inputs in German number format');
  const restored = await evaluate(`(() => {
    const form = document.querySelector('.calculator-form');
    const values = [form.elements.namedItem('length').value, form.elements.width.value];
    const pending = !document.querySelector('.result-main strong');
    form.requestSubmit();
    return {values, pending, area:document.querySelector('.result-main strong').textContent,
      original:JSON.parse(localStorage.getItem('nexora.history.v1'))[0].rawInputs};
  })()`);
  assert.deepEqual(restored, {values:['1234','1500'], pending:true, area:'1.851.000 m²',
    original:{length:{value:'1,234',unit:'m'},width:{value:'1.5k',unit:'m'}}});
});

browserCheck('published calculator forms reproduce reference answers', async ({visit,evaluate})=>{
    for (const [slug,values,expected,selector] of [
      ['prime-factorization',{n:360},'2^3 × 3^2 × 5','.result-representation'],
      ['positive-divisor-count',{n:36},'9','.result-main strong'],
      ['euler-totient',{n:12},'4','.result-main strong'],
      ['integer-base-representation',{n:255,base:16},'FF','.result-representation'],
      ['finite-continued-fraction',{a:43,b:19},'[2; 3, 1, 4]','.result-representation'],
      ['farey-neighbors',{a:1,b:2,n:5},'2/5 < 1/2 < 3/5','.result-representation'],
      ['multiplicative-order',{a:2,m:7},'3','.result-main strong'],
    ]) {
      await visit('/calculators/'+slug+'/');
      const actual=await evaluate(`(() => {
        const form=document.querySelector('.calculator-form');
        for(const [name,value] of Object.entries(${JSON.stringify(values)}))form.elements[name].value=value;
        form.requestSubmit();
        return document.querySelector(${JSON.stringify(selector)})?.textContent.trim();
      })()`);
      assert.equal(actual,expected,slug);
    }
    for (const [slug, values, expected] of [
      ['pivoted-two-equation-system',{a:0,b:2,c:3,d:-1,u:8,v:2},2],
      ['matrix-infinity-condition',{a:4,b:1,c:2,d:1},15],
      ['symmetric-cholesky-factor',{a:4,b:2,d:10},2],
      ['hypergeometric-exact-count',{population:5,marked:3,draws:2,hits:1},.6],
      ['poisson-arrival-range',{mean:1,low:0,high:0},1/Math.E],
      ['first-success-by-trial',{p:.5,n:3},.875],
      ['trials-to-rth-success',{r:2,n:3,p:.5},.25],
      ['bayes-odds-update',{prior:.25,lr:4},.5],
      ['birthday-collision-probability',{n:23,d:365},.507297],
      ['coupon-collector-remaining',{types:2,held:0},3],
      ['conditional-event-table',{both:2,a:3,b:6,neither:9},.25],
      ['exponential-waiting-quantile',{mean:1,q:.5},Math.log(2)],
      ['two-dice-target-sum',{a:6,b:6,target:7},1/6],
      ['equal-stair-riser-layout', {rise:2.8,maximum:.18}, 16],
      ['uniform-box-packing', {width:6,depth:4,height:3,a:1,b:2,c:3}, 12],
      ['board-cut-yield', {stock:10,piece:3,kerf:0.5}, 3],
      ['staggered-planting-grid', {width:2,depth:1,spacing:1}, 5],
      ['booklet-sheet-imposition', {pages:13,sheet:1}, 4],
      ['matched-fabric-panels', {cut:2.1,repeat:.5,panels:3}, 7.1],
      ['equal-shelf-bays', {width:1,bays:4,thickness:.02}, .235],
      ['open-fence-post-layout', {run:10,maximum:3}, 5],
      ['triangle-inradius', {a:3,b:4,c:5}, 1],
      ['triangle-circumcenter', {ax:-3,ay:0,bx:3,by:0,cx:0,cy:3}, 0],
      ['point-to-segment-distance', {px:-3,py:4,ax:0,ay:0,bx:5,by:0}, 5],
      ['two-disk-overlap', {r:3,s:1,d:1}, Math.PI],
      ['spherical-cap-volume', {radius:3,height:3}, 18*Math.PI],
      ['conical-frustum-volume', {base:2,top:2,height:3}, 12*Math.PI],
      ['ellipse-eccentricity', {axis1:4,axis2:5}, 0.6],
      ['circular-segment-area', {radius:1,angle:Math.PI}, Math.PI/2],
    ]) {
      await visit('/calculators/'+slug+'/');
      const result = await evaluate(`(() => {
        const form = document.querySelector('.calculator-form');
        for (const [id,value] of Object.entries(${JSON.stringify(values)})) form.elements[id].value = value;
        form.requestSubmit();
        return document.querySelector('.result-main strong')?.textContent;
      })()`);
      assert.ok(Math.abs(parseFloat(result)-expected) < 0.001, slug+' returned '+result);
      if (slug === 'two-dice-target-sum') {
        const heights=await evaluate("Array.from(document.querySelectorAll('[data-dice-sum]'),bar=>bar.height.baseVal.value)");
        assert.equal(heights.length,11);
        assert.ok(Math.abs(heights[5]/heights[0]-6)<1e-5);
      }
      if (slug === 'board-cut-yield') {
        const widths = await evaluate("Array.from(document.querySelectorAll('[data-allocation]'), node=>node.width.baseVal.value)");
        assert.deepEqual(widths,[360,40,0]);
      }
      if (slug === 'two-disk-overlap') {
        const clipped = await evaluate(`(() => {
          const lens=document.querySelector('.calculation-visual circle[clip-path]');
          const mask=document.querySelector('.calculation-visual clipPath circle');
          return [lens?.r.baseVal.value,mask?.r.baseVal.value];
        })()`);
        assert.ok(clipped[0]>0 && Math.abs(clipped[1]/clipped[0]-3)<1e-5);
      }
      if (slug === 'ellipse-eccentricity') {
        const ratio=await evaluate(`(() => {
          const shape=document.querySelector('.calculation-visual ellipse');
          return shape.ry.baseVal.value/shape.rx.baseVal.value;
        })()`);
        assert.ok(Math.abs(ratio-0.8)<1e-5);
      }
      if (slug === 'conical-frustum-volume') {
        const sides=await evaluate(`(() => {
          const vertices=document.querySelector('.calculation-visual polygon').points;
          return [vertices[1].x-vertices[0].x,vertices[2].x-vertices[3].x,vertices[0].y-vertices[3].y];
        })()`);
        assert.equal(sides[0],sides[1]);
        assert.ok(Math.abs(sides[2]/sides[0]-.75)<1e-5);
      }
    }
});

browserCheck('lifetime and percentile calculators handle boundaries and corrections', async ({visit,evaluate})=>{
  await visit('/calculators/weibull-lifetime-probability/');
  const shares=await evaluate(`(() => {
    const form=document.querySelector('.calculator-form');
    for(const [name,value] of Object.entries({age:60,'age-unit':'min',scale:1,'scale-unit':'h',shape:2})) form.elements.namedItem(name).value=value;
    form.requestSubmit();
    return [...document.querySelectorAll('.calculation-visual rect[data-share]')].map(rect=>rect.width.baseVal.value);
  })()`);
  assert.equal(shares.length,2);
  assert.ok(Math.abs(shares[0]/(shares[0]+shares[1])-1/Math.E)<1e-6);
  await visit('/calculators/logistic-percentile-cutoff/');
  const recovered=await evaluate(`(() => {
    const form=document.querySelector('.calculator-form');
    const output=()=>document.querySelector('.result-main strong')?.textContent;
    form.elements.namedItem('location').value=-3;
    form.elements.scale.value=2;
    form.elements.p.value=.5;
    form.requestSubmit();
    const median=output();
    form.elements.p.value=1;
    form.requestSubmit();
    const error=form.querySelector('[role=alert]');
    const rejected=!error.hidden && /between zero and one/.test(error.textContent) && !output();
    form.elements.p.value=.75;
    form.requestSubmit();
    return [Number(median),rejected,error.hidden,Number(output())];
  })()`);
  assert.deepEqual(recovered.slice(0,3),[-3,true,true]);
  assert.ok(Math.abs(recovered[3]-(-3+2*Math.log(3)))<1e-5);
});

browserCheck('calculator navigation exposes the scientific pad on a phone',async ({send,evaluate,visit})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await visit('/calculators/rectangle-area/');
  const result=await evaluate(`(() => {
    const toggle=document.querySelector('#calculatorPageMenu');
    const menu=document.querySelector('#calculatorPageNavigation');
    toggle.click();
    const firstFocused=document.activeElement===menu.querySelector('a');
    const scientific=menu.querySelector('a[href="/scientific/"]');
    const visible=!!scientific?.getClientRects().length;
    scientific.focus();
    scientific.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    return [firstFocused,visible,toggle.getAttribute('aria-expanded'),document.activeElement===toggle];
  })()`);
  assert.deepEqual(result,[true,true,'false',true]);
});

browserCheck('scientific transfers and mobile homepage examples', async ({send,evaluate,visit})=>{
    await visit('/calculators/rectangle-area/');
    await evaluate(`(() => { const f=document.querySelector('.calculator-form');f.elements.namedItem('length').value='34,500';f.elements.namedItem('length-unit').value='cm';f.elements.width.value=345;f.requestSubmit(); })()`);
    assert.match(await evaluate("document.querySelector('.calculation-visual svg').textContent"),/119,025/);
    await evaluate("document.querySelector('.pad-transfer').click()");
    await waitFor(()=>evaluate("location.pathname==='/scientific/' && document.querySelector('#keys')?.children.length>0"),'scientific keypad after transfer');
    assert.equal(await evaluate("document.querySelector('#expression').value"),'119025',await evaluate("document.querySelector('#origin').textContent"));
    assert.equal(await evaluate("document.querySelector('#continue').hidden"),true);
    await evaluate("document.querySelector('#pad').requestSubmit();document.querySelector('#continue').click()");
    await waitFor(()=>evaluate("document.querySelectorAll('#choices button').length>0"),'calculator destinations');
    assert.equal(await evaluate("document.querySelector('#choices button small').textContent"),'Return to your inputs');
    await evaluate(`(() => {
      const search=document.querySelector('#destination');
      if(document.querySelector('#transfer-title').textContent!=='Continue with 119,025')throw Error('Transfer dialog title omitted the result');
      search.value='no_such_destination';search.dispatchEvent(new Event('input'));
      if(document.querySelector('#choices button'))throw Error('Unmatched query retained an option');
      search.value='How many tiles do I need for my room?';search.dispatchEvent(new Event('input'));
      if(document.querySelector('#choices strong')?.textContent!=='Tile quantity estimate')throw Error('Natural-language destination did not rank first');
      document.querySelector('#choices button').click();
      if(!document.querySelector('#target button')?.textContent.includes('119,025 m²'))throw Error('Transfer picker did not use the display unit symbol');
      document.querySelector('#back').click();
      search.value='rectangel area';search.dispatchEvent(new Event('input'));
      if(document.querySelector('#choices strong')?.textContent!=='Rectangle area and perimeter')throw Error('Misspelled destination was not found');
      search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      if(document.querySelector('#tool-title').textContent!=='Rectangle area and perimeter')throw Error('Enter did not choose the single match');
      document.querySelector('#back').click();
      if(document.activeElement!==search||search.value!=='rectangel area')throw Error('Search context lost on Back');
      document.querySelector('#choices button').click();
      const width=[...document.querySelectorAll('#target button')].find(b=>b.querySelector('strong').textContent==='Width');
      if(!width?.textContent.includes('119,025 m'))throw Error('Missing value or unit');
      localStorage.setItem('nexora.locale.v1','de-DE');
      width.click();
    })()`);
    await waitFor(()=>evaluate("document.querySelector('.calculator-form')?.elements.width?.value.replace(/,/g,'')==='119025'"),'transfer pad result to width');
    const returned = await evaluate(`(() => {
      const form = document.querySelector('.calculator-form');
      return ['length','length-unit','width-unit'].map(name=>form.elements.namedItem(name).value);
    })()`);
    assert.deepEqual(returned,['34500','cm','m']);
    await visit('/scientific/', '#keys button');
    const scientific = await evaluate(`(() => {
      const field=document.querySelector('#expression');
      field.value='sin(30)+comb(5,2)';
      document.querySelector('#angle').value='deg';
      document.querySelector('#pad').requestSubmit();
      const answer=document.querySelector('#answer').textContent;
      field.value='1/0'; field.dispatchEvent(new Event('input'));
      document.querySelector('#pad').requestSubmit();
      return [answer,document.querySelector('#answer').textContent,document.querySelector('#copy').disabled];
    })()`);
    assert.deepEqual(scientific,['10.5','—',true]);
    const recalled = await evaluate(`(() => {
      document.querySelector('#angle').value='rad';
      const history=document.querySelector('#history');
      history.closest('details').open=true;
      history.querySelector('button').click();
      const answerBefore=document.querySelector('#answer').textContent;
      document.querySelector('#pad').requestSubmit();
      return [document.querySelector('#expression').value,document.querySelector('#angle').value,
        answerBefore,document.querySelector('#answer').textContent];
    })()`);
    assert.deepEqual(recalled,['sin(30)+comb(5,2)','deg','—','10.5']);
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
    await visit('/scientific/','#keys button');
    const keypad=await evaluate(`(() => {
      const buttons=[...document.querySelectorAll('#keys button')];
      for(const sign of ['7','+','8','=']) {
        const button=buttons.find(key=>key.textContent===sign);
        button.dispatchEvent(new PointerEvent('click',{pointerType:'touch',bubbles:true,cancelable:true}));
      }
      return [document.querySelector('#answer').textContent,
        document.activeElement!==document.querySelector('#expression'),
        document.documentElement.scrollWidth<=innerWidth,
        buttons.every(button=>button.getBoundingClientRect().height>=44)];
    })()`);
    assert.deepEqual(keypad,['15',true,true,true]);
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:true});
    await visit('/','#opening-art');
    await waitFor(() => evaluate("document.readyState !== 'loading' && !!document.querySelector('link[href=\"/eclipse/opening.css\"]').sheet"), 'mobile opening styles');
    await evaluate("import('/eclipse/opening.mjs').then(()=>true)");
    const mobile=await evaluate(`(() => {
      const tabs=[...document.querySelectorAll('.cover-switch button')];
      const steps=[];
      for(const i of [1,2,1,0]){
        tabs[i].click();
        steps.push([...document.querySelectorAll('.art-cover')].filter(c=>getComputedStyle(c).display!=='none').length);
      }
      return [steps, document.querySelectorAll('.turn-prism, .prism-surface').length,
        tabs[0].getAttribute('aria-pressed'), document.documentElement.scrollWidth<=innerWidth];
    })()`);
    assert.deepEqual(mobile,[[1,1,1,1],0,'true',true]);
    const unstyled = await evaluate(`(async () => {
      const source = await (await fetch(location.pathname)).text();
      const initial = new DOMParser().parseFromString(source, 'text/html');
      return [initial.querySelector('.cover-switch').hidden,
        initial.querySelectorAll('.art-cover:not([hidden])').length,
        initial.querySelector('.art-cover a').getAttribute('href')];
    })()`);
    assert.deepEqual(unstyled,[true,1,'/calculators/rectangle-area/']);
    assert.equal(await evaluate("document.querySelector('#scientific-calculator').previousElementSibling.id"),'explore');
    await send('Emulation.setFocusEmulationEnabled',{enabled:true});
    await evaluate("document.querySelector('.expression-sheet [data-example=root]').focus({preventScroll:true})");
    assert.equal(await evaluate("document.querySelector('.science-plot:not([hidden])').dataset.plot"),'root');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.science-trace')).animationName"),'none');
    for(const [hash,answer] of [['power','1024'],['root','12'],['angle','0.5']]){
      await evaluate("document.querySelector('.expression-sheet a[href$="+hash+"]').click()");
      await waitFor(()=>evaluate("location.pathname==='/scientific/' && document.querySelector('#answer')?.textContent!=='—' && !!document.querySelector('#keys button')"),'worked example');
      assert.ok(Math.abs(Number(await evaluate("document.querySelector('#answer').textContent"))-Number(answer))<1e-12);
      await visit('/','#scientific-calculator');
    }
    await send('Emulation.clearDeviceMetricsOverride');
});

browserCheck('scientific pad continues the evaluated answer and edits one entry', async ({send, visit, evaluate, enter}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:320,height:740,deviceScaleFactor:1,mobile:true});
  await visit('/scientific/', '#keys button');
  const initial = await evaluate(`(() => {
    const field = document.querySelector('#expression');
    const form = document.querySelector('#pad');
    const output = document.querySelector('#answer');
    const press = label => [...document.querySelectorAll('#keys button')].find(button => button.textContent === label).click();
    field.value = '2+3';
    form.requestSubmit();
    const first = output.textContent;
    press('×');
    const staleTransferHidden = document.querySelector('#continue').hidden;
    press('4');
    form.requestSubmit();
    return [first, output.textContent, staleTransferHidden, document.documentElement.scrollWidth <= innerWidth];
  })()`);
  assert.deepEqual(initial, ['5', '20', true, true]);

  await evaluate("document.querySelector('#expression').focus()");
  await send('Input.insertText', {text:'/'});
  await send('Input.insertText', {text:'3'});
  await enter();
  const divided = await evaluate("Number(document.querySelector('#answer').textContent)");
  assert.ok(Math.abs(divided - 20/3) < 1e-13);
  await send('Input.insertText', {text:'*'});
  assert.equal(await evaluate("document.querySelector('#expression').value"), '(' + 20/3 + ')*');
  await send('Input.insertText', {text:'3'});
  await enter();
  assert.equal(await evaluate("document.querySelector('#answer').textContent"),'20');

  await send('Input.insertText', {text:'7'});
  assert.equal(await evaluate("document.querySelector('#expression').value"),'7');
  const corrected = await evaluate(`(() => {
    const field = document.querySelector('#expression');
    field.value = '12+3.7e-2';
    field.dispatchEvent(new Event('input'));
    field.setSelectionRange(field.value.length, field.value.length);
    document.querySelector('#clear-entry').click();
    return [field.value, document.querySelector('#answer').textContent];
  })()`);
  assert.deepEqual(corrected, ['12+', '—']);
  await evaluate("document.querySelector('#expression').focus()");
  await send('Input.insertText',{text:'6'});
  await enter();
  assert.equal(await evaluate("document.querySelector('#answer').textContent"),'18');
  await evaluate("document.querySelector('#expression').setSelectionRange(0,2)");
  await send('Input.insertText',{text:'5'});
  await enter();
  assert.equal(await evaluate("document.querySelector('#answer').textContent"),'11');

  const powersAndRoots = await evaluate(`(() => {
    const field = document.querySelector('#expression');
    const form = document.querySelector('#pad');
    const output = document.querySelector('#answer');
    const press = label => [...document.querySelectorAll('#keypad button')].find(button => button.textContent === label).click();
    field.value = '1-3';
    form.requestSubmit();
    press('xʸ');
    press('2');
    form.requestSubmit();
    const squared = output.textContent;
    press('√');
    form.requestSubmit();
    return [squared, output.textContent];
  })()`);
  assert.deepEqual(powersAndRoots, ['4', '2']);
});

browserCheck('scientific pad can reload and calculate offline after a direct first visit', async ({send,visit,evaluate})=>{
  await send('Network.setBypassServiceWorker',{bypass:false});
  await visit('/scientific/','#keys button');
  await waitFor(()=>evaluate('!!navigator.serviceWorker.controller'),'installed offline shell');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await evaluate('window.beforeOfflineReload=true');
  await send('Page.reload',{ignoreCache:true});
  await waitFor(()=>evaluate("!window.beforeOfflineReload && !!document.querySelector('#keys button')"),'offline keypad');
  assert.equal(await evaluate(`(() => {
    document.querySelector('#expression').value='sqrt(144)+2^4';
    document.querySelector('#pad').requestSubmit();
    return document.querySelector('#answer').textContent;
  })()`),'28');
});

browserCheck('converter remains interactive offline after a direct visit with no HTTP cache', async ({send,visit,evaluate,stopServer}) => {
  await send('Network.setBypassServiceWorker', {bypass:false});
  await send('Network.setCacheDisabled', {cacheDisabled:true});
  await visit('/converters/', '#unitValue');
  await waitFor(() => evaluate('!!navigator.serviceWorker.controller'), 'controlled converter');
  const allAssetsCached = () => evaluate(`(async () => {
    const urls = [...new Set(performance.getEntriesByType('resource')
      .map(entry => new URL(entry.name))
      .filter(url => url.origin === location.origin && !url.search && url.pathname.endsWith('.mjs'))
      .map(url => url.href))];
    const entries = await Promise.all(urls.map(url => caches.match(url)));
    return urls.includes(location.origin + '/catalog/public/converter-registry.mjs') && entries.every(Boolean);
  })()`);
  await waitFor(allAssetsCached, 'converter module graph in Cache Storage');
  await evaluate('window.beforeOfflineReload=true');
  await stopServer();
  await send('Network.emulateNetworkConditions', {offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Page.reload');
  await waitFor(() => evaluate("!window.beforeOfflineReload && !!document.querySelector('#unitValue')"), 'offline converter controls');
  const answer = await evaluate(`(() => {
    const amount = document.querySelector('#unitValue');
    amount.value = '5';
    amount.dispatchEvent(new Event('input', {bubbles:true}));
    return document.querySelector('.unit-result strong').textContent;
  })()`);
  assert.match(answer, /^16\.404199 ft$/);
});

browserCheck('a directly opened photo workspace retains its practice board offline', async ({send,visit,evaluate,stopServer}) => {
  await send('Network.setBypassServiceWorker', {bypass:false});
  await send('Network.setCacheDisabled', {cacheDisabled:true});
  await visit('/measure/photo/', '#load-demo');
  await waitFor(() => evaluate('!!navigator.serviceWorker.controller'), 'photo workspace service worker');
  await waitFor(() => evaluate(`(async () => {
    const paths = [...new Set(performance.getEntriesByType('resource')
      .map(entry => new URL(entry.name))
      .filter(url => url.origin === location.origin && !url.search && /\\.(?:mjs|css)$/.test(url.pathname))
      .map(url => url.pathname))];
    if (!paths.includes('/catalog/public/physics-engineering-expansion.mjs')) return false;
    return (await Promise.all(paths.map(path => caches.match(path)))).every(Boolean);
  })()`), 'photo workspace dependency graph in Cache Storage');
  await evaluate('window.beforeOfflineReload=true');
  await stopServer();
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Page.reload');
  await waitFor(() => evaluate("!window.beforeOfflineReload && !!document.querySelector('#load-demo')"), 'offline photo workspace');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  await evaluate("document.querySelector('#load-demo').click()");
  await waitFor(() => evaluate("document.querySelector('#measurement-image').naturalWidth > 0"), 'cached practice image');
  const reading = await evaluate(`(() => {
    const el = id => document.getElementById(id);
    el('measure-length').click();
    for (const x of [25,75]) {
      el('point-x').value = x;
      el('point-y').value = 50;
      el('place-coordinate').click();
    }
    return el('measurement-value').textContent;
  })()`);
  assert.equal(reading, '100 cm');
});

browserCheck('feedback retries use one report ID and preserve edits during delivery',async ({visit,evaluate})=>{
  await visit('/','#feedbackForm');
  await evaluate(`(() => {
    const nativeFetch=window.fetch.bind(window);
    window.attempts=[];
    window.fetch=(url,options={})=>{
      if(url!=='/api/feedback')return nativeFetch(url,options);
      if(options.method!=='POST')return Promise.resolve(Response.json({enabled:true}));
      const report=JSON.parse(options.body);
      window.attempts.push(report);
      if(window.attempts.length===1)return Promise.resolve(Response.json({accepted:false},{status:429}));
      if(window.attempts.length===2)return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('Timed out')),{once:true}));
      return new Promise(resolve=>window.accept=()=>resolve(Response.json({accepted:true,id:report.id})));
    };
  })()`);
  await evaluate("import('/app.mjs').then(()=>true)");
  await waitFor(()=>evaluate("document.querySelector('#sendFeedback').closest('form').scrollIntoView({behavior:'instant',block:'center'}); !document.querySelector('#sendFeedback').hidden"),'enabled local test inbox');
  await evaluate(`(() => {
    document.querySelector('#feedbackType').value='usability';
    document.querySelector('#feedbackMessage').value='Original report';
    document.querySelector('#sendFeedback').click();
  })()`);
  await waitFor(()=>evaluate("document.querySelector('#feedbackStatus').textContent.includes('busy')"),'retry feedback');
  await evaluate(`(() => {
    const schedule=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>schedule(fn,ms===20000?10:ms,...args);
    try { document.querySelector('#sendFeedback').click(); } finally { window.setTimeout=schedule; }
  })()`);
  await waitFor(()=>evaluate("document.querySelector('#feedbackStatus').textContent.includes('could not be confirmed') && !document.querySelector('#sendFeedback').disabled"),'timed-out send');
  assert.equal(await evaluate("document.querySelector('#feedbackMessage').value"),'Original report');
  await evaluate("document.querySelector('#sendFeedback').click();document.querySelector('#feedbackMessage').value='A second report';window.accept()");
  await waitFor(()=>evaluate("document.querySelector('#feedbackStatus').textContent.includes('Accepted')"),'accepted receipt');
  assert.deepEqual(await evaluate("[window.attempts.length,new Set(window.attempts.map(r=>r.id)).size,document.querySelector('#feedbackMessage').value]"),[3,1,'A second report']);
});

browserCheck('homepage search finds measurement and scientific workspaces from task wording',async ({visit,evaluate,enter,send})=>{
  await visit('/','#catalog-search');
  await evaluate("import('/home-app.mjs').then(()=>true)");
  for(const [query,route] of [
    ['How fast am I going right now?','/measure/speed/'],
    ['Find the height of my door in a picture','/measure/photo/'],
    ['Track distance to a printed image','/measure/ar/'],
    ['Calculate the square root of 144','/scientific/'],
  ]){
    await evaluate(`(() => {
      const input=document.querySelector('#catalog-search');
      input.value=${JSON.stringify(query)};
      input.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    await waitFor(()=>evaluate(`!!document.querySelector('#unified-search-additions a[href="${route}"]')`),query);
  }
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await evaluate("document.querySelector('#catalog-search').focus()");
  await enter();
  await waitFor(()=>evaluate("location.pathname==='/scientific/' && !!document.querySelector('#keys button')"),'open scientific result with Enter');
});

browserCheck('mobile browse groups find a topic and list all percentage tools once', async ({visit,evaluate,send}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:360,height:800,deviceScaleFactor:1,mobile:true});
  await visit('/','#catalog-search');
  await evaluate("import('/home-app.mjs').then(()=>true)");
  await evaluate("document.querySelector('.topic-disclosure summary').click()");
  await waitFor(() => evaluate("document.querySelectorAll('.topic-family').length === 10"), 'topic families');
  const choice = await evaluate(`(() => {
    const field = document.querySelector('#topic-search');
    field.value = 'link utilization';
    field.dispatchEvent(new Event('input',{bubbles:true}));
    const group = [...document.querySelectorAll('.topic-family')].find(family => family.open && family.querySelector('[data-topic="Network estimates"]'));
    const fits = document.documentElement.scrollWidth <= innerWidth;
    const shown = group?.querySelector('.topic-family-label')?.textContent;
    group?.querySelector('[data-topic="Network estimates"]').click();
    return {fits,shown,selected:document.activeElement.dataset.topic,
       titles:[...document.querySelectorAll('.calc-card .card-name')].map(title=>title.textContent)};
  })()`);
  assert.equal(choice.fits,true);
  assert.match(choice.shown,/Computing and digital media/);
  assert.equal(choice.selected,'Network estimates');
  assert.ok(choice.titles.some(label=>label.includes('Network link utilization')));
  assert.ok(!choice.titles.some(label=>label.includes('Concurrent requests')));

  const result = await evaluate(`(() => {
    document.querySelector('.topic-featured [data-topic="Percentages"]').click();
    for (let page = 0; page < 5; page++) {
      const more = document.querySelector('#catalog-load-more');
      if (!more || more.hidden) break;
      more.click();
    }
    const ids = [...document.querySelectorAll('.calc-card')].map(link=>link.dataset.testid);
    return {ids,pressed:document.querySelector('.topic-featured [data-topic="Percentages"]').getAttribute('aria-pressed')};
  })()`);
  assert.equal(result.pressed,'true');
  assert.equal(result.ids.length,31);
  assert.equal(new Set(result.ids).size,result.ids.length);
  assert.ok(result.ids.includes('calculator-card-discount-price'));
  assert.ok(result.ids.includes('calculator-card-final-exam-score-needed'));
  assert.ok(!result.ids.includes('calculator-card-logistic-percentile-cutoff'));
});

browserCheck('directed unit search opens the right converter with the original input', async ({visit, evaluate, enter, send}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await visit('/','#catalog-search');
  await evaluate("import('/home-app.mjs').then(()=>true)");
  const search = async (selector, query) => evaluate(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    input.value = ${JSON.stringify(query)};
    input.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  await search('#catalog-search', '20 mW to W');
  await waitFor(() => evaluate("document.querySelector('#unified-search-additions p')?.textContent.includes('No converter matches this unit pair')"), 'directed converter index');
  const mismatch = await evaluate(`(() => {
    return [
      document.querySelector('#unified-search-additions p')?.textContent,
      document.querySelectorAll('#auraCalculatorGrid .calc-card, #unified-search-additions a[href^="/converters/convert-"]').length
    ];
  })()`);
  assert.match(mismatch[0], /No converter matches this unit pair/);
  assert.equal(mismatch[1], 0);

  await search('#catalog-search', '−40°C to °F');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('#unified-search-additions a[href^="/converters/convert-"]')].map(link => link.pathname)`),
    ['/converters/convert-degrees-celsius-to-degrees-fahrenheit/']);
  await evaluate("document.querySelector('#catalog-search').focus()");
  await enter();
  await waitFor(() => evaluate("location.pathname.endsWith('/convert-degrees-celsius-to-degrees-fahrenheit/') && document.querySelector('.calculator-form')?.elements.value?.value === '-40'"), 'exact Celsius input carried from homepage');
  await visit('/converters/', '#converterDirectorySearch');
  await waitFor(() => evaluate("document.querySelectorAll('#converterDirectoryGrid .directory-links a').length > 0"), 'converter directory');
  await search('#converterDirectorySearch', 'USD to EUR');
  assert.equal(await evaluate("document.querySelector('#converterDirectoryGrid a')?.pathname"), '/currency/');
  await search('#converterDirectorySearch', '8 Mb to MB');
  const entry = await evaluate(`[...document.querySelectorAll('.directory-links a')].map(link => link.pathname)`);
  assert.deepEqual(entry, ['/converters/convert-megabits-decimal-to-megabytes-decimal/']);
  await evaluate("document.querySelector('.directory-links a').click()");
  await waitFor(() => evaluate("location.pathname.endsWith('/convert-megabits-decimal-to-megabytes-decimal/') && document.querySelector('.calculator-form')?.elements.value?.value === '8'"), 'exact bit input carried from converter directory');
});

browserCheck('optional photo AI waits for user interaction and recovers from a stalled request',async ({visit,evaluate})=>{
  await visit('/measure/photo/','#vision-check');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  await evaluate(`(() => {
    const originalFetch=window.fetch.bind(window);
    window.visionCalls=[];
    window.fetch=(url,options)=>{
      if(!String(url).startsWith('/api/vision/'))return originalFetch(url,options);
      window.visionCalls.push(url);
      if(url.endsWith('/status'))return Promise.resolve(Response.json({configured:true}));
      return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
    };
    document.querySelector('#load-demo').click();
  })()`);
  assert.equal(await evaluate("document.querySelector('#vision-status').textContent"),'Open AI guidance to check availability.');
  await evaluate("document.querySelector('#vision-check').closest('details').open=true");
  await waitFor(()=>evaluate("document.querySelector('#vision-status').textContent.includes('AI is configured')"),'AI connection');
  assert.deepEqual(await evaluate('window.visionCalls'),['/api/vision/status']);
  await waitFor(()=>evaluate("document.querySelector('#measurement-image').naturalWidth>0"),'practice photo');
  await evaluate(`(() => {
    const schedule=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>schedule(fn,ms===50000?500:ms,...args);
    try { document.querySelector('#vision-analyze').click(); } finally { window.setTimeout=schedule; }
  })()`);
  await waitFor(()=>evaluate("document.querySelector('#vision-status').textContent.includes('timed out') && !document.querySelector('#vision-analyze').disabled"),'AI timeout recovery');
  assert.deepEqual(await evaluate('window.visionCalls'),['/api/vision/status','/api/vision/analyze']);
  await evaluate("document.querySelector('#vision-analyze').click()");
  await waitFor(()=>evaluate('window.visionCalls.length===3'),'retry started');
  const restored=await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})); [document.querySelector('#vision-analyze').disabled,document.querySelector('#vision-answer').hidden,document.querySelector('#vision-status').textContent]");
  assert.deepEqual(restored.slice(0,2),[false,true]);
  assert.match(restored[2],/AI is configured/);
  assert.match(await evaluate("document.querySelector('#scale-record').textContent"),/100 cm/);
});

browserCheck('invalid replacement uploads preserve the original photo resource',async ({visit,evaluate})=>{
  await visit('/measure/photo/','#photo-file');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  await evaluate(`(() => {
    window.chooseTestFile=file=>{
      const input=document.querySelector('#photo-file');
      const data=new DataTransfer();
      data.items.add(file);input.files=data.files;input.dispatchEvent(new Event('change'));
    };
    chooseTestFile(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"></svg>'],'first.svg',{type:'image/svg+xml'}));
  })()`);
  await waitFor(()=>evaluate("document.querySelector('#measurement-image').naturalWidth===320"),'original image');
  await evaluate("window.originalPhoto=document.querySelector('#measurement-image').src;chooseTestFile(new File(['unreadable'],'bad.png',{type:'image/png'}))");
  await waitFor(()=>evaluate("document.querySelector('#photo-file').files.length===0"),'invalid replacement');
  const usable=await evaluate(`(async()=>{
    const probe=new Image();probe.src=window.originalPhoto;await probe.decode();
    return [probe.naturalWidth,document.querySelector('#measurement-image').src===window.originalPhoto,document.querySelector('#set-scale').disabled];
  })()`);
  assert.deepEqual(usable,[320,true,false]);
});

browserCheck('navigating away releases a live photo preview and preserves the calibrated photo',async ({visit,evaluate})=>{
  await visit('/measure/photo/','#camera-start');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  await evaluate(`(() => {
    document.querySelector('#load-demo').click();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    const feed=canvas.captureStream(15);
    window.previewTrack=feed.getVideoTracks()[0];
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>feed});
    document.querySelector('#camera-start').click();
    window.paint=setInterval(()=>ctx.fillRect(0,0,30,30),60);
  })()`);
  await waitFor(()=>evaluate("!document.querySelector('#capture-frame').hidden"),'live preview');
  const after=await evaluate(`(() => {
    clearInterval(window.paint);
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    return [window.previewTrack.readyState,document.querySelector('#measurement-image').hidden,
      document.querySelector('#measurement-overlay .scale-line')!==null,
      document.querySelector('#scale-record').textContent,document.querySelector('#measure-area').disabled];
  })()`);
  assert.deepEqual(after.slice(0,3),['ended',false,true]);
  assert.match(after[3],/100 cm/);
  assert.equal(after[4],false);
  const fallback=await evaluate(`(() => {
    document.querySelector('[data-measure-mode="ar"]').click();
    document.querySelector('#ar-photo-fallback').click();
    return [document.querySelector('[data-measure-panel="photo"]').hidden,
      document.activeElement.dataset.measureMode,document.querySelector('#scale-record').textContent];
  })()`);
  assert.deepEqual(fallback.slice(0,2),[false,'photo']);
  assert.match(fallback[2],/100 cm/);
});

browserCheck('photo camera releases delayed permission after cancel or backgrounding', async ({visit,evaluate})=>{
  await visit('/measure/photo/','#camera-start');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  const states=await evaluate(`(async()=>{
    const start=document.querySelector('#camera-start');
    const captures=document.querySelector('#capture-frame');
    let grant,stops=0;
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>new Promise(resolve=>grant=resolve)});
    const results=[];
    for(const cancel of ['button','background','pagehide']){
      start.click();
      results.push(start.textContent);
      if(cancel==='button') start.click();
      else if(cancel==='pagehide') window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
      else {
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
      }
      grant({getTracks:()=>[{stop:()=>stops++}]});
      await Promise.resolve();
      results.push(start.textContent,captures.hidden,stops,document.querySelector('#measurement-stage').hidden,!document.querySelector('#measure-empty').hidden);
    }
    return results;
  })()`);
  assert.deepEqual(states,[1,2,3].flatMap(stops=>['Cancel camera request','Open camera',true,stops,true,true]));
});

browserCheck('photo camera switching releases each stream and keeps the calibrated photo', async ({visit,evaluate})=>{
  await visit('/measure/photo/','#camera-start');
  await evaluate(`(async () => {
    await import('/measure/measure.mjs');
    document.querySelector('#load-demo').click();
    const camera = { requests: [], tracks: [], failRear: false };
    window.switchingCamera = camera;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {value: async ({video, audio}) => {
      const facing = video.facingMode.exact ?? video.facingMode.ideal;
      camera.requests.push([facing, video.facingMode.exact !== undefined, audio,
        camera.tracks.at(-1)?.readyState ?? null]);
      if (camera.failRear && facing === 'environment') {
        camera.failRear = false;
        throw new DOMException('Test camera unavailable', 'NotReadableError');
      }
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const feed = canvas.captureStream(15);
      const track = feed.getVideoTracks()[0];
      track.getSettings = () => ({facingMode: facing});
      camera.tracks.push(track);
      const paint = setInterval(() => {
        if (track.readyState === 'ended') clearInterval(paint);
        else ctx.fillRect(0, 0, 32, 32);
      }, 60);
      return feed;
    }});
    document.querySelector('#camera-start').click();
  })()`);
  await waitFor(() => evaluate("!document.querySelector('#camera-switch').hidden"), 'rear preview');
  assert.equal(await evaluate("document.querySelector('#camera-switch').textContent"), 'Switch to front camera');
  await evaluate("document.querySelector('#camera-switch').click()");
  await waitFor(() => evaluate("!document.querySelector('#camera-switch').hidden && document.querySelector('#camera-switch').textContent === 'Switch to rear camera'"), 'front preview');
  await evaluate(`(() => {
    window.switchingCamera.failRear = true;
    document.querySelector('#camera-switch').click();
  })()`);
  await waitFor(() => evaluate("document.querySelector('#measure-status').textContent.includes('previous camera has reopened')"), 'camera recovery');
  const result = await evaluate(`(() => {
    document.querySelector('#camera-start').click();
    return {
      requests: window.switchingCamera.requests,
      tracks: window.switchingCamera.tracks.map(track => track.readyState),
      photoHidden: document.querySelector('#measurement-image').hidden,
      scale: document.querySelector('#scale-record').textContent
    };
  })()`);
  assert.deepEqual(result.requests, [
    ['environment', false, false, null],
    ['user', true, false, 'ended'],
    ['environment', true, false, 'ended'],
    ['user', true, false, 'ended'],
  ]);
  assert.deepEqual(result.tracks, ['ended', 'ended', 'ended']);
  assert.equal(result.photoHidden, false);
  assert.match(result.scale, /100 cm/);
});

browserCheck('measurement instruments and calculator handoffs', async ({evaluate,visit,state})=>{
    await visit('/calculators/simultaneous-remainders/');
    await evaluate(`(() => {
      const form=document.querySelector('.calculator-form');
      for (const [id,value] of Object.entries({a:2,m:3,b:3,n:5})) form.elements[id].value=value;
      form.requestSubmit();
    })()`);
    assert.match((await state()).output,/^8\b/);
    await visit('/measure/photo/', '#suggest-width');
    await evaluate(`(async () => {
      await import('/measure/measure.mjs');
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 80;
      const context = canvas.getContext('2d');
      context.fillRect(0, 0, 128, 80);
      context.fillStyle = 'white';
      context.fillRect(40, 15, 48, 45);
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'known-span.png', {type:'image/png'}));
      const input = document.querySelector('#photo-file');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    })()`);
    await waitFor(() => evaluate("!document.querySelector('#suggest-width').disabled"), 'photo width tool');
    const reviewed = await evaluate(`(() => {
      const find = id => document.getElementById(id);
      find('suggest-width').click();
      find('place-coordinate').click();
      const right = find('span-right');
      const left = Number(find('span-left').value);
      const initial = Number(right.value) - left;
      right.value = String(left - 1);
      right.dispatchEvent(new Event('input'));
      const rejected = find('accept-width').disabled;
      right.value = String(left + 42);
      right.dispatchEvent(new Event('input'));
      find('accept-width').click();
      return [initial, rejected, find('measurement-value').textContent];
    })()`);
    assert.equal(reviewed[0], 48);
    assert.equal(reviewed[1], true);
    assert.match(reviewed[2], /42\s*px/);
    const photoEdits = await evaluate(`(() => {
      const get = id => document.getElementById(id);
      const state = () => [get('notebook-count').textContent, get('measurement-output').hidden,
        get('review-width').hidden, get('redo-point').disabled];
      const stage = get('measurement-stage');
      const box = stage.getBoundingClientRect();
      const finger = x => new Touch({identifier:x, target:stage, clientX:box.left+x, clientY:box.top+15});
      for (const [type, xs] of [['touchstart',[10,30]],['touchmove',[5,45]],['touchend',[]]]) {
        stage.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:xs.map(finger)}));
      }
      if (get('measure-zoom').valueAsNumber !== 2 || get('measure-zoom-value').value !== '2×') throw Error('Pinch scale mismatch');
      get('undo-point').click();
      const undone = state();
      get('redo-point').click();
      const redone = state();
      get('clear-marks').click();
      get('undo-point').click();
      const recovered = get('measurement-value').textContent;
      get('measure-length').click();
      const branched = get('redo-point').disabled;
      get('reset-measurement').click();
      return [undone, redone, recovered, branched, get('undo-point').disabled, get('redo-point').disabled];
    })()`);
    assert.deepEqual(photoEdits, [['0',true,false,false],['1',false,true,true],'42 px',true,true,true]);
    await evaluate("document.querySelector('#load-demo').click()");
    await waitFor(()=>evaluate("!document.querySelector('#measure-angle').disabled"),'practice photo');
    const carriedAngle=await evaluate(`(() => {
      const el=id=>document.getElementById(id);
      el('measure-angle').click();
      for(const [x,y] of [[10,20],[20,20],[20,30]]) {
        el('point-x').value=x;el('point-y').value=y;el('place-coordinate').click();
      }
      const answer=el('measurement-value').textContent;
      el('measurement-handoffs').querySelector('button').click();
      return [answer,JSON.parse(sessionStorage.getItem('auracalc.visual-measurement.v1'))];
    })()`);
    assert.match(carriedAngle[0],/90/);
    assert.match(carriedAngle[1].method,/Image-plane angle/);
    assert.ok(Number.isFinite(Date.parse(carriedAngle[1].measuredAt)));
    await waitFor(()=>evaluate("location.pathname.startsWith('/calculators/')"),'transferred photo angle');
    await visit('/measure/ar/', '#ar-target-file');
    await evaluate(`(async()=>{
      await import('/measure/measure.mjs');
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=96;
      const ctx=canvas.getContext('2d');
      ctx.fillRect(5,7,20,60);ctx.fillRect(28,10,45,24);
      const file=new File([await new Promise(resolve=>canvas.toBlob(resolve))],'target.png',{type:'image/png'});
      const transfer=new DataTransfer();transfer.items.add(file);
      const input=document.getElementById('ar-target-file');
      const width=document.getElementById('ar-target-width');
      width.value='12';width.dispatchEvent(new Event('input'));
      input.files=transfer.files;input.dispatchEvent(new Event('change'));
    })()`);
    await waitFor(()=>evaluate("!document.getElementById('ar-target-start').disabled"),'decoded local target');
    const markerJourney=await evaluate(`(async()=>{
      const get=id=>document.getElementById(id);
      const handlers={};
      const mockSession={visibilityState:'visible',renderState:{baseLayer:{framebuffer:null}},
        addEventListener:(type,fn)=>{handlers[type]=fn;},updateRenderState(){},
        requestReferenceSpace:async()=>({addEventListener(){}}),requestAnimationFrame(fn){this.frame=fn;},
        async end(){handlers.end();}};
      let settings;
      const gl={makeXRCompatible:async()=>{},bindFramebuffer(){},clearColor(){},clear(){}};
      const original=HTMLCanvasElement.prototype.getContext;
      const originalXR=Object.getOwnPropertyDescriptor(navigator,'xr');
      const originalLayer=Object.getOwnPropertyDescriptor(window,'XRWebGLLayer');
      try {
        Object.defineProperty(navigator,'xr',{configurable:true,value:{requestSession:async(_,options)=>{settings=options;return mockSession;}}});
        Object.defineProperty(window,'XRWebGLLayer',{configurable:true,value:class {}});
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl'?gl:original.call(this,type,...args);};
        get('ar-target-start').click();
        for(let i=0;i<10&&!mockSession.frame;i++) await new Promise(resolve=>setTimeout(resolve,10));
        const tick=(viewer,object,state)=>mockSession.frame(performance.now(),{
          getImageTrackingResults:()=>[{index:0,trackingState:state,imageSpace:{}}],
          getViewerPose:()=>({transform:{position:{x:0,y:0,z:viewer}}}),
          getPose:()=>({transform:{position:{x:0,y:0,z:object}}}),
        });
        tick(0,-4,'tracked');const initial=get('ar-live-value').textContent;
        tick(-1,-4,'tracked');get('ar-place').click();
        tick(-1,-6,'tracked');const moved=get('ar-live-value').textContent;
        tick(-1,-6,'emulated');get('ar-place').click();
        const missing=[get('ar-place').disabled,get('ar-live-value').textContent,get('ar-notebook').children.length];
        window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
        return [settings.requiredFeatures,settings.trackedImages[0].widthInMeters,initial,moved,missing,
          get('ar-value').textContent,get('ar-result-note').textContent,get('ar-notebook').textContent,
          [get('ar-overlay').hidden,get('ar-target-start').disabled,get('ar-target-file').files.length]];
      } finally {
        HTMLCanvasElement.prototype.getContext=original;
        if(originalXR)Object.defineProperty(navigator,'xr',originalXR);else delete navigator.xr;
        if(originalLayer)Object.defineProperty(window,'XRWebGLLayer',originalLayer);else delete window.XRWebGLLayer;
      }
    })()`);
    assert.deepEqual(markerJourney.slice(0,6),[['image-tracking','dom-overlay'],.12,'About 4.00 m','About 5.00 m',[true,'',1],'About 3 m']);
    assert.match(markerJourney[6],/camera-to-marker/i);
    assert.match(markerJourney[7],/Image range/);
    assert.deepEqual(markerJourney[8],[true,false,1]);
    const transferred = await evaluate(`(() => {
      document.querySelector('#ar-notebook button').click();
      document.querySelector('#ar-handoffs button').click();
      return JSON.parse(sessionStorage.getItem('auracalc.visual-measurement.v1'));
    })()`);
    assert.equal(transferred.source,'AR image range');
    assert.match(transferred.method,/measured print width/);
    assert.ok(Number.isFinite(Date.parse(transferred.measuredAt)));
    await waitFor(()=>evaluate("location.pathname.startsWith('/calculators/')"),'transferred AR measurement');
    await visit('/measure/speed/', '#speed-start');
    await evaluate("import('/measure/measure.mjs').then(() => true)");
    assert.equal(await evaluate("document.querySelector('[data-measure-panel=speed]').hidden"), false);
    const speedStates = await evaluate(`(() => {
      const output = () => document.querySelector('#speed-value').textContent;
      let callback, reportError;
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        watchPosition(success, failure) { callback = success; reportError = failure; return 17; }, clearWatch() {}
      }});
      const t = Date.now() - 3000;
      const fix = (time, longitude, speed) => callback({ timestamp: time, coords: {latitude:0,longitude,accuracy:2,speed} });
      document.querySelector('#speed-start').click();
      fix(t,0,10);
      const initial = output();
      fix(t+1000,0.00009,10);
      const moving = output();
      const unit = document.querySelector('#speed-unit');
      unit.value = 'm/s'; unit.dispatchEvent(new Event('change'));
      const inMetres = output();
      fix(t+2000,0.00018,10);
      const distance=document.querySelector('#trip-distance').textContent;
      const realNow=Date.now;
      const outage=t+2400;
      let clock=outage;
      Date.now=()=>clock;
      const recovery=[];
      try {
        reportError({code:2});
        fix(t+2200,0.00020,10);
        recovery.push(output());
        clock+=1000; fix(clock,0.00030,10);
        recovery.push(output());
        clock+=1000; fix(clock,0.00039,10);
        recovery.push(output(),document.querySelector('#trip-distance').textContent);
      } finally { Date.now=realNow; }
      document.querySelector('#speed-stop').click();
      fix(t+2000,0.00018,10);
      return [initial,moving,inMetres,output(),document.querySelector('#speed-handoffs').hidden,distance,recovery];
    })()`);
    assert.deepEqual(speedStates, ['—','36','10','—',true,'10 m',['—','—','10','10 m']]);
});

browserCheck('camera motion lab tracks a calibrated target and suppresses speed outside the board', async ({visit,evaluate,send}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:360,height:780,deviceScaleFactor:1,mobile:true});
  await visit('/prototype/reforge-motion/', '#start');
  await waitFor(() => evaluate("typeof document.querySelector('#start').onclick === 'function'"), 'camera lab controls');
  const states = await evaluate(`(async () => {
    const $ = id => document.getElementById(id);
    const video = $('source'), analysis = $('view').getContext('2d');
    let width = 320, height = 180;
    const corners = [[40,30], [240,30], [240,150], [40,150]];
    let callback, data, exported, released = false;
    URL.createObjectURL = blob => { exported = blob; return 'blob:motion-test'; };
    HTMLAnchorElement.prototype.click = () => {};
    const track = new EventTarget();
    track.stop = () => { released = true; };
    const fakeStream = { getTracks: () => [track], getVideoTracks: () => [track] };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => fakeStream });
    Object.defineProperties(video, {
      srcObject: { value: null, writable: true },
      videoWidth: { get: () => width },
      videoHeight: { get: () => height }
    });
    video.play = async () => {};
    video.requestVideoFrameCallback = handler => { callback = handler; return 1; };
    video.cancelVideoFrameCallback = () => { callback = null; };
    analysis.drawImage = () => {};
    analysis.getImageData = () => ({ data });
    const paint = (target, time, presentedFrames, gain = 1, exposure = 0) => {
      data = new Uint8ClampedArray(4 * width * height);
      for (const [index,[x,y]] of [...corners, target].filter(Boolean).entries()) {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const cell = (dy+4)*9+dx+4, offset = 4*((y+dy)*width+x+dx);
          const shade = ((cell+1)*(cell+index*19+7)*23 + index*17) % 256;
          const light = Math.round(shade * gain + exposure);
          data.set([light, light, light, 255], offset);
        }
      }
      callback(0, { mediaTime: time, presentedFrames });
    };
    const pick = ([x,y]) => { $('x').value = x; $('y').value = y; $('pick').click(); };
    $('mode').value = 'plane';
    $('mode').dispatchEvent(new Event('input'));
    $('reference-width').value = '2';
    $('reference-height').value = '1.2';
    $('coplanar').checked = true;
    $('record-benchmark').checked = true;
    await $('start').onclick();
    const before = $('speed').textContent;
    paint([233,90], 1, 1);
    corners.forEach(pick);
    pick([233,90]);
    paint([238,90], 1.1, 2, 0.45, 32);
    const tracked = $('speed').textContent;
    $('display-unit').value = 'km/h';
    $('display-unit').dispatchEvent(new Event('change'));
    const units = ['speed', 'mean-speed', 'peak-speed', 'tracked-time'].map(id => $(id).textContent);
    paint([243,90], 1.2, 4, 0.45, 32);
    const outside = [$('speed').textContent, $('status').textContent, $('mean-speed').textContent];
    paint([180,90], 1.3, 5);
    pick([180,90]);
    paint([184,90], 1.4, 6);
    paint([190,90], 1.6, 7);
    const reacquired = ['speed', 'mean-speed', 'peak-speed', 'tracked-time'].map(id => $(id).textContent);
    $('change-target').click();
    const changedTarget = [$('speed').textContent, $('change-target').disabled];
    pick([190,90]);
    paint([196,90], 1.7, 8);
    paint(null, 1.8, 9);
    const occluded = [$('speed').textContent, $('status').textContent];
    paint([190,90], 1.9, 10);
    pick([190,90]);
    paint([192,90], 2, 11);
    width = 180;
    height = 320;
    paint(null, 2.1, 12);
    const rotated = [$('speed').textContent, $('view').width, $('view').height, $('status').textContent];
    $('stop').click();
    $('download-benchmark').click();
    const csv = await exported.text();
    const bounds = $('view').getBoundingClientRect();
    const mobileFit = document.documentElement.scrollWidth === innerWidth && Math.abs(bounds.width / bounds.height - 180 / 320) < 0.01;
    return { before, tracked, units, outside, reacquired, changedTarget, occluded, rotated, mobileFit, released, callbackCancelled: !callback, csv };
  })()`);
  assert.equal(states.before, '—');
  assert.equal(states.tracked, '0.50 m/s');
  assert.deepEqual(states.units, ['1.80 km/h', '1.80 km/h', '1.80 km/h', '0.10 s']);
  assert.deepEqual(states.outside, ['—', 'The target left the calibration rectangle. Select a target inside it.', '1.80 km/h']);
  assert.deepEqual(states.reacquired, ['1.08 km/h', '1.20 km/h', '1.44 km/h', '0.30 s']);
  assert.deepEqual(states.changedTarget, ['—', true]);
  assert.deepEqual(states.occluded, ['—', 'Lost the target. Select a new target using the same fixed marks.']);
  assert.deepEqual(states.rotated, ['—', 180, 320, 'Camera framing changed. Select the fixed marks again.']);
  assert.equal(states.mobileFit, true);
  assert.equal(states.released, true);
  assert.equal(states.callbackCancelled, true);
  assert.match(states.csv, /presented_frames,playback_dropped_frames,processing_ms,unit,state,speed/);
  const rows = states.csv.trim().split('\n').slice(1).map(row => row.split(','));
  assert.deepEqual(rows.slice(0,3).map(row => [row[2], ...row.slice(5,7)]), [
    ['1','m/s','selecting'], ['2','m/s','tracking'], ['4','m/s','invalid-calibration'],
  ]);
  assert.ok(Math.abs(Number(rows[1][7]) - 0.5) < 1e-10);
  assert.equal(rows[2][7], '');
  assert.equal(rows.at(-1)[6], 'frame-resized');
  assert.equal(rows.at(-1)[7], '');
});

browserCheck('angled photo calibration rectifies measurements and preserves their reference', async ({visit, evaluate, send}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await visit('/measure/photo/', '#load-demo');
  await waitFor(() => evaluate("typeof document.querySelector('#set-rectangle-scale').getAttribute('aria-pressed') === 'string'"), 'photo controls');
  const result = await evaluate(`(async () => {
    const el = id => document.getElementById(id);
    el('load-demo').click();
    el('rectangle-calibration').open = true;
    el('reference-rectangle-width').value = '200';
    el('reference-rectangle-height').value = '100';
    el('set-rectangle-scale').click();
    const pick = ([x,y]) => {
      el('point-x').value = x;
      el('point-y').value = y;
      el('place-coordinate').click();
    };
    const corners = [[20,25],[80,25],[60,75],[40,75]];
    corners.forEach(pick);
    const reference = el('scale-record').textContent;
    const hasOutline = !!el('measurement-overlay').querySelector('polygon.scale-line');
    el('measure-length').click();
    pick([10,10]);
    const outside = el('measure-status').textContent;
    corners.slice(0,2).forEach(pick);
    const length = el('measurement-value').textContent;
    el('measure-area').click();
    corners.forEach(pick);
    el('finish-area').click();
    const area = el('measurement-value').textContent;
    el('measure-angle').click();
    pick(corners[1]); pick(corners[0]); pick(corners[3]);
    const angle = el('measurement-value').textContent;
    let file;
    URL.createObjectURL = blob => { file = blob; return 'blob:photo-export-test'; };
    HTMLAnchorElement.prototype.click = () => {};
    el('export-measurements').click();
    const report = await file.text();
    const width = el('reference-rectangle-width');
    width.value = '300';
    width.dispatchEvent(new Event('input'));
    const invalidated = el('scale-record').textContent;
    const savedNote = el('measurement-note').textContent;
    el('undo-point').click();
    const restored = [el('scale-record').textContent, width.value];
    const fits = document.documentElement.scrollWidth <= 390;
    el('measurement-handoffs').querySelector('button').click();
    return { reference, hasOutline, outside, length, area, angle, report, invalidated, savedNote,
      restored, fits, carried: JSON.parse(sessionStorage.getItem('auracalc.visual-measurement.v1')) };
  })()`);
  assert.equal(result.reference, 'Reference rectangle: 200 × 100 cm');
  assert.equal(result.hasOutline, true);
  assert.match(result.outside, /inside the calibration rectangle/);
  assert.equal(result.length, '200 cm');
  assert.equal(result.area, '20,000 cm²');
  assert.equal(result.angle, '90 °');
  assert.match(result.report, /Reference corners:.*→.*→.*→/);
  assert.match(result.report, /Perspective-corrected estimate/);
  assert.match(result.invalidated, /No reference set/);
  assert.match(result.savedNote, /200 × 100 cm/);
  assert.deepEqual(result.restored, [result.reference, '200']);
  assert.equal(result.fits, true);
  assert.match(result.carried.method, /Perspective-corrected/);
  assert.equal(result.carried.value, 90);
});

browserCheck('suggested photo outlines support correction, undo and safe area handoffs', async ({visit, evaluate, send}) => {
  await send('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await visit('/measure/photo/', '#suggest-outline');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  await evaluate(`(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    context.fillStyle = '#222';
    context.fillRect(0,0,128,80);
    context.fillStyle = '#eee';
    context.fillRect(28,12,40,10);
    context.fillRect(28,22,20,20);
    context.fillRect(95,25,20,20);
    const image = await new Promise(resolve => canvas.toBlob(resolve));
    const transfer = new DataTransfer();
    transfer.items.add(new File([image], 'known-outline.png', {type:'image/png'}));
    const input = document.querySelector('#photo-file');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor(() => evaluate("!document.querySelector('#suggest-outline').disabled"), 'photo outline suggestion');

  const result = await evaluate(`(() => {
    const el = id => document.getElementById(id);
    const pick = (x,y) => {
      el('point-x').value = x/128*100;
      el('point-y').value = y/80*100;
      el('place-coordinate').click();
    };
    el('suggest-outline').click();
    const offered = [
      ...el('outline-choices').querySelectorAll('button'),
    ].map(button => button.textContent);
    const proposals = el('measurement-overlay').querySelectorAll('.outline-proposal').length;
    const beforeReview = el('measurement-output').hidden;
    el('outline-choices').querySelector('button').click();
    const reviewFocus = document.activeElement.id;
    el('undo-point').click();
    const proposalsAfterUndo = el('measurement-overlay').querySelectorAll('.outline-proposal').length;
    el('redo-point').click();
    const outline = () => el('measurement-overlay').querySelector('polygon.measure-polygon-active').getAttribute('points');
    const initial = outline();
    const [x,y] = initial.split(' ')[0].split(',').map(Number);
    el('move-outline-vertex').click();
    pick(x+1,y);
    const changed = outline();
    el('undo-point').click();
    const restored = outline();
    el('redo-point').click();
    const redone = outline();
    el('undo-point').click();
    el('accept-outline').click();
    const pixelResult = [el('measurement-value').textContent,el('measurement-handoffs').hidden];
    el('reference-length').value = '10';
    el('set-scale').click();
    pick(20,60);
    pick(70,60);
    el('suggest-outline').click();
    el('mark-outline-subject').click();
    pick(50,18);
    el('accept-outline').click();
    const metric = el('measurement-value').textContent;
    const fits = document.documentElement.scrollWidth <= 390;
    el('measurement-handoffs').querySelector('button').click();
    return { initial, changed, restored, redone, pixelResult, metric, fits, offered, proposals, beforeReview, proposalsAfterUndo, reviewFocus,
      carry:JSON.parse(sessionStorage.getItem('auracalc.visual-measurement.v1')) };
  })()`);
  assert.deepEqual(result.offered, ['Outline 1 · middle centre','Outline 2 · middle right']);
  assert.equal(result.proposals,2);
  assert.equal(result.proposalsAfterUndo,2);
  assert.equal(result.beforeReview,true);
  assert.equal(result.reviewFocus,'outline-vertex');
  assert.notEqual(result.changed, result.initial);
  assert.equal(result.restored, result.initial);
  assert.equal(result.redone, result.changed);
  assert.deepEqual(result.pixelResult, ['800 px²', true]);
  assert.equal(result.metric, '32 cm²');
  assert.equal(result.fits, true);
  assert.match(result.carry.method, /reviewed outline.*known reference scale/);
  assert.ok(Math.abs(result.carry.value - 0.0032) < 1e-12);
});

browserCheck('measurements find relevant destinations and convert with the original unit', async ({visit, evaluate}) => {
  await visit('/measure/photo/', '#load-demo');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  const carried = await evaluate(`(() => {
    const el = id => document.getElementById(id);
    const pick = (x,y) => { el('point-x').value=x; el('point-y').value=y; el('place-coordinate').click(); };
    el('load-demo').click();
    el('measure-area').click();
    for (const [x,y] of [[25,30],[75,30],[75,70],[25,70]]) pick(x,y);
    el('finish-area').click();
    const target = el('measurement-handoffs');
    const first = target.querySelector('select').options[0].textContent;
    const search = target.querySelector('input');
    search.value = 'How many tiles do I need for my room?';
    search.dispatchEvent(new Event('input'));
    const matches = target.querySelector('select').options.length;
    search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    return { first,matches,transfer:JSON.parse(sessionStorage.getItem('auracalc.visual-measurement.v1')) };
  })()`);
  assert.match(carried.first,/Tile quantity estimate.*Floor area/);
  assert.equal(carried.matches,1);
  assert.equal(carried.transfer.calculatorId,'tile-quantity-estimate');
  assert.equal(carried.transfer.inputId,'floor-area');
  await waitFor(() => evaluate("location.pathname==='/calculators/tile-quantity-estimate/'"),'tile estimate handoff');
  await visit('/measure/photo/', '#load-demo');
  await evaluate("import('/measure/measure.mjs').then(()=>true)");
  const conversion = await evaluate(`(() => {
    const el = id => document.getElementById(id);
    el('load-demo').click();
    el('measure-length').click();
    for (const x of [25,75]) { el('point-x').value=x; el('point-y').value=40; el('place-coordinate').click(); }
    [...el('measurement-handoffs').querySelectorAll('button')].find(button => /Convert measurement/.test(button.textContent)).click();
    return JSON.parse(sessionStorage.getItem('auracalc.convert-output.v1'));
  })()`);
  assert.equal(conversion.value,1);
  assert.equal(conversion.unit,'m');
  await waitFor(() => evaluate("location.pathname==='/converters/' && !!document.querySelector('.converter-carried')"),'measurement conversion handoff');
});

browserCheck('desktop wheel momentum stays lazy and stops for reduced motion', async ({send, evaluate, visit, enter}) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 840, deviceScaleFactor: 1, mobile: false });
  await visit('/', '#auraCalculatorGrid .calc-card');
  assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry => entry.name.includes('converter-registry.mjs'))"), false);
  assert.equal(await evaluate("document.documentElement.classList.contains('lenis')"), false);
  await evaluate("window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }))");
  await waitFor(() => evaluate("document.documentElement.classList.contains('lenis')"), 'desktop wheel enhancement');
  const precisionGesture = await evaluate(`(() => {
    const wheel = deltaY => dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
    return [wheel(6.25), wheel(64), document.documentElement.classList.contains('lenis-smooth')];
  })()`);
  assert.deepEqual(precisionGesture, [true, true, false]);
  await delay(180);

  const result = await evaluate(`new Promise(resolve => {
    const start = scrollY;
    let intermediate = false;
    let ticks = 0;
    dispatchEvent(new WheelEvent('wheel', { deltaY: 220, cancelable: true }));
    requestAnimationFrame(function sample() {
      const delta = scrollY - start;
      intermediate ||= delta > 0 && delta < 215;
      if (delta >= 215 || ++ticks > 100) resolve({ delta, intermediate });
      else requestAnimationFrame(sample);
    });
  })`);
  assert.ok(result.intermediate && result.delta >= 215, JSON.stringify(result));
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await waitFor(() => evaluate("!document.documentElement.classList.contains('lenis')"), 'native reduced-motion scrolling');
  assert.equal(await evaluate("dispatchEvent(new WheelEvent('wheel', { deltaY: 220, cancelable: true }))"), true);
  await evaluate("document.querySelector('#mobile-menu-button').focus()");
  await enter();
  await waitFor(() => evaluate("document.activeElement.closest('#main-navigation')?.id === 'main-navigation'"), 'focus in reduced-motion menu');
  const escape = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
  await send('Input.dispatchKeyEvent', { ...escape, type: 'keyDown' });
  await send('Input.dispatchKeyEvent', { ...escape, type: 'keyUp' });
  assert.equal(await evaluate("document.activeElement.id"), 'mobile-menu-button');

});
