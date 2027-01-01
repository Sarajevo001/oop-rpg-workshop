'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../src/public');
const stages = ['chapter0/demo',
  'chapter1/starter', 'chapter1/task1', 'chapter1/task2', 'chapter1/solution',
  'chapter2/starter', 'chapter2/task1', 'chapter2/task2-starter', 'chapter2/task2', 'chapter2/solution',
  'chapter3/starter', 'chapter3/task1-starter', 'chapter3/task1', 'chapter3/task2-starter', 'chapter3/task2', 'chapter3/solution',
  'chapter4/starter', 'chapter4/task1', 'chapter4/task2-starter', 'chapter4/task2', 'chapter4/solution'
];
const files = ['demo.html', 'demo.css', 'demo.js', 'demo.details'];
const representative = ['chapter0/demo', 'chapter2/task2-starter', 'chapter3/task1-starter', 'chapter3/task2-starter', 'chapter4/task2-starter', 'chapter4/solution'];
const failures = [];

function material(stage, file) {
  return path.join(root, 'examples', stage, file);
}

function startServer() {
  const server = http.createServer((req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const fiddle = pathname.match(/^\/fiddle\/(chapter\d\/[\w-]+)\/$/);
      if (fiddle) {
        assert.ok(stages.includes(fiddle[1]));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end('<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="demo.css"></head><body>' +
          fs.readFileSync(material(fiddle[1], 'demo.html'), 'utf8') +
          '<script src="demo.js"></script></body></html>');
        return;
      }
      pathname = pathname.replace(/^\/fiddle\//, '/examples/');
      let filename = path.resolve(root, '.' + pathname);
      assert.ok(filename === root || filename.startsWith(root + path.sep));
      if (fs.statSync(filename).isDirectory()) filename = path.join(filename, 'index.html');
      const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.details': 'text/plain; charset=utf-8' };
      res.setHeader('Content-Type', mime[path.extname(filename)] || 'application/octet-stream');
      res.end(fs.readFileSync(filename));
    } catch {
      res.statusCode = 404;
      res.end('Not found');
    }
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function run(label, fn) {
  try {
    await fn();
    console.log('PASS', label);
  } catch (error) {
    failures.push(label + ': ' + error.message);
    console.error('FAIL', label, error.message);
  }
}

async function game(browser, stage, url, checkRequests = true) {
  const page = await browser.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  try {
    await page.goto(url, { waitUntil: 'load' });
    const heading = fs.readFileSync(material(stage, 'demo.html'), 'utf8').match(/<h1>([^<]+)<\/h1>/)[1];
    assert.equal(await page.locator('h1').innerText(), heading, 'Japanese heading');
    assert.equal(await page.evaluate(() => document.characterSet), 'UTF-8', 'document encoding');
    assert.equal(await page.evaluate(() => document.compatMode), 'CSS1Compat', 'document rendering mode');
    assert.equal(await page.locator('link[rel="stylesheet"][href="demo.css"]').count(), 1, 'stylesheet element count');
    assert.equal(await page.locator('script[src="demo.js"]').count(), 1, 'script element count');
    if (checkRequests) {
      for (const file of ['demo.css', 'demo.js']) {
        assert.equal(requests.filter(item => item.endsWith('/' + file)).length, 1, file + ' request count');
      }
    }
    if (stage === 'chapter0/demo') {
      assert.match(await page.locator('#before').innerText(), /HP:30/);
      assert.match(await page.locator('#after').innerText(), /HP:22/);
    } else {
      const actors = page.locator('.character');
      assert.ok(await actors.count() >= 2, 'characters rendered');
      const initial = await actors.allTextContents();
      assert.ok(initial.some(text => text.includes('勇者')), 'hero rendered');
      if (await page.locator('#friend-target').count()) {
        assert.ok(await page.locator('#friend-target option').count() > 0, 'target options');
      }
      await page.locator('#next-turn').click();
      assert.equal(await page.locator('#log section').count(), 1, 'turn advances');
      assert.equal(await page.evaluate(() => typeof battle), 'undefined', 'no global current battle');
      assert.match(await page.locator('#log').innerText(), /ターン1/);
      await page.locator('#reset').click();
      assert.equal(await page.locator('#log section').count(), 0, 'turn reset');
      assert.deepEqual(await actors.allTextContents(), initial, 'initial character state restored');
    }
    assert.deepEqual(errors, [], 'uncaught JavaScript errors');
  } finally {
    await page.close();
  }
}

// A new character must fit the same presentation grid, without changing CSS.
async function checkBattleFoundation(browser, origin, viewport) {
  const page = await browser.newPage({ viewport });
  let common;
  try {
    for (const stage of stages.slice(1)) {
      await page.goto(origin + '/examples/' + stage + '/demo.html');
      const layout = await page.evaluate(() => {
        const container = document.getElementById('actors');
        const bounds = container.getBoundingClientRect();
        const style = getComputedStyle(container);
        const cards = Array.from(container.children);
        const cardWidths = cards.map(card => card.getBoundingClientRect().width);
        return {
          display: style.display,
          columns: style.gridTemplateColumns,
          count: cards.length,
          width: bounds.width,
          cardWidth: cardWidths[0],
          cardStyle: getComputedStyle(cards[0]).minHeight,
          buttonBackground: getComputedStyle(document.getElementById('next-turn')).backgroundColor,
          allCardsFit: cards.every((card, index) => {
            const rect = card.getBoundingClientRect();
            return card.tagName === 'ARTICLE' && card.className === 'character' &&
              rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
              Math.abs(cardWidths[index] - cardWidths[0]) <= 1;
          }),
          noPageOverflow: document.documentElement.scrollWidth <= window.innerWidth
        };
      });
      assert.equal(layout.display, 'grid', stage);
      assert.equal(layout.columns.split(' ').length, viewport.width === 1280 ? 5 : 2, stage);
      assert.ok(layout.count >= 2 && layout.count <= 5, stage);
      assert.ok(layout.allCardsFit && layout.noPageOverflow, stage);
      // Chromium apportions fractional pixels among occupied and empty grid tracks.
      // Compare rendered geometry within one CSS pixel, but enforce exact column
      // counts and visual styles. Also require every actual card to fit its grid.
      const { columns, width, cardWidth, count, allCardsFit, noPageOverflow, ...decoration } = layout;
      const columnWidths = columns.split(' ').map(value => parseFloat(value));
      if (common === undefined) {
        common = { width, cardWidth, columnWidths, decoration };
      } else {
        assert.deepEqual(decoration, common.decoration, stage + ': common decoration');
        assert.equal(columnWidths.length, common.columnWidths.length, stage + ': common column count');
        for (let index = 0; index < columnWidths.length; index++) {
          assert.ok(Math.abs(columnWidths[index] - common.columnWidths[index]) <= 1, stage + ': common column width');
        }
        assert.ok(Math.abs(width - common.width) <= 1, stage + ': common actor list width');
        assert.ok(Math.abs(cardWidth - common.cardWidth) <= 1, stage + ': common card width');
      }
      for (let turn = 0; turn < 15 && await page.locator('#next-turn').isEnabled(); turn++) {
        await page.locator('#next-turn').click();
      }
      assert.ok(await page.locator('#next-turn').isDisabled(), stage + ': battle completed');
      assert.match(await page.locator('#log').innerText(), /戦闘に勝利した！|戦闘に敗北した……。/, stage);
    }
  } finally {
    await page.close();
  }
}

async function downloads(browser, origin) {
  const context = await browser.newContext({ acceptDownloads: true });
  // Use a real origin-private file system instead of a native folder dialog.
  await context.addInitScript(() => {
    window.showDirectoryPicker = async () => navigator.storage.getDirectory();
  });
  const page = await context.newPage();
  const link = stage => origin + '/examples/download.html?stage=' + stage;
  const reset = () => page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    for await (const [name] of directory.entries()) await directory.removeEntry(name, { recursive: true });
  });
  const read = file => page.evaluate(async name => {
    const directory = await navigator.storage.getDirectory();
    return Array.from(new Uint8Array(await (await (await directory.getFileHandle(name)).getFile()).arrayBuffer()));
  }, file);
  const saved = async () => {
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('4ファイルの保存が完了しました。'));
  };
  try {
    for (const stage of stages) {
      await run('download bytes ' + stage, async () => {
        await page.goto(link(stage));
        await reset();
        assert.equal(await page.locator('#individual a').count(), 4);
        await page.locator('#download-all').click();
        await saved();
        for (const file of files) assert.deepEqual(Buffer.from(await read(file)), fs.readFileSync(material(stage, file)));
      });
    }
    const stage = 'chapter4/solution';
    await run('overwrite rejection preserves bytes', async () => {
      await page.goto(link(stage));
      await reset();
      await page.evaluate(async () => {
        const d = await navigator.storage.getDirectory();
        const w = await (await d.getFileHandle('demo.js', { create: true })).createWritable();
        await w.write('keep'); await w.close();
      });
      page.once('dialog', dialog => dialog.dismiss());
      await page.locator('#download-all').click();
      await page.waitForFunction(() => document.querySelector('#status').textContent === '保存を中止しました。');
      assert.equal(Buffer.from(await read('demo.js')).toString(), 'keep');
    });
    await run('overwrite acceptance saves exact bytes', async () => {
      page.once('dialog', dialog => dialog.accept());
      await page.locator('#download-all').click();
      await saved();
      for (const file of files) assert.deepEqual(Buffer.from(await read(file)), fs.readFileSync(material(stage, file)));
    });
    await run('picker cancellation', async () => {
      await page.goto(link(stage));
      await page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException('Cancelled', 'AbortError'); }; });
      await page.locator('#download-all').click();
      await page.waitForFunction(() => document.querySelector('#status').textContent === '処理を中止しました。');
      assert.equal(await page.locator('#download-all').isEnabled(), true);
    });
    await run('fetch failure leaves zero new files', async () => {
      await page.goto(link(stage));
      await reset();
      await page.route('**/examples/chapter4/solution/demo.css', route => route.fulfill({ status: 404, body: 'missing' }));
      try {
        await page.locator('#download-all').click();
        await page.waitForFunction(() => document.querySelector('#status').textContent.includes('保存完了: 0件'));
        const names = await page.evaluate(async () => {
          const d = await navigator.storage.getDirectory();
          const result = []; for await (const [name] of d.entries()) result.push(name); return result;
        });
        assert.deepEqual(names, []);
      } finally {
        await page.unroute('**/examples/chapter4/solution/demo.css');
      }
    });
    await run('invalid stage rejected', async () => {
      await page.goto(link('../archive'));
      assert.equal(await page.locator('#download-all').isDisabled(), true);
      assert.equal(await page.locator('#individual a').count(), 0);
    });
  } finally {
    await context.close();
  }
  const fallback = await browser.newContext({ acceptDownloads: true });
  await fallback.addInitScript(() => { window.showDirectoryPicker = undefined; });
  const individual = await fallback.newPage();
  try {
    await run('fallback individual downloads exact bytes', async () => {
      const stage = 'chapter3/task1-starter';
      await individual.goto(link(stage));
      for (const file of files) {
        const [download] = await Promise.all([individual.waitForEvent('download'), individual.getByRole('link', { name: file, exact: true }).click()]);
        assert.equal(download.suggestedFilename(), file);
        assert.deepEqual(fs.readFileSync(await download.path()), fs.readFileSync(material(stage, file)));
      }
    });
  } finally {
    await fallback.close();
  }
}

async function chapterStickers(browser, origin, viewport, chapter) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    // External history images are not part of this local presentation test.
    await page.route('**/*', route => {
      if (route.request().url().startsWith(origin + '/') === true) {
        return route.continue();
      }
      return route.abort();
    });
    await page.goto(origin + '/presentations/chapter' + chapter.number + '/index.html', { waitUntil: 'load' });
    await page.locator('#notes').check();
    const gameLinks = page.locator('a[href^="../../examples/"][href$="/demo.html"]');
    assert.equal(await gameLinks.count(), [0, 8, 8, 10, 8][chapter.number]);
    for (const link of await gameLinks.all()) {
      assert.equal(await link.getAttribute('target'), null, 'RPG links must navigate in the same tab');
    }
    const slides = page.locator('.slide');
    assert.equal(await slides.count(), chapter.slideCount);
    assert.equal(await page.locator('.try-sticker').count(), 2);
    assert.equal(await page.locator('.role-sticker').count(), 2);
    const expected = new Map([
      [chapter.tryPages[0], "LET'S TRY!!"],
      [chapter.tryPages[1], "LET'S TRY!!"],
      [chapter.rolePages[0], 'イラッとポイント'],
      [chapter.rolePages[1], '注目ポイント']
    ]);
    for (let index = 1; index <= chapter.slideCount; index++) {
      const current = page.locator('.slide:visible');
      assert.equal(await current.count(), 1);
      assert.equal(await page.locator('#count').innerText(), index + ' / ' + chapter.slideCount);
      if (index <= (chapter.number === 1 ? 2 : 1)) {
        assert.equal(await current.locator('.source-links a, .exercise-start a').count(), 0);
        if (chapter.number === 3) {
          assert.ok((await current.innerText()).includes('リファクタリング'));
        }
      }
      if (chapter.tryPages.includes(index)) {
        let stage = 'task2-starter';
        if (index === chapter.tryPages[0]) {
          stage = 'starter';
          if (chapter.number === 3) {
            stage = 'task1-starter';
          }
        } else if (chapter.number === 1) {
          stage = 'task1';
        }
        const start = current.locator('.exercise-start a').first();
        assert.equal(await start.innerText(), '改修スタート用コードを開く ↗');
        assert.equal(await start.getAttribute('href'), '../../examples/chapter' + chapter.number + '/' + stage + '/demo.html');
      }
      const stickers = current.locator('.try-sticker, .role-sticker');
      if (expected.has(index) === true) {
        assert.equal(await stickers.count(), 1);
        assert.equal(await stickers.innerText(), expected.get(index));
        const style = await stickers.evaluate(element => ({
          background: getComputedStyle(element).backgroundColor,
          border: getComputedStyle(element).borderTopWidth,
          transform: getComputedStyle(element).transform,
          followsHeading: element.previousElementSibling?.tagName === 'H1'
        }));
        const expectedColor = chapter.rolePages[0] === index ? 'rgb(255, 128, 100)' :
          chapter.rolePages[1] === index ? 'rgb(130, 227, 232)' : 'rgb(255, 203, 86)';
        assert.equal(style.background, expectedColor);
        assert.equal(style.border, '3px');
        assert.notEqual(style.transform, 'none');
        assert.equal(style.followsHeading, true);
        const bounds = await stickers.boundingBox();
        const slideBounds = await current.boundingBox();
        assert.notEqual(bounds, null);
        assert.notEqual(slideBounds, null);
        assert.ok(bounds.x >= slideBounds.x && bounds.x + bounds.width <= slideBounds.x + slideBounds.width, 'sticker horizontal bounds');
        assert.ok(bounds.y >= slideBounds.y && bounds.y + bounds.height <= slideBounds.y + slideBounds.height, 'sticker vertical bounds');
        if (chapter.number === 3 && index === chapter.tryPages[0]) {
          const primary = current.locator('.exercise-start a');
          const reference = current.locator('.source-links a');
          const stage = 'chapter3/task1-starter';
          const github = 'https://github.com/Sarajevo001/oop-rpg-workshop/blob/main/src/public/examples/';
          const expectedLinks = [
            '../../examples/' + stage + '/demo.html',
            'https://jsfiddle.net/gh/get/library/pure/Sarajevo001/oop-rpg-workshop/tree/main/src/public/examples/' + stage + '/',
            '../../examples/download.html?stage=' + stage,
            github + stage + '/demo.html',
            github + stage + '/demo.js'
          ];
          assert.equal(await primary.count(), 3);
          assert.equal(await reference.count(), 2);
          assert.deepEqual(await current.locator('.exercise-start a, .source-links a').evaluateAll(links =>
            links.map(link => link.getAttribute('href'))), expectedLinks);
          assert.equal(await current.locator('.source-links-label').innerText(), 'コードを読む（参照用）');
          assert.deepEqual(await primary.allTextContents(), ['改修スタート用コードを開く ↗', 'JSFiddleで編集 ↗', '4ファイルをダウンロード ↗']);
          for (const link of await current.locator('.exercise-start a, .source-links a').all()) {
            await link.scrollIntoViewIfNeeded();
            await link.click({ trial: true });
          }
          const size = await current.evaluate(element => ({
            width: element.clientWidth,
            scrollWidth: element.scrollWidth,
            height: element.clientHeight,
            scrollHeight: element.scrollHeight
          }));
          assert.ok(size.scrollWidth <= size.width + 1, 'exercise link horizontal overflow');
          console.log('PASS chapter3 exercise links', viewport.width, viewport.height, JSON.stringify(size));
        }
        if (chapter.rolePages.includes(index) === true) {
          const heading = chapter.headings[chapter.rolePages.indexOf(index)];
          assert.equal(await current.locator('h1').innerText(), heading);
          if (index === chapter.rolePages[1]) {
            const panel = current.locator('.improvement-panel');
            assert.equal(await panel.count(), 1);
            assert.equal(await panel.getAttribute('data-chapter'), String(chapter.number));
            const expected = [
              ['2か所', '1か所', '名前と色は作るときに指定し、攻撃力は同じSlimeクラスに書く。これなら攻撃力を5から7に変える箇所は1か所！'],
              ['種類・個体を判定', '所属だけで判定', '各キャラクターに所属（team）を持たせる。敵と味方の2勢力なら、種類が増えても所属が異なるかを調べるだけ！'],
              ['戦闘中に条件分岐', '操作関数を差し替え', '戦闘処理は各キャラクターのtargetSelectorを呼ぶだけ。同じ約束で標的を選べるなら、操作方法を変えても戦闘処理を直さなくていい！'],
              ['個体と記憶を配列で管理', '各部品が自分の記憶を持つ', '各敵スライムは自分に渡された部品を使う。誰の記憶か配列から探さなくて済む！']
            ][chapter.number - 1];
            assert.deepEqual(await panel.locator('.improvement-compare strong').allTextContents(), expected.slice(0, 2));
            assert.equal(await panel.locator('.improvement-message').innerText(), expected[2]);
            const svg = panel.locator('svg[role="img"]');
            assert.equal(await svg.count(), 1);
            await svg.scrollIntoViewIfNeeded();
            const figure = await svg.evaluate(element => {
              const view = element.viewBox.baseVal;
              const bounds = element.getBBox();
              const rect = element.getBoundingClientRect();
              const slide = element.closest('.slide').getBoundingClientRect();
              return { contentFits: bounds.x >= -1 && bounds.y >= -1 &&
                bounds.x + bounds.width <= view.width + 1 && bounds.y + bounds.height <= view.height + 1,
                visible: rect.width > 0 && rect.height > 0,
                widthFits: rect.left >= slide.left && rect.right <= slide.right };
            });
            assert.deepEqual(figure, { contentFits: true, visible: true, widthFits: true });
            if (chapter.number > 1) {
              const retained = ['','', 'actor.team !== target.team', '所属（team）やプレイヤー共通の標的の記録は変えない', 'new TrackingTargetSelector()'][chapter.number];
              const panelText = await panel.innerText();
              assert.ok(panelText.includes(retained));
              if (chapter.number === 2) {
                assert.ok(panelText.includes('actor.team !== target.team'));
                assert.ok(!panelText.includes("getLivingCharacters"));
              }
            }
            const codes = panel.locator('[data-code-source]');
            // Chapter 2 now shows only the team-based permission improvement.
            assert.equal(await codes.count(), chapter.number === 2 ? 1 : 2);
            for (const code of await codes.all()) {
              await code.scrollIntoViewIfNeeded();
              assert.equal(await code.isVisible(), true);
              assert.equal(await code.evaluate(element => {
                element.scrollLeft = element.scrollWidth;
                const reached = element.scrollLeft >= element.scrollWidth - element.clientWidth - 1;
                element.scrollLeft = 0;
                return reached;
              }), true);
            }
            await panel.locator('.improvement-message').scrollIntoViewIfNeeded();
            assert.equal(await panel.locator('.improvement-message').isVisible(), true);
            console.log('PASS improvement visual chapter' + chapter.number, viewport.width, viewport.height);
          }
          const links = current.locator('.source-links a');
          assert.equal(await links.count(), 5);
          for (const link of await links.all()) {
            await link.scrollIntoViewIfNeeded();
            await link.click({ trial: true });
          }
          assert.equal(await current.locator('.speaker').isVisible(), true);
          await page.locator('#notes').click();
          assert.equal(await current.locator('.speaker').isVisible(), false);
          await page.locator('#notes').click();
          assert.equal(await current.locator('.speaker').isVisible(), true);
          await stickers.scrollIntoViewIfNeeded();
          const dimensions = await current.evaluate(element => ({
            width: element.clientWidth,
            scrollWidth: element.scrollWidth,
            height: element.clientHeight,
            scrollHeight: element.scrollHeight
          }));
          assert.ok(dimensions.scrollWidth <= dimensions.width + 1, 'slide horizontal overflow');
          console.log('LAYOUT chapter' + chapter.number, viewport.width, viewport.height, index, JSON.stringify(dimensions));
        }
      } else {
        assert.equal(await stickers.count(), 0);
      }
      if (index < chapter.slideCount) {
        await page.locator('#next').click();
      }
    }
    assert.equal(await page.locator('#next').isDisabled(), true);
    await page.locator('#prev').click();
    assert.equal(await page.locator('#count').innerText(), (chapter.slideCount - 1) + ' / ' + chapter.slideCount);
    assert.deepEqual(errors, [], 'uncaught presentation JavaScript errors');
  } finally {
    await page.close();
  }
}

async function snapshotGame(page) {
  return page.evaluate(() => ({
    text: document.body.innerText,
    characterCards: Array.from(document.querySelectorAll('.character')).map(card => card.outerHTML),
    controls: Array.from(document.querySelectorAll('input, select, button')).map(element => ({
      id: element.id,
      value: element.value,
      checked: element.checked,
      disabled: element.disabled,
      options: Array.from(element.options || []).map(option => ({
        value: option.value,
        text: option.textContent
      }))
    }))
  }));
}

async function compareGameBehavior(browser, origin, stage, baseline) {
  const original = execFileSync('git', ['show', baseline + ':src/public/examples/' + stage + '/demo.js'], {
    cwd: path.resolve(root, '../..'),
    encoding: 'utf8'
  });
  const pages = [await browser.newPage(), await browser.newPage()];
  const errors = [];
  try {
    for (const page of pages) {
      page.on('pageerror', error => errors.push(error.message));
    }
    await pages[0].route('**/demo.js', route => route.fulfill({
      contentType: 'text/javascript; charset=utf-8',
      body: original
    }));
    const url = origin + '/examples/' + stage + '/demo.html';
    for (const page of pages) {
      await page.goto(url, { waitUntil: 'load' });
    }
    const compare = async label => {
      assert.deepEqual(await snapshotGame(pages[1]), await snapshotGame(pages[0]), stage + ' ' + label);
    };
    await compare('initial');
    if (stage !== 'chapter0/demo') {
      for (let turn = 1; turn <= 15; turn++) {
        if (await pages[0].locator('#next-turn').isDisabled()) {
          break;
        }
        for (const page of pages) {
          const select = page.locator('#friend-target');
          if (await select.count() && await select.isEnabled()) {
            const values = await select.locator('option').evaluateAll(options => options.map(option => option.value));
            if (values.length > 0) {
              await select.selectOption(values[values.length - 1]);
            }
          }
          const auto = page.locator('#auto-friend');
          if (await auto.count() && await auto.isVisible() && await auto.isEnabled()) {
            await auto.setChecked(turn % 2 === 0);
          }
        }
        await compare('input ' + turn);
        for (const page of pages) {
          await page.locator('#next-turn').click();
        }
        await compare('turn ' + turn);
      }
      assert.equal(await pages[0].locator('#next-turn').isDisabled(), true, stage + ' baseline did not finish in 15 turns');
      for (const page of pages) {
        await page.locator('#reset').click();
      }
      await compare('reset');
    }
    assert.deepEqual(errors, [], 'baseline/current uncaught JavaScript errors');
  } finally {
    for (const page of pages) {
      await page.close();
    }
  }
}

async function checkControlBranches(browser, origin, stage) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    for (const automatic of [false, true]) {
      await page.goto(origin + '/examples/' + stage + '/demo.html');
      await page.locator('#friend-target').selectOption({ label: '敵スライムA' });
      await page.locator('#next-turn').click();
      await page.locator('#auto-friend').setChecked(automatic);
      await page.locator('#next-turn').click();
      const log = await page.locator('#log section').first().innerText();
      assert.match(log, /勇者の攻撃！ 敵スライムAに8ダメージ/);
      if (automatic === true) {
        assert.match(log, /仲間スライムの攻撃！ 敵スライムBに7ダメージ/);
        assert.match(log, /魔法使いの魔法！ 敵スライムAに6ダメージ/);
      } else {
        assert.match(log, /仲間スライムの攻撃！ 敵スライムAに7ダメージ/);
        assert.match(log, /魔法使いの魔法！ 敵スライムBに6ダメージ/);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

// 完成形の個体別記憶と操作切替を実ブラウザで検証する。
async function checkFinalDesign(browser, origin) {
  const page = await browser.newPage();
  const errors = [];
  const reported = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') {
      reported.push(message.text());
    }
  });
  const next = page.locator('#next-turn');
  const reset = page.locator('#reset');
  const select = page.locator('#friend-target');
  const auto = page.locator('#auto-friend');
  const log = page.locator('#log');
  const hp = async () => page.locator('.character p').allTextContents();
  const initial = ['HP: 40', 'HP: 30', 'HP: 35', 'HP: 30', 'HP: 30'];
  try {
    for (const automatic of [false, true]) {
      await page.goto(origin + '/examples/chapter4/solution/demo.html');
      assert.deepEqual(await hp(), initial);
      assert.equal(await auto.isChecked(), false);
      await select.selectOption({ label: '敵スライムA' });
      await next.click();
      assert.deepEqual(await hp(), ['HP: 33', 'HP: 30', 'HP: 28', 'HP: 9', 'HP: 30']);
      const first = await log.locator('section').first().innerText();
      assert.match(first, /敵スライムAの攻撃！ 勇者に7ダメージ/);
      assert.match(first, /敵スライムBの攻撃！ 魔法使いに7ダメージ/);
      await auto.setChecked(automatic);
      await next.click();
      const second = await log.locator('section').first().innerText();
      assert.match(second, /勇者の攻撃！ 敵スライムAに8ダメージ/);
      if (automatic === true) {
        assert.match(second, /仲間スライムの攻撃！ 敵スライムBに7ダメージ/);
        assert.match(second, /魔法使いの魔法！ 敵スライムAに6ダメージ/);
        assert.deepEqual(await hp(), ['HP: 33', 'HP: 30', 'HP: 21', 'HP: 0', 'HP: 23']);
      } else {
        assert.match(second, /仲間スライムの攻撃！ 敵スライムAに7ダメージ/);
        assert.match(second, /魔法使いの魔法！ 敵スライムBに6ダメージ/);
        assert.deepEqual(await hp(), ['HP: 33', 'HP: 30', 'HP: 21', 'HP: 0', 'HP: 24']);
      }
      assert.match(second, /敵スライムBの攻撃！ 魔法使いに7ダメージ/);
      assert.deepEqual(await select.locator('option').allTextContents(), ['敵スライムB']);
      assert.equal(await select.locator('option:checked').innerText(), '敵スライムB');
      for (let turn = 2; turn < 12 && await next.isEnabled() === true; turn++) {
        await next.click();
      }
      assert.equal(await next.isDisabled(), true, 'normal battle ends');
      assert.match(await log.innerText(), /戦闘に勝利した！|戦闘に敗北した……。/);
      const endHp = await hp();
      const endLog = await log.innerText();
      // DOM click on a disabled button is a no-op.
      await next.evaluate(button => button.click());
      assert.deepEqual(await hp(), endHp);
      assert.equal(await log.innerText(), endLog);
      await reset.click();
      assert.deepEqual(await hp(), initial);
      assert.equal(await auto.isChecked(), false);
      assert.equal(await select.locator('option:checked').innerText(), '敵スライムA');
      assert.equal(await log.locator('section').count(), 0);
      assert.equal(await next.isEnabled(), true);
      await next.click();
      assert.deepEqual(await hp(), ['HP: 33', 'HP: 30', 'HP: 28', 'HP: 9', 'HP: 30']);
    }
    // 不正な選択値はUIの通常操作では発生しない。異常検出だけを検証する。
    await reset.click();
    await select.evaluate(element => {
      const invalid = document.createElement('option');
      invalid.value = '9999';
      element.appendChild(invalid);
      element.value = '9999';
    });
    await next.click();
    assert.deepEqual(await hp(), initial);
    assert.equal(await next.isDisabled(), true);
    assert.match(await log.innerText(), /戦闘を中断しました/);
    assert.equal(reported.filter(message => message.includes('不正な攻撃対象')).length, 1);
    await reset.click();
    assert.equal(await next.isEnabled(), true);
    assert.deepEqual(await hp(), initial);
    assert.deepEqual(errors, [], 'uncaught JavaScript errors');
  } finally {
    await page.close();
  }
}

async function checkStarterSelection(browser, origin) {
  const page = await browser.newPage();
  try {
    await page.goto(origin + '/examples/chapter3/task1-starter/demo.html');
    const result = await page.evaluate(() => {
      const battle = new Battle();
      const selection = new PlayerSelection();
      const targets = battle.getTargets(battle.getLivingAllies()[0]);
      const select = document.getElementById('friend-target');
      select.value = String(battle.characters.indexOf(targets[0]));
      selection.select(readSelectedTarget(battle));
      const valid = selection.choose(targets) === targets[0];
      select.value = '';
      selection.select(readSelectedTarget(battle));
      let emptyRejected = false;
      try {
        selection.choose(targets);
      } catch (error) {
        emptyRejected = error.message.includes('選択');
      }
      const option = document.createElement('option');
      option.value = '9999';
      select.appendChild(option);
      select.value = '9999';
      selection.select(readSelectedTarget(battle));
      let invalidRejected = false;
      try {
        validateTarget(targets, selection.choose(targets));
      } catch (error) {
        invalidRejected = error.message.includes('不正');
      }
      let cpuEmptyRejected = false;
      try {
        chooseCpuTarget([]);
      } catch (error) {
        cpuEmptyRejected = error.message.includes('攻撃できる相手');
      }
      return [valid, emptyRejected, invalidRejected, cpuEmptyRejected];
    });
    assert.deepEqual(result, [true, true, true, true]);
    assert.equal(await page.locator('#auto-friend').count(), 1);
    await page.locator('#friend-target').selectOption({ label: '敵スライムB' });
    await page.locator('#next-turn').click();
    assert.match(await page.locator('#log section').first().innerText(), /勇者の攻撃！ 敵スライムA/);
  } finally {
    await page.close();
  }
}

async function checkPreparedStages(browser, origin) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = stage => page.goto(origin + '/examples/' + stage + '/demo.html');
  const next = page.locator('#next-turn');
  const latest = page.locator('#log section').first();
  try {
    await open('chapter2/task2-starter');
    assert.ok((await page.locator('#attack-check').innerText()).includes('敵スライム → 魔法使い：不可'));
    let chapter2Snapshots;
    for (const stage of ['chapter2/task2', 'chapter2/solution', 'chapter3/starter']) {
      await open(stage);
      const rules = await page.locator('#attack-check li').allTextContents();
      assert.equal(rules.length, 8);
      assert.ok(rules.includes('敵スライム → 魔法使い：可'));
      assert.ok(rules.includes('敵スライム → 仲間スライム：可'));
      assert.ok(rules.includes('仲間スライム → 敵スライム：可'));
      assert.ok(rules.includes('仲間スライム → 勇者：不可'));
      const snapshots = [];
      for (let turn = 0; turn < 5; turn++) {
        snapshots.push({
          rules: await page.locator('#attack-check li').allTextContents(),
          characters: await page.locator('.character').allTextContents(),
          log: await page.locator('#log').innerText(),
          finished: await next.isDisabled()
        });
        if (snapshots.at(-1).finished === true) break;
        await next.click();
      }
      assert.equal(snapshots.at(-1).finished, true);
      if (chapter2Snapshots === undefined) {
        chapter2Snapshots = snapshots;
      } else {
        assert.deepEqual(snapshots, chapter2Snapshots, stage + ' unchanged battle');
      }
      await page.locator('#reset').click();
      assert.deepEqual(await page.locator('.character').allTextContents(), snapshots[0].characters);

    }
    await open('chapter3/task1');
    assert.equal(await page.locator('#auto-friend').count(), 1);
    await page.locator('#auto-friend').setChecked(true);
    await page.locator('#friend-target').selectOption({ label: '敵スライムB' });
    await next.click();
    assert.match(await latest.innerText(), /勇者の攻撃！ 敵スライムB/);
    assert.match(await latest.innerText(), /仲間スライムの攻撃！ 敵スライムB/);
    assert.match(await latest.innerText(), /魔法使いの魔法！ 敵スライムB/);
    await open('chapter3/task2-starter');
    await next.click();
    await page.locator('#auto-friend').setChecked(true);
    await next.click();
    assert.match(await latest.innerText(), /仲間スライムの攻撃！ 敵スライムA/);
    for (const stage of ['chapter4/starter', 'chapter4/task1']) {
      await open(stage);
      await page.locator('#friend-target').selectOption({ label: '敵スライムB' });
      await next.click();
      await next.click();
      await next.click();
      if (stage === 'chapter4/starter') {
        assert.match(await latest.innerText(), /敵スライムAの攻撃！ 仲間スライム/);
      } else {
        assert.match(await latest.innerText(), /敵スライムAの攻撃！ 勇者/);
      }
    }
    await open('chapter4/task2-starter');
    await next.click();
    assert.match(await latest.innerText(), /敵スライムAの攻撃！ 勇者/);
    assert.match(await latest.innerText(), /敵スライムBの攻撃！ 魔法使い/);
    for (const stage of ['chapter4/task2', 'chapter4/solution']) {
      await open(stage);
      await next.click();
      assert.match(await latest.innerText(), /敵スライムBの攻撃！ 魔法使い/);
      await next.click();
      assert.match(await latest.innerText(), /敵スライムBの攻撃！ 魔法使い/);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

// The actual instructor-only page must run the fixed scenario on reference
// implementations without changing the normal game or asking for learner code.
async function checkInstructorReselection(browser, origin, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin + '/examples/chapter4/reselection-demo.html');
    for (const [stageName, targetB] of [['task1', '仲間スライム'], ['task2', '魔法使い'], ['solution', '魔法使い']]) {
      await page.locator('#stage').selectOption(stageName);
      await page.locator('#load').click();
      await page.waitForFunction(() => document.getElementById('status').textContent.includes('準備しました'));
      const frame = page.frameLocator('#battle-demo');
      await frame.locator('#reset').click();
      await frame.locator('#friend-target').selectOption({ label: '敵スライムA' });
      await frame.locator('#next-turn').click();
      await frame.locator('#friend-target').selectOption({ label: '敵スライムB' });
      await frame.locator('#next-turn').click();
      const log = await frame.locator('#log section').first().innerText();
      assert.match(log, /ターン2/);
      assert.match(log, /敵スライムAの攻撃！ 仲間スライム/);
      assert.match(log, new RegExp('敵スライムBの攻撃！ ' + targetB));
      assert.equal(await frame.locator('#next-turn').isEnabled(), true);
      await frame.locator('#reset').click();
      assert.deepEqual(await frame.locator('.character p').allTextContents(), ['HP: 40', 'HP: 30', 'HP: 35', 'HP: 30', 'HP: 30']);
      assert.equal(await page.locator('#battle-demo').getAttribute('sandbox'), 'allow-scripts');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkExcerptLayout(browser, origin, deck, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => {
      if (route.request().url().startsWith(origin + '/') === true) {
        return route.continue();
      }
      return route.abort();
    });
    await page.goto(origin + '/presentations/' + deck + '/index.html');
    const notesCheckbox = page.locator('#notes');
    const scriptCheckbox = page.locator('#instructor-script');
    const count = await page.locator('.slide').count();
    assert.equal(await notesCheckbox.isChecked(), false);
    assert.equal(await scriptCheckbox.isChecked(), false);
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), false);
    assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), false);
    await notesCheckbox.check();
    await scriptCheckbox.check();
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), true);
    assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), true);
    await page.locator('#next').click();
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), true);
    await notesCheckbox.uncheck();
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), false);
    await page.locator('#prev').click();
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), false);
    await page.reload();
    assert.equal(await notesCheckbox.isChecked(), false);
    assert.equal(await scriptCheckbox.isChecked(), true);
    await notesCheckbox.check();
    await page.reload();
    assert.equal(await notesCheckbox.isChecked(), true);
    assert.equal(await scriptCheckbox.isChecked(), true);
    assert.equal(await page.locator('.slide:visible .speaker').isVisible(), true);
    assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), true);
    let checkedAppendices = 0;
    let scrollableAppendices = 0;
    for (let index = 1; index <= count; index++) {
      const current = page.locator('.slide:visible');
      assert.equal(await current.count(), 1);
      assert.equal(await page.locator('#count').innerText(), index + ' / ' + count);
      if ((deck === 'chapter0' && index === 2) || (deck === 'summary' && index <= 8)) {
        const expected = deck === 'chapter0' ? 'question' :
          ['recap', 'history', 'mapping', 'callback', 'climax', 'strategy-detail', 'di-detail', 'wisdom'][index - 1];
        assert.equal(count, deck === 'chapter0' ? 8 : 11);
        assert.equal(await current.getAttribute('data-reveal-beat'), expected);
        const items = current.locator('h1, .reveal-question p, .reveal-tile, .reveal-history-card, .reveal-punch, .reveal-answer, .feature, .description');
        for (const item of await items.all()) {
          assert.ok(await item.isVisible());
          await item.scrollIntoViewIfNeeded();
          const box = await item.boundingBox();
          const slideBox = await current.boundingBox();
          assert.notEqual(box, null);
          assert.ok(box.width > 0 && box.height > 0);
          assert.ok(box.x >= slideBox.x - 1 && box.x + box.width <= slideBox.x + slideBox.width + 1);
        }
        if (expected === 'question' || expected === 'callback') {
          assert.equal(await current.locator('.reveal-question h1').innerText(), '依存性の注入');
          assert.equal(await current.locator('.reveal-question p').innerText(), 'この言葉、聞いたことありますか？\n意味、分かりますか？');
        }
        if (expected === 'history') {
          assert.equal(await current.locator('.reveal-history-card').count(), 5);
        }
        if (expected === 'recap' || expected === 'mapping') {
          assert.equal(await current.locator('.reveal-tile').count(), 4);
        }
        if (expected === 'di-detail') {
          assert.ok((await current.locator('.description').last().innerText()).includes('クロージャ'));
        }
        if (expected === 'wisdom') {
          assert.equal(await current.locator('h1').innerText(), 'オブジェクト指向は、魔法ではない');
          assert.ok((await current.locator('.feature').innerText()).includes('知恵の蓄積。'));
          assert.ok((await current.locator('.description').innerText()).includes('銀の弾丸ではない。'));
        }
        const size = await current.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth }));
        assert.ok(size.scroll <= size.client + 1, 'reveal slide horizontal overflow');
        console.log('REVEAL_LAYOUT', deck, viewport.width, viewport.height, expected);
      }
      if (deck === 'summary' && index === 9) {
        assert.equal(count, 11);
        const illustration = current.locator('img.illustrated-tools-image');
        assert.equal(await illustration.count(), 1);
        assert.ok(await illustration.isVisible());
        await illustration.evaluate(image => image.decode());
        const dimensions = await illustration.evaluate(image => ({
          width: image.naturalWidth, height: image.naturalHeight
        }));
        assert.deepEqual(dimensions, { width: 1672, height: 941 });
        assert.ok((await illustration.getAttribute('alt')).includes('過剰設計'));
        const box = await illustration.boundingBox();
        const slideBox = await current.boundingBox();
        assert.ok(box && slideBox && box.width > 0 && box.height > 0);
        assert.ok(box.x >= slideBox.x - 1 && box.x + box.width <= slideBox.x + slideBox.width + 1);
        assert.ok(box.y >= slideBox.y - 1 && box.y + box.height <= slideBox.y + slideBox.height + 1);
        assert.ok(Math.abs(box.width / box.height - 1672 / 941) < 0.03);
        console.log('OVERENGINEERING_IMAGE_LAYOUT', viewport.width, viewport.height);
      }
      if (deck === 'chapter0' && index === 4) {
        const links = current.locator('.source-links a');
        assert.deepEqual(await links.allTextContents(), ["対応するRPGを開く ↗","JSFiddleで編集 ↗","4ファイルをダウンロード ↗","HTMLコードを見る ↗","JavaScriptコードを見る ↗"]);
        assert.deepEqual(await links.evaluateAll(elements => elements.map(element => element.getAttribute('href'))), ["../../examples/chapter0/demo/demo.html","https://jsfiddle.net/gh/get/library/pure/Sarajevo001/oop-rpg-workshop/tree/main/src/public/examples/chapter0/demo/","../../examples/download.html?stage=chapter0/demo","https://github.com/Sarajevo001/oop-rpg-workshop/blob/main/src/public/examples/chapter0/demo/demo.html","https://github.com/Sarajevo001/oop-rpg-workshop/blob/main/src/public/examples/chapter0/demo/demo.js"]);
        assert.equal(await links.first().getAttribute('target'), null);
        for (const link of await links.all()) {
          assert.ok(await link.isVisible());
          const box = await link.boundingBox();
          const slideBox = await current.boundingBox();
          assert.ok(box.x >= slideBox.x && box.x + box.width <= slideBox.x + slideBox.width);
        }
        const response = await page.request.get(origin + '/examples/chapter0/demo/demo.html');
        assert.equal(response.status(), 200);
      }
      const learning = current.locator('.learning-grid, .learning-panel, .learning-table, .learning-steps');
      if (await learning.count() > 0) {
        const learningLayout = await current.evaluate(slide => {
          const slideBox = slide.getBoundingClientRect();
          const panels = Array.from(slide.querySelectorAll('.learning-grid, .learning-panel, .learning-table, .learning-steps'));
          const fits = panels.every(panel => {
            const box = panel.getBoundingClientRect();
            return box.width > 0 && box.height > 0 &&
              box.left >= slideBox.left - 1 && box.right <= slideBox.right + 1 &&
              panel.scrollWidth <= panel.clientWidth + 1;
          });
          const reachable = panels.every(panel => {
            const bottom = panel.getBoundingClientRect().bottom - slideBox.top + slide.scrollTop;
            return bottom <= slide.scrollHeight + 1;
          });
          return { fits, reachable, slideFits: slide.scrollWidth <= slide.clientWidth + 1 };
        });
        assert.deepEqual(learningLayout, { fits: true, reachable: true, slideFits: true },
          deck + ' slide ' + index + ' learning content layout');
        console.log('LEARNING_LAYOUT', deck, viewport.width, viewport.height, index);
      }
      const linkOrder = await current.evaluate(slide => {
        const groups = Array.from(slide.querySelectorAll('.exercise-start, .source-links'));
        if (groups.length === 0) {
          return { valid: true, ranks: [] };
        }
        const content = Array.from(slide.children).filter(element =>
          element.matches('.feature, .description, .detail, .talk-prompt, .improvement-panel, .reference-code, .reference-comparison, .learning-grid, .learning-table, .learning-steps'));
        const valid = content.every(element => groups.every(group =>
          (element.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0));
        const ranks = groups.flatMap(group => Array.from(group.querySelectorAll('a'), link => {
          const href = link.getAttribute('href');
          if (href.startsWith('https://jsfiddle.net/')) {
            return 2;
          }
          if (href.includes('download.html?stage=')) {
            return 3;
          }
          if (href.startsWith('https://github.com/')) {
            if (href.endsWith('/demo.html')) {
              return 4;
            }
            if (href.endsWith('/demo.js')) {
              return 5;
            }
          }
          if (href.endsWith('/demo.html')) {
            return 1;
          }
          return 0;
        }));
        return { valid, ranks };
      });
      assert.equal(linkOrder.valid, true, deck + ' slide ' + index + ' links before content');
      if (linkOrder.ranks.length > 0) {
        const expectedRanks = await current.locator('.reference-comparison').count() > 0
          ? [1, 2, 3, 4, 5, 5]
          : Array.from({ length: linkOrder.ranks.length }, (_, i) => i + 1);
        assert.deepEqual(linkOrder.ranks, expectedRanks, deck + ' slide ' + index + ' link priority');
      }
      const blocks = current.locator('.feature.code, .reference-code pre code');
      for (const block of await blocks.all()) {
        assert.ok(await block.locator('.code-line').count() > 0);
        assert.equal(await block.evaluate(element => element.textContent === Array.from(element.querySelectorAll('.code-line'), row => row.textContent).join('\n')), true);
        const layout = await block.evaluate(element => {
          const container = element.closest('pre') || element;
          const style = getComputedStyle(container);
          container.scrollLeft = container.scrollWidth;
          const reached = container.scrollLeft >= container.scrollWidth - container.clientWidth - 1;
          container.scrollLeft = 0;
          return { preserved: style.whiteSpace === 'pre', reached };
        });
        assert.deepEqual(layout, { preserved: true, reached: true });
      }
      for (const [role, highlight] of [['irritation', 'problem'], ['attention', 'solution']]) {
        if (await current.locator('.' + role + '-sticker').count() > 0 && await blocks.count() > 0) {
          const marked = current.locator('.code-' + highlight);
          assert.ok(await marked.count() > 0, deck + ' missing ' + highlight);
          assert.ok(await marked.first().isVisible());
        }
      }
      for (const code of await current.locator('[data-code-source], .reference-code pre').all()) {
        assert.ok(await code.isVisible());
        await code.scrollIntoViewIfNeeded();
        const box = await code.boundingBox();
        assert.notEqual(box, null);
        assert.ok(box.width > 0 && box.height > 0);
      }
      const comparison = current.locator('.reference-comparison');
      if (await comparison.count() > 0) {
        assert.equal(await comparison.count(), 1);
        const layout = await comparison.evaluate(element => {
          const before = element.querySelector('[data-reference-side="before"]').getBoundingClientRect();
          const after = element.querySelector('[data-reference-side="after"]').getBoundingClientRect();
          const slide = element.closest('.slide').getBoundingClientRect();
          const fits = [before, after].every(box => box.width > 0 && box.left >= slide.left - 1 && box.right <= slide.right + 1);
          const arranged = window.innerWidth <= 700
            ? after.top >= before.bottom - 1
            : after.left >= before.right - 1 && Math.abs(after.top - before.top) <= 1;
          return { fits, arranged };
        });
        assert.deepEqual(layout, { fits: true, arranged: true }, deck + ' slide ' + index + ' comparison layout');
        assert.deepEqual(await current.locator('.source-links a').allTextContents().then(labels => labels.slice(-2)),
          ['変更前のJavaScript ↗', '変更後のJavaScript ↗']);
      }
      for (const pre of await current.locator('.reference-code pre').all()) {
        const scroll = await pre.evaluate(element => {
          const width = element.clientWidth;
          const content = element.scrollWidth;
          const overflow = getComputedStyle(element).overflowX;
          const slide = element.closest('.slide');
          const before = slide.scrollLeft;
          element.scrollLeft = content;
          const reached = element.scrollLeft;
          const after = slide.scrollLeft;
          element.scrollLeft = 0;
          return { width, content, overflow, before, reached, after };
        });
        assert.ok(scroll.width > 0 && scroll.content >= scroll.width);
        assert.equal(scroll.overflow, 'auto');
        assert.ok(scroll.reached >= scroll.content - scroll.width - 1, deck + ' slide ' + index + ' cannot reach code end');
        assert.equal(scroll.after, scroll.before, 'code scroll must not move slide');
        assert.equal(await pre.getAttribute('tabindex'), '0');
        assert.ok((await pre.locator('code').innerText()).trim().length > 0);
        checkedAppendices++;
        if (scroll.content > scroll.width + 1) {
          scrollableAppendices++;
        }
        assert.equal(await current.locator('.source-links a').count(), 6);
        console.log('APPENDIX_SCROLL', deck, viewport.width, viewport.height, index, JSON.stringify(scroll));
      }
      if (await current.locator('[data-code-source], .reference-code pre').count() > 0) {
        const size = await current.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth }));
        assert.ok(size.scroll <= size.client + 1, deck + ' slide ' + index + ' horizontal overflow');
        for (const link of await current.locator('.source-links a').all()) {
          await link.scrollIntoViewIfNeeded();
          await link.click({ trial: true });
        }
      }
      const speaker = current.locator('.speaker');
      if (await speaker.count() > 0) {
        assert.equal(await notesCheckbox.isChecked(), true);
        assert.equal(await speaker.isVisible(), true);
        await speaker.scrollIntoViewIfNeeded();
        const noteLayout = await speaker.evaluate(element => {
          const slide = element.closest('.slide');
          const noteBox = element.getBoundingClientRect();
          const slideBox = slide.getBoundingClientRect();
          slide.scrollTop = slide.scrollHeight;
          const endVisible = element.getBoundingClientRect().bottom <= slideBox.bottom + 1;
          slide.scrollTop = 0;
          return { fitsWidth: noteBox.x >= slideBox.x - 1 && noteBox.right <= slideBox.right + 1, endVisible };
        });
        assert.deepEqual(noteLayout, { fitsWidth: true, endVisible: true }, deck + ' slide ' + index + ' speaker note layout');
      }
      if (index < count) {
        await page.locator('#next').click();
      }
    }
    assert.equal(await page.locator('#next').isDisabled(), true);
    if (deck === 'chapter0') {
      assert.equal(await page.locator('.slide:visible h1').innerText(), '歴史の一場面');
      assert.equal(await page.locator('#count').innerText(), '8 / 8');
    }
    console.log('PASS initially hidden speaker notes, saved toggles, reload, navigation, note reachability', deck, viewport.width, viewport.height);
    const expectedAppendices = { chapter0: 0, chapter1: 3, chapter2: 3, chapter3: 4, chapter4: 3, summary: 0 };
    assert.equal(checkedAppendices, expectedAppendices[deck] * 2);
    if (viewport.width === 393 && checkedAppendices > 0) {
      assert.ok(scrollableAppendices > 0, deck + ' expected real horizontal scrolling on narrow screen');
    }
    await page.locator('#prev').click();
    assert.equal(await page.locator('#count').innerText(), (count - 1) + ' / ' + count);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkInstructorSettings(browser, origin, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => {
      if (route.request().url().startsWith(origin + '/') === true) {
        return route.continue();
      }
      return route.abort();
    });
    const decks = [['chapter0', 8], ['chapter1', 14], ['chapter2', 12], ['chapter3', 18], ['chapter4', 13], ['summary', 11]];
    await page.goto(origin + '/index.html');
    const notesCheckbox = page.locator('#show-notes');
    const scriptCheckbox = page.locator('#show-instructor-script');
    assert.equal(await notesCheckbox.isChecked(), false);
    assert.equal(await scriptCheckbox.isChecked(), false);
    for (const [notesVisible, scriptVisible] of [[true, true], [true, false], [false, false], [false, true]]) {
      await notesCheckbox.setChecked(notesVisible);
      await scriptCheckbox.setChecked(scriptVisible);
      await page.reload();
      assert.equal(await notesCheckbox.isChecked(), notesVisible);
      assert.equal(await scriptCheckbox.isChecked(), scriptVisible);
      for (const [deck, expectedCount] of decks) {
        await page.locator('a[href^="./presentations/' + deck + '/"]').click();
        await page.waitForURL(origin + '/presentations/' + deck + '/', { waitUntil: 'load' });
        const context = deck + ' notes=' + String(notesVisible) + ' script=' + String(scriptVisible);
        const deckNotes = page.locator('#notes');
        const deckScript = page.locator('#instructor-script');
        assert.equal(await deckNotes.isChecked(), notesVisible, context);
        assert.equal(await deckScript.isChecked(), scriptVisible, context);
        assert.equal(await page.locator('.slide:visible .speaker').isVisible(), notesVisible, context);
        assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), scriptVisible, context);
        assert.equal(await page.locator('.slide').count(), expectedCount);
        await deckScript.setChecked(!scriptVisible);
        assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), !scriptVisible, context);
        assert.equal(await page.locator('.slide:visible .speaker').isVisible(), notesVisible, context);
        await deckNotes.setChecked(!notesVisible);
        assert.equal(await page.locator('.slide:visible .speaker').isVisible(), !notesVisible, context);
        await page.locator('#next').click();
        assert.equal(await page.locator('.slide:visible .instructor-script').isVisible(), !scriptVisible, context);
        await page.reload();
        assert.equal(await deckNotes.isChecked(), !notesVisible, context);
        assert.equal(await deckScript.isChecked(), !scriptVisible, context);
        // スライドで変更した設定が教材メニューにも保存されていることを確認する。
        await page.locator('.home-link').click();
        await page.waitForURL(origin + '/', { waitUntil: 'load' });
        assert.equal(await notesCheckbox.isChecked(), !notesVisible, context);
        assert.equal(await scriptCheckbox.isChecked(), !scriptVisible, context);
        await notesCheckbox.setChecked(notesVisible);
        await scriptCheckbox.setChecked(scriptVisible);
        await page.goto(origin + '/presentations/' + deck + '/');
        assert.equal(await deckNotes.isChecked(), notesVisible, context);
        assert.equal(await deckScript.isChecked(), scriptVisible, context);
        if (notesVisible === true && scriptVisible === true) {
          for (let index = 1; index <= expectedCount; index++) {
            const current = page.locator('.slide:visible');
            const scriptPanel = current.locator('.instructor-script');
            assert.equal(await scriptPanel.count(), 1);
            assert.equal(await scriptPanel.isVisible(), true);
            assert.ok((await scriptPanel.locator('.script-text').innerText()).trim().length > 0);
            const layout = await scriptPanel.evaluate(panel => {
              const slide = panel.closest('.slide');
              slide.scrollTop = slide.scrollHeight;
              const panelBox = panel.getBoundingClientRect();
              const slideBox = slide.getBoundingClientRect();
              const controlsBox = document.querySelector('.controls').getBoundingClientRect();
              const fits = panelBox.left >= slideBox.left - 1 && panelBox.right <= slideBox.right + 1;
              const endVisible = panelBox.bottom <= slideBox.bottom + 1;
              const controlsClear = slideBox.bottom <= controlsBox.top + 1;
              slide.scrollTop = 0;
              return { fits, endVisible, controlsClear, slideFits: slide.scrollWidth <= slide.clientWidth + 1 };
            });
            assert.deepEqual(layout, { fits: true, endVisible: true, controlsClear: true, slideFits: true }, deck + ' slide ' + index + ' instructor script layout');
            if (index < expectedCount) {
              await page.locator('#next').click();
            }
          }
        }
        await page.locator('.home-link').click();
        await page.waitForURL(origin + '/', { waitUntil: 'load' });
        assert.equal(new URL(page.url()).pathname, '/');
        assert.equal(await notesCheckbox.isChecked(), notesVisible, context + ' notes menu return');
        assert.equal(await scriptCheckbox.isChecked(), scriptVisible, context + ' script menu return');
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

// 全章間の遷移、キーボード操作、保存設定と操作欄の表示を確認する。
async function checkDeckNavigation(browser, origin, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const decks = ['chapter0', 'chapter1', 'chapter2', 'chapter3', 'chapter4', 'summary'];
  const summaries = [7, 10, 8, 13, 9];
  try {
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    for (let index = 0; index < decks.length; index++) {
      const deck = decks[index];
      const deckUrl = origin + '/presentations/' + deck + '/';
      await page.goto(deckUrl);
      assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド1');
      if (index === 0) {
        assert.equal(await page.locator('#prev-chapter').isDisabled(), true);
      } else {
        await page.locator('#prev-chapter').click();
        await page.waitForURL(origin + '/presentations/' + decks[index - 1] + '/#chapter-summary');
        assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド' + summaries[index - 1]);
        assert.equal(await page.locator('.slide:visible').getAttribute('id'), 'chapter-summary');
        await page.locator('#next-chapter').click();
        await page.waitForURL(deckUrl);
        assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド1');
      }
      if (index === decks.length - 1) {
        assert.equal(await page.locator('#next-chapter').isDisabled(), true);
      } else {
        await page.locator('#next-chapter').click();
        await page.waitForURL(origin + '/presentations/' + decks[index + 1] + '/');
        assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド1');
      }
      await page.goto(deckUrl);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド2');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.locator('.slide:visible').getAttribute('aria-label'), 'スライド1');
      const layout = await page.evaluate(() => {
        const slide = document.querySelector('.slide:not([hidden])').getBoundingClientRect();
        const controls = document.querySelector('.controls').getBoundingClientRect();
        const preferences = document.querySelector('.instructor-preferences').getBoundingClientRect();
        const navigation = document.querySelector('.navigation-actions').getBoundingClientRect();
        return {
          controlsClear: slide.bottom <= controls.top + 1,
          controlsFit: controls.bottom <= innerHeight + 1 && controls.width <= innerWidth + 1,
          preferencesBelow: navigation.bottom <= preferences.top + 1
        };
      });
      assert.deepEqual(layout, { controlsClear: true, controlsFit: true, preferencesBelow: true }, deck);
    }
    await page.goto(origin + '/presentations/chapter3/');
    await page.locator('#notes').check();
    await page.locator('#instructor-script').check();
    for (let index = 1; index < 10; index++) await page.locator('#next').click();
    const slide = page.locator('.slide:visible');
    await slide.evaluate(element => { element.scrollTop = 0; });
    assert.ok(await slide.evaluate(element => element.scrollHeight > element.clientHeight));
    await page.keyboard.press('ArrowDown');
    assert.ok(await slide.evaluate(element => element.scrollTop > 0));
    assert.equal(await slide.getAttribute('aria-label'), 'スライド10');
    await page.keyboard.press('ArrowUp');
    assert.equal(await slide.evaluate(element => element.scrollTop), 0);
    await page.keyboard.press('Backspace');
    await page.waitForURL(origin + '/');
    assert.equal(await page.locator('#show-notes').isChecked(), true);
    assert.equal(await page.locator('#show-instructor-script').isChecked(), true);
    await page.reload();
    assert.equal(await page.locator('#show-notes').isChecked(), true);
    await page.goto(origin + '/presentations/chapter0/');
    assert.equal(await page.locator('#instructor-script').isChecked(), true);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkEntranceNavigation(browser, origin, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin + '/index.html');
    const banner = page.locator('.project-banner img');
    assert.equal(await banner.count(), 1);
    assert.ok(await banner.isVisible());
    await banner.evaluate(image => image.decode());
    const dimensions = await banner.evaluate(image => ({ width: image.naturalWidth, height: image.naturalHeight }));
    assert.deepEqual(dimensions, { width: 330, height: 220 });
    const bannerBox = await banner.boundingBox();
    assert.ok(bannerBox && bannerBox.width > 0 && bannerBox.width <= 331);
    assert.ok(Math.abs(bannerBox.width / bannerBox.height - 330 / 220) < 0.03);
    assert.ok(bannerBox.x >= 0 && bannerBox.x + bannerBox.width <= viewport.width + 1);
    assert.ok((await banner.getAttribute('alt')).includes('XO-Code Busters'));
    assert.ok((await page.locator('.project-banner figcaption').innerText()).includes('活動の一環'));
    console.log('PROJECT_BANNER_LAYOUT', viewport.width, viewport.height);
    const lectureLinks = page.locator('a[href^="./presentations/"]');
    assert.equal(await lectureLinks.count(), 6);
    assert.equal(await page.locator('.stage-links').count(), 0);
    assert.equal(await page.locator('a').count(), 7);
    for (const link of await lectureLinks.all()) {
      await link.scrollIntoViewIfNeeded();
      await link.click({ trial: true });
      const response = await page.request.get(new URL(await link.getAttribute('href'), page.url()).href);
      assert.equal(response.status(), 200);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.getByRole('link', { name: 'ソースコード・教材一覧 ↗' }).click();
    assert.equal(new URL(page.url()).pathname, '/materials.html');
    assert.equal(await page.locator('.stage-links').count(), stages.length);
    assert.equal(await page.locator('.stage-source a').count(), stages.length * files.length);
    assert.equal(await page.locator('a[href^="./presentations/"]').count(), 0);
    for (const stage of stages) {
      const demo = page.locator('a[href="./examples/' + stage + '/demo.html"]');
      assert.equal(await demo.count(), 1);
      await demo.scrollIntoViewIfNeeded();
      await demo.click({ trial: true });
      const download = page.locator('a[href="./examples/download.html?stage=' + stage + '"]');
      assert.equal(await download.count(), 1);
      assert.equal((await page.request.get(new URL(await demo.getAttribute('href'), page.url()).href)).status(), 200);
      assert.equal((await page.request.get(new URL(await download.getAttribute('href'), page.url()).href)).status(), 200);
      const source = page.locator('a[href^="https://github.com/Sarajevo001/oop-rpg-workshop/blob/main/src/public/examples/' + stage + '/"]');
      assert.equal(await source.count(), files.length);
      for (const link of await source.all()) {
        await link.scrollIntoViewIfNeeded();
        await link.click({ trial: true });
      }
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.getByRole('link', { name: '← 講義スライド一覧に戻る' }).click();
    assert.equal(new URL(page.url()).pathname, '/index.html');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkTask2Preparation(browser, origin, viewport, chapter) {
  const page = await browser.newPage({ viewport });
  try {
    await page.goto(origin + '/examples/task2-preparation.html?chapter=' + chapter);
    assert.match(await page.locator('body').innerText(), /自分のコードをそのまま使用/);
    assert.equal(await page.locator('textarea, button, script').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await page.close();
  }
}

async function main() {
  const server = await startServer();
  const port = server.address().port;
  const origin = 'http://localhost:' + port;
  let browser;
  try {
    browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP fiddle.test 127.0.0.1, MAP demo.sarajevo.jp 127.0.0.1'] });
    for (const stage of stages) {
      await run('localhost ' + stage, () => game(browser, stage, origin + '/examples/' + stage + '/demo.html'));
    }
    for (const stage of representative) {
      await run('file ' + stage, () => game(browser, stage, pathToFileURL(material(stage, 'demo.html')).href, false));
      await run('JSFiddle-style wrapper ' + stage, () => game(browser, stage, 'http://fiddle.test:' + port + '/fiddle/' + stage + '/'));
    }
    await run('127.0.0.1 host', () => game(browser, 'chapter3/task1-starter', 'http://127.0.0.1:' + port + '/examples/chapter3/task1-starter/demo.html'));
    await run('production hostname simulated locally', () => game(browser, 'chapter4/solution', 'http://demo.sarajevo.jp:' + port + '/examples/chapter4/solution/demo.html'));
    for (const viewport of [{ width: 1280, height: 720 }, { width: 393, height: 780 }]) {
      await run('lecture entrance and materials ' + viewport.width + 'x' + viewport.height,
        () => checkEntranceNavigation(browser, origin, viewport));
      await run('instructor settings and all 76 scripts ' + viewport.width + 'x' + viewport.height,
        () => checkInstructorSettings(browser, origin, viewport));
      await run('deck navigation and keyboard ' + viewport.width + 'x' + viewport.height,
        () => checkDeckNavigation(browser, origin, viewport));
      for (const chapter of [2, 3]) {
        await run('Task 2 preparation chapter ' + chapter + ' ' + viewport.width + 'x' + viewport.height,
          () => checkTask2Preparation(browser, origin, viewport, chapter));
      }
    }
    await downloads(browser, origin);
    for (const viewport of [{ width: 1280, height: 720 }, { width: 393, height: 780 }]) {
      await run('common battle foundation ' + viewport.width + 'x' + viewport.height,
        () => checkBattleFoundation(browser, origin, viewport));
    }
    const baseline = process.env.RPG_BEHAVIOR_BASELINE;
    if (baseline !== undefined && baseline !== '') {
      assert.match(baseline, /^[0-9a-f]{40}$/);
      for (const stage of stages) {
        await run('behavior unchanged ' + stage, () => compareGameBehavior(browser, origin, stage, baseline));
      }
    }
    for (const stage of ['chapter3/task2', 'chapter3/solution', 'chapter4/starter', 'chapter4/task1', 'chapter4/task2-starter', 'chapter4/task2']) {
      await run('explicit control branches ' + stage, () => checkControlBranches(browser, origin, stage));
    }
    await run('final design real browser tracking, switching, finish, reset, abnormal selection', () => checkFinalDesign(browser, origin));
    await run('chapter3 task1 starter selection contracts', () => checkStarterSelection(browser, origin));
    await run('prepared stages and learning differences', () => checkPreparedStages(browser, origin));
    for (const viewport of [{ width: 1280, height: 720 }, { width: 393, height: 780 }]) {
      await run('instructor reselection check ' + viewport.width + 'x' + viewport.height,
        () => checkInstructorReselection(browser, origin, viewport));
    }
    const chapters = [
      { number: 1, slideCount: 14, tryPages: [5, 7], rolePages: [8, 9], headings: ['どこを修正しましたか？', '改善例：共通化する'] },
      { number: 2, slideCount: 12, tryPages: [3, 5], rolePages: [6, 7], headings: ['課題2：条件が増えていく', '改善例：所属を持たせる'] },
      { number: 3, slideCount: 18, tryPages: [8, 10], rolePages: [11, 12], headings: ['課題2：分岐が増える', '改善例：関数を渡す'] },
      { number: 4, slideCount: 13, tryPages: [4, 6], rolePages: [7, 8], headings: ['課題2：個体ごとの記憶を管理', '改善例：状態を持つ部品へ'] }
    ];
    for (const deck of ['chapter0', 'chapter1', 'chapter2', 'chapter3', 'chapter4', 'summary']) {
      for (const viewport of [{ width: 1280, height: 720 }, { width: 393, height: 780 }]) {
        await run('code excerpt layout ' + deck + ' ' + viewport.width + 'x' + viewport.height,
          () => checkExcerptLayout(browser, origin, deck, viewport));
      }
    }
    for (const chapter of chapters) {
      for (const viewport of [{ width: 1280, height: 720 }, { width: 393, height: 780 }]) {
        await run('chapter' + chapter.number + ' role stickers ' + viewport.width + 'x' + viewport.height, () => chapterStickers(browser, origin, viewport, chapter));
      }
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('PASS: browser regression; native folder picker and actual JSFiddle service are outside this test');
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
