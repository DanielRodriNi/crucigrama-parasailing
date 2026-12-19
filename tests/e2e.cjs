// Pruebas end-to-end: node tests/e2e.cjs  (levanta su propio servidor estático)
// Usa el Playwright/Chromium preinstalado.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(ROOT, 'tests', 'shots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, () => resolve(srv));
  });
}

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failures++; };

async function closeIntro(page) {
  await page.waitForSelector('dialog[open]');
  await page.click('dialog[open] .btn-primary');
}

async function run(browser, base, name, ctxOpts, { shots = true } = {}) {
  console.log(`\n— ${name} —`);
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/?debug`);
  await closeIntro(page);
  await page.waitForFunction(() => window.__parasailing);
  const S = 'window.__parasailing.state';
  const isTouch = !!ctxOpts.hasTouch;
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-1-inicio.png`) });

  // Escribir una letra: teclado propio en táctil, teclado físico en escritorio
  const type = async L => {
    if (isTouch) await page.locator(`#kb .key[aria-label="${L}"]`).dispatchEvent('pointerdown');
    else await page.keyboard.press(L.toLowerCase());
  };
  const select = id => page.evaluate(id => { const s = window.__parasailing.state; s.active.wordId = null; }, id)
    .then(() => page.click(`.clue-item[data-word="${id}"]`).catch(async () => {
      // móvil: sin lista lateral → tocar la primera casilla de la palabra
      const k = await page.evaluate(id => window.__parasailing.state.wordById.get(id).cells[0], id);
      await page.locator(`.cell[data-key="${k}"]`).click();
    }));

  // Claves de casilla leídas del estado: el test no depende del layout
  const cellOf = (id, i) => page.evaluate(([id, i]) => window.__parasailing.state.wordById.get(id).cells[i], [id, i]);
  const focus = (id, i = null) => page.evaluate(([id, i]) => window.__parasailing.select(id, i), [id, i]);
  const letterAt = k => page.evaluate(k => window.__parasailing.state.cells.get(k).letter, k);
  const P0 = await cellOf('pokemon', 0);
  const P1 = await cellOf('pokemon', 1);

  // 1) Gravedad (POKEMON): la primera letra cae; atrapada se fija
  await focus('pokemon', 0);
  await type('P');
  const faller = page.locator('.faller');
  ok(await faller.count() === 1, 'POKEMON: la letra cae (.faller)');
  ok(await letterAt(P0) === '', 'POKEMON: la casilla sigue vacía mientras cae');
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-2-caida.png`) });
  await faller.dispatchEvent('pointerdown');
  await page.waitForTimeout(400);
  ok(await letterAt(P0) === 'P', 'POKEMON: al atraparla se fija');
  // Segunda letra: dejarla caer y reescribir
  await type('O');
  await page.waitForSelector('.faller', { state: 'detached', timeout: 4000 });
  ok(await page.evaluate(k => window.__parasailing.state.cells.get(k).fellOnce, P1) === true, 'POKEMON: sin atrapar → fellOnce');
  await type('O');
  ok(await letterAt(P1) === 'O', 'POKEMON: la segunda vez la letra se queda');

  // 2) Teclado traicionero (SOTAVENTO): una vocal provoca un salto no consecutivo
  await focus('sotavento', 1);
  await type('O');
  const idx = await page.evaluate(`${S}.active.index`);
  ok(await page.evaluate(`${S}.active.wordId`) === 'sotavento' && idx !== 2, `SOTAVENTO: tras la vocal el cursor salta (índice ${idx}, no 2)`);

  // 3) Pista inestable (ATTACKONTITAN)
  await focus('attack');
  const blur = await page.locator('#clue-body .clue-text').evaluate(e => getComputedStyle(e).filter);
  ok(blur.includes('blur'), `ATTACKONTITAN: pista desenfocada (${blur})`);
  if (isTouch) {
    const btn = page.locator('#clue-body .btn-stab');
    ok(await btn.count() === 1, 'ATTACKONTITAN: botón «Estabilizar» visible en táctil');
    await btn.dispatchEvent('pointerdown', { pointerId: 1 });
    await page.waitForTimeout(250);
    const f2 = await page.locator('#clue-body .clue-text').evaluate(e => getComputedStyle(e).filter);
    ok(f2 === 'none', 'ATTACKONTITAN: legible mientras se mantiene pulsado');
    await btn.dispatchEvent('pointerup', { pointerId: 1 });
    const f3 = await page.locator('#clue-body .clue-text').evaluate(e => getComputedStyle(e).filter);
    ok(f3.includes('blur'), 'ATTACKONTITAN: al soltar vuelve a desenfocarse');
  } else {
    await page.hover('#clue-body .clue-content');
    await page.waitForTimeout(250);
    const f2 = await page.locator('#clue-body .clue-text').evaluate(e => getComputedStyle(e).filter);
    ok(f2 === 'none', 'ATTACKONTITAN: legible con el ratón encima');
  }
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-3-inestable.png`) });

  // 4) Acertijo (JULIOCESAR): pista bajo llave, modal al entrar
  await page.mouse.move(0, 0);
  await focus('julio');
  await page.waitForSelector('dialog[open].riddle-modal');
  ok(true, 'JULIOCESAR: el acertijo se abre al entrar en la palabra');
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-4-acertijo.png`) });
  await page.click('dialog[open] button:has-text("El as")');
  ok(await page.locator('dialog[open] .riddle-feedback').textContent() !== '', 'JULIOCESAR: fallo muestra troleo');
  await page.waitForTimeout(3100);
  await page.click('dialog[open] button:has-text("Llegan a la vez")');
  await page.waitForTimeout(1600);
  ok((await page.locator('#clue-body .clue-text').textContent()).includes('Rubicón'), 'JULIOCESAR: pista desbloqueada');

  // 5) Viento: solo se mueven casillas no validadas
  await page.evaluate(() => window.__parasailing.solve('dominada'));
  await page.waitForTimeout(1200);
  const freeKey = await cellOf('celanova', 0);
  const lockedKey = await cellOf('dominada', 0);
  await page.evaluate(() => window.__parasailing.gust(true));
  await page.waitForTimeout(160);
  const moved = await page.evaluate(([a, b]) => {
    const s = window.__parasailing.state;
    const t = k => getComputedStyle(s.cells.get(k).el).transform;
    return { free: t(a), locked: t(b) };
  }, [freeKey, lockedKey]);
  ok(moved.free !== 'none' && moved.locked === 'none', `Viento: libre=${moved.free.slice(0, 22)}… fijada=${moved.locked}`);
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-5-viento.png`) });

  // 6) Pista extra con confirmación troll
  await page.waitForTimeout(900);
  await focus('celanova', 0);
  await page.click('#btn-hint');
  await page.waitForSelector('dialog[open].hint-modal');
  await page.click('dialog[open] .btn-primary');
  ok((await page.locator('#clue-body .clue-extra').textContent()).includes('boda'), 'Pista extra visible tras confirmar');

  // 7) Escribir una palabra real con el teclado y validarla (CELANOVA)
  for (const L of 'CELANOVA') await type(L);
  await page.waitForTimeout(300);
  ok(await page.evaluate(`${S}.wordById.get('celanova').validated`), 'CELANOVA tecleada y validada');
  ok(await page.evaluate(`${S}.goldenEarned.length`) >= 2, 'Letras doradas ganadas pasan a la bandeja');

  // 7b) Conejo (RAFFAELLA): al completarla se come las dos L y no se valida hasta reescribirlas
  const L6 = await cellOf('rafaela', 6);
  const L7 = await cellOf('rafaela', 7);
  await focus('rafaela', 0);
  const lockedR = await page.evaluate(() => { const s = window.__parasailing.state; return s.wordById.get('rafaela').cells.map(k => s.cells.get(k).locked); });
  for (const [i, L] of [...'RAFFAELLA'].entries()) if (!lockedR[i]) await type(L);
  await page.waitForSelector('.rabbit', { timeout: 4000 });
  ok(true, 'RAFFAELLA: aparece el conejo');
  await page.waitForSelector('.cell.carrot');
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-6b-conejo.png`) });
  await page.waitForSelector('.rabbit', { state: 'detached', timeout: 8000 });
  ok(await letterAt(L6) === '' && await letterAt(L7) === '', 'RAFFAELLA: el conejo se comió las dos L');
  ok(!(await page.evaluate(`${S}.wordById.get('rafaela').validated`)), 'RAFFAELLA: aún no validada');
  await type('L');
  await type('L');
  await page.waitForTimeout(300);
  ok(await page.evaluate(`${S}.wordById.get('rafaela').validated`), 'RAFFAELLA: validada al reescribir las L');

  // 8) Resolver todo → anagrama → final
  await page.evaluate(() => window.__parasailing.solveAll());
  await page.waitForSelector('dialog[open]', { timeout: 4000 });
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-6-completo.png`) });
  await page.click('dialog[open] .btn-primary');
  await page.waitForSelector('#screen-anagram:not([hidden])');
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-7-anagrama.png`) });
  // Un intento erróneo con taps
  const order = await page.$$eval('#anagram-pool .tile', ts => ts.map(t => t.textContent));
  for (let i = 0; i < order.length; i++) await page.locator('#anagram-pool .tile').first().click();
  ok((await page.locator('#anagram-msg').textContent()).length > 0, 'Anagrama erróneo → troleo');
  // Vaciar y resolver: primera letra por arrastre, resto por tecleo/tap
  for (let i = 0; i < 11; i++) await page.locator('#anagram-slots .tile').first().click();
  const target = 'PARASAILING';
  const tileP = page.locator('#anagram-pool .tile', { hasText: 'P' }).first();
  const slot0 = page.locator('#anagram-slots .slot').first();
  const a = await tileP.boundingBox();
  const b = await slot0.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  ok(await page.locator('#anagram-slots .slot').first().textContent() === 'P', 'Anagrama: arrastrar ficha a un hueco');
  for (const L of target.slice(1)) {
    if (isTouch) await page.locator('#anagram-pool .tile', { hasText: L }).first().click();
    else await page.keyboard.press(L.toLowerCase());
  }
  await page.waitForSelector('#screen-finale:not([hidden])', { timeout: 5000 });
  ok(true, 'Anagrama resuelto → pantalla final');
  await page.waitForTimeout(600);
  if (shots) await page.screenshot({ path: path.join(SHOTS, `${name}-8-final.png`) });

  // Persistencia
  await page.reload();
  await page.waitForSelector('#screen-finale:not([hidden])');
  ok(true, 'Tras recargar se conserva el progreso');

  ok(errors.length === 0, `Sin errores de consola${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch();
  try {
    await run(browser, base, 'iphone13', { ...devices['iPhone 13'] });
    await run(browser, base, 'pixel7', { ...devices['Pixel 7'] }, { shots: false });
    await run(browser, base, 'desktop', { viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(failures ? `\n${failures} fallo(s)` : '\nTodo OK');
  process.exit(failures ? 1 : 0);
})();
