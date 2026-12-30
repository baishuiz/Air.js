// 使用 Node.js 内置测试运行器和 jsdom 26：node --test test/dom-ready.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

// 按 project/Gruntfile.js 的 concat 顺序加载源码，包括真实的 Beacon。
const src = join(__dirname, '../src');
const scripts = dir => readdirSync(join(src, dir)).filter(name => name.endsWith('.js'))
    .sort().map(name => join(dir, name));
const air = [...scripts('libs'), 'Air.js', 'utile/base.js', ...scripts('module'), 'init.js']
    .map(file => readFileSync(join(src, file), 'utf8')).join(';');
const loader = `<script>window.bodyAtInit = document.body;${air}</script>`;

/** 仅执行本地内联脚本，脚本异常应使测试失败。 */
function page(t, html) {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', error => errors.push(error.detail || error));
    const { window } = new JSDOM('<!doctype html>' + html, { runScripts: 'dangerously', virtualConsole });
    t.after(() => window.close());
    if (errors.length) throw errors[0];
    t.after(() => assert.deepEqual(errors, []));
    return window;
}

const loaded = window => new Promise(resolve => window.addEventListener('load', resolve, { once: true }));

test('在 head 内初始化时 body 尚不存在，回调可以访问后续解析的元素', async t => {
    const window = page(t, `<head>${loader}<script>
        Air.domReady(function () {
            window.result = document.getElementById('later').textContent;
            window.stateAtReady = document.readyState;
        });
    </script></head><body><p id="later">ready</p></body>`);
    assert.equal(window.bodyAtInit, null);
    assert.equal(window.result, undefined);
    await loaded(window);
    assert.equal(window.result, 'ready');
    assert.equal(window.stateAtReady, 'interactive');
});

test('多个回调按顺序执行一次，就绪后注册的回调立即执行', async t => {
    const window = page(t, `<head>${loader}</head><body></body>`);
    const order = [];
    window.Air.domReady(() => order.push(1));
    window.Air.domReady(() => order.push(2));
    window.document.dispatchEvent(new window.Event('readystatechange'));
    assert.deepEqual(order, []);
    await loaded(window);
    assert.deepEqual(order, [1, 2]);
    window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
    window.dispatchEvent(new window.Event('load'));
    window.Air.domReady(() => order.push(3));
    assert.deepEqual(order, [1, 2, 3]);
});

test('在 body 中加载仍等待 DOM 就绪', async t => {
    const window = page(t, `<body>${loader}</body>`);
    assert.equal(window.bodyAtInit, window.document.body);
    let calls = 0;
    window.Air.domReady(() => calls++);
    assert.equal(calls, 0);
    await loaded(window);
    assert.equal(calls, 1);
});

test('文档加载完成后才插入 Air 时无需等待下一次 load', async t => {
    const window = page(t, '<body></body>');
    await loaded(window);
    const script = window.document.createElement('script');
    script.textContent = air;
    window.document.head.appendChild(script);
    let calls = 0;
    window.Air.domReady(() => calls++);
    assert.equal(calls, 1);
});
